// Caminos patrocinados (db/039 y db/040). La marca llena el formulario y paga; Wompi confirma y la semana queda suya sin
// revisión previa. Quien administra puede bajarlo y devolver el pago. Las microSaaS propias no se cobran y, desde su lunes,
// siguen hasta que una marca pague ese mismo camino. Mientras haya patrocinio, el camino se abre gratis. Cobro solo con Wompi: Polar no permite vender patrocinios. Recibe la conexión
// para poder probarse con una base local.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./cuenta-datos.ts";
import { hoyColombia } from "./avance.ts";
import { esHttps } from "./preguntas.ts";
import { enVistaPrevia } from "../data/en-venta.ts";
import {
  finDeSemana, PATROCINIO_CAMINO, PUNTOS_EXTRA_PATROCINIO, semanasDisponibles, sumarDias, textoSemana, type Marca,
} from "../data/patrocinio-camino.ts";

export interface Patrocinio extends Marca {
  id: string; camino: string; semana: string; estado: "recibida" | "aceptada" | "descartada"; montoCop: number;
  pagado: boolean; anulado: boolean; bajado: boolean; devuelto: boolean; pagoId: string; contacto: string; correo: string;
  informe: string;
}
export type Errores = Record<string, string>;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ES_UUID = new RegExp(`^${UUID}$`);

export const hayPatrociniosCamino = async (db: Db) =>
  (await db`select to_regclass('patrocinios_camino') is not null as hay`)[0]?.hay === true;

const aPatrocinio = (f: Record<string, any>): Patrocinio => ({
  id: f.id, camino: f.camino, semana: f.semana, estado: f.estado, propia: f.propia, marca: f.marca, frase: f.frase, enlace: f.enlace,
  contacto: f.contacto ?? "", correo: f.correo ?? "", montoCop: Number(f.monto_cop), pagado: Boolean(f.pagado_at),
  anulado: Boolean(f.anulado_at), bajado: Boolean(f.bajado_at), devuelto: Boolean(f.devuelto_at),
  pagoId: String(f.pago_id ?? "").replace(/^wompi:/, ""), informe: f.informe,
});

/** Todo lo que no está descartado, lo más nuevo primero. */
const todos = async (db: Db): Promise<Patrocinio[]> => {
  if (!(await hayPatrociniosCamino(db))) return [];
  const filas = await db`
    select id, camino, to_char(semana, 'YYYY-MM-DD') as semana, estado, propia, marca, frase, enlace, contacto, correo,
      monto_cop, pagado_at, anulado_at, bajado_at, devuelto_at, pago_id, informe
    from patrocinios_camino where estado <> 'descartada' order by created_at desc limit 200`;
  return filas.map(aPatrocinio);
};

/** Aceptado, sin anular y pagado o propio. */
const confirmado = (p: Patrocinio) => p.estado === "aceptada" && !p.anulado && (p.propia || p.pagado);
export const vigente = (p: Patrocinio, hoy: string) => confirmado(p) && hoy >= p.semana && (p.propia || hoy <= finDeSemana(p.semana));
/** Una propia se retira desde el lunes de la primera marca que paga ese camino, y ya no vuelve. */
export const reemplazada = (p: Patrocinio, lista: Patrocinio[], hoy: string) => p.propia &&
  lista.some((q) => q.camino === p.camino && !q.propia && confirmado(q) && q.semana >= p.semana && q.semana <= hoy);

/** Las propias en pie, y de las marcas las de esta semana y las que terminaron en los últimos 7 días. */
export const recientes = async (db: Db, hoy = hoyColombia()): Promise<Patrocinio[]> => {
  if (!(await hayPatrociniosCamino(db))) return [];
  const filas = await db`
    select id, camino, to_char(semana, 'YYYY-MM-DD') as semana, estado, propia, marca, frase, enlace, contacto, correo,
      monto_cop, pagado_at, anulado_at, bajado_at, devuelto_at, pago_id, informe
    from patrocinios_camino
    where estado = 'aceptada' and anulado_at is null and (propia or pagado_at is not null)
      and semana <= ${hoy}::date
    order by semana desc`;
  const lista = filas.map(aPatrocinio);
  const desde = sumarDias(hoy, -13);
  return lista.filter((p) => (p.propia ? !reemplazada(p, lista, hoy) : p.semana >= desde));
};

export const patrocinioVigente = async (db: Db, camino: string, hoy = hoyColombia()) =>
  (await recientes(db, hoy)).find((p) => p.camino === camino && vigente(p, hoy));

export const patrocinioPorId = async (db: Db, id: string) =>
  ES_UUID.test(id) ? (await todos(db)).find((p) => p.id === id) : undefined;

/** "camino semana" de cada semana ya apartada. */
export const semanasOcupadas = async (db: Db): Promise<Set<string>> =>
  new Set((await todos(db)).filter((p) => p.estado === "aceptada" && !p.anulado).map((p) => `${p.camino} ${p.semana}`));

// ---- Solicitud ----

type Campos = { get(nombre: string): unknown };

export const leerSolicitudCamino = (f: Campos, caminos: string[], hoy = hoyColombia()) => {
  const errores: Errores = {};
  const corto = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const datos = {
    camino: corto("camino", 60), semana: corto("semana", 10), marca: corto("marca", PATROCINIO_CAMINO.maxMarca),
    frase: corto("frase", PATROCINIO_CAMINO.maxFrase), enlace: corto("enlace", 500), contacto: corto("contacto", 80),
    correo: corto("correo", 160).toLowerCase(),
  };
  if (!caminos.includes(datos.camino)) errores.camino = "Elige un camino.";
  if (!semanasDisponibles(hoy).includes(datos.semana)) errores.semana = "Elige una semana.";
  if (!datos.marca) errores.marca = "Escribe el nombre de la marca.";
  if (!datos.frase) errores.frase = "Di en una frase qué hace.";
  if (!esHttps(datos.enlace)) errores.enlace = "El enlace debe empezar por https.";
  if (!datos.contacto) errores.contacto = "Escribe tu nombre.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) errores.correo = "Escribe un correo válido.";
  if (f.get("autorizo") === null) errores.autorizo = "Marca la casilla para continuar.";
  if (f.get("condiciones") === null) errores.condiciones = "Acepta las condiciones para continuar.";
  return { datos, errores, bien: Object.keys(errores).length === 0 };
};
export type DatosSolicitud = ReturnType<typeof leerSolicitudCamino>["datos"];

export const guardarSolicitudCamino = async (db: Db, d: DatosSolicitud) =>
  (await db`
    insert into patrocinios_camino (camino, semana, marca, frase, enlace, contacto, correo, monto_cop)
    values (${d.camino}, ${d.semana}::date, ${d.marca}, ${d.frase}, ${d.enlace}, ${d.contacto}, ${d.correo}, ${PATROCINIO_CAMINO.montoCop})
    returning id`)[0].id as string;

// ---- Quien administra ----

const OCUPADA = "Ese camino ya tiene patrocinador esa semana.";

/** El freno: quita un patrocinio pagado y libera la semana. La devolución del dinero se hace a mano en Wompi. */
export const bajarCamino = async (db: Db, id: string) =>
  ES_UUID.test(id) && (await db`update patrocinios_camino set anulado_at = now(), bajado_at = now(), updated_at = now()
    where id = ${id} and estado = 'aceptada' and not propia and pagado_at is not null and anulado_at is null returning id`).length > 0;

/** Se anota cuando el dinero ya volvió a la marca: de un patrocinio bajado o de un pago que llegó sin semana libre. */
export const marcarDevuelto = async (db: Db, id: string) =>
  ES_UUID.test(id) && (await db`update patrocinios_camino set devuelto_at = now(), updated_at = now()
    where id = ${id} and pagado_at is not null and devuelto_at is null and (bajado_at is not null or estado = 'recibida') returning id`).length > 0;

/** Descarta una solicitud sin pagar, o cancela un patrocinio propio. Uno pagado se baja con bajarCamino. */
export const descartarCamino = async (db: Db, id: string) =>
  ES_UUID.test(id) && (await db`update patrocinios_camino set estado = 'descartada', updated_at = now()
    where id = ${id} and estado <> 'descartada' and pagado_at is null returning id`).length > 0;

/** Una microSaaS propia: sin cobro y sin solicitud. */
export const crearPropia = async (db: Db, f: Campos, caminos: string[]): Promise<string> => {
  const corto = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const camino = corto("camino", 60), semana = corto("semana", 10), marca = corto("marca", PATROCINIO_CAMINO.maxMarca);
  const frase = corto("frase", PATROCINIO_CAMINO.maxFrase), enlace = corto("enlace", 500);
  if (!caminos.includes(camino)) return "Elige un camino.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(semana) || new Date(`${semana}T00:00:00Z`).getUTCDay() !== 1) return "La semana empieza en lunes.";
  if (!marca || !frase || !esHttps(enlace)) return "Faltan el nombre, la frase o un enlace https.";
  try {
    await db`insert into patrocinios_camino (estado, camino, semana, propia, marca, frase, enlace, monto_cop)
      values ('aceptada', ${camino}, ${semana}::date, true, ${marca}, ${frase}, ${enlace}, 0)`;
    return "";
  } catch (e) {
    if (String((e as Error).message).includes("patrocinios_camino_semana")) return OCUPADA;
    throw e;
  }
};

export const listarPatrocinios = todos;

// ---- Pago con Wompi ----

// Referencia: pc_<solicitud>_<azar>. El monto se compara con el guardado al recibir el aviso.
const REFERENCIA = new RegExp(`^pc_(${UUID})_[0-9a-f]{6,32}$`);
export const referenciaCamino = (id: string) => `pc_${id}_${randomBytes(6).toString("hex")}`;
export const esReferenciaCamino = (r: string) => r.startsWith("pc_");

const env = (n: string) => (process.env[n] || "").trim();
/** En vista previa no se abre un checkout con la llave de producción: sería un cobro real. */
export const cobroCaminoListo = () =>
  Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD")) &&
  !(enVistaPrevia() && !env("WOMPI_LLAVE_PUBLICA").startsWith("pub_test_"));

export const urlPagoCamino = (p: { id: string; montoCop: number; correo: string }, volver: string): string | null => {
  if (!cobroCaminoListo()) return null;
  const referencia = referenciaCamino(p.id);
  const monto = String(p.montoCop * 100);
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", volver);
  if (p.correo) u.searchParams.set("customer-data:email", p.correo);
  return u.href;
};

export interface ResultadoPago {
  estado: "referencia-ajena" | "sin-tabla" | "sin-cambio" | "sin-aprobar" | "monto-distinto" | "anulado" | "pagado" |
    "sin-cupo" | "pago-repetido";
  /** La solicitud, cuando hay que avisar: se pagó, se pagó sin semana libre o se pagó dos veces. */
  solicitud?: Patrocinio;
}

/**
 * Aviso de Wompi ya autenticado. Un pago aprobado por el valor exacto aparta la semana sin revisión previa. Si la semana
 * ya no se puede dar (otra marca la tiene, ya pasó o la solicitud se descartó), el pago queda anotado para devolverlo.
 * Si Wompi anula la transacción, la semana se libera.
 */
export const aplicarPagoCamino = async (db: Db, t: any, hoy = hoyColombia()): Promise<ResultadoPago> => {
  const id = REFERENCIA.exec(String(t?.reference ?? ""))?.[1];
  if (!id) return { estado: "referencia-ajena" };
  if (!(await hayPatrociniosCamino(db))) return { estado: "sin-tabla" };
  const pago = `wompi:${String(t?.id ?? "")}`;
  if (t?.status === "VOIDED") {
    const filas = await db`update patrocinios_camino set anulado_at = coalesce(anulado_at, now()), devuelto_at = now(), updated_at = now()
      where id = ${id} and pago_id = ${pago} and devuelto_at is null returning id`;
    return { estado: filas.length ? "anulado" : "sin-cambio" };
  }
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar" };
  const centavos = Number(t?.amount_in_cents);
  if (t?.currency !== "COP" || !Number.isSafeInteger(centavos)) return { estado: "monto-distinto" };
  const avisar = async (estado: ResultadoPago["estado"]) => ({ estado, solicitud: await patrocinioPorId(db, id) });
  const [s] = await db`select estado, pago_id, propia, monto_cop, to_char(semana, 'YYYY-MM-DD') as semana
    from patrocinios_camino where id = ${id}`;
  if (!s || s.propia || Number(s.monto_cop) * 100 !== centavos) return { estado: "sin-cambio" };
  if (s.pago_id) return s.pago_id === pago ? { estado: "sin-cambio" } : avisar("pago-repetido");
  // Queda en 'recibida' con el pago anotado: el panel la muestra para devolver.
  const sinCupo = async () => {
    const filas = await db`update patrocinios_camino set estado = 'recibida', pago_id = ${pago}, pagado_at = now(), updated_at = now()
      where id = ${id} and pago_id is null returning id`;
    return filas.length ? avisar("sin-cupo") : { estado: "sin-cambio" as const };
  };
  if (s.estado === "descartada" || finDeSemana(String(s.semana)) < hoy) return sinCupo();
  try {
    const filas = await db`update patrocinios_camino set estado = 'aceptada', pago_id = ${pago}, pagado_at = now(), updated_at = now()
      where id = ${id} and pago_id is null returning id`;
    return filas.length ? avisar("pagado") : { estado: "sin-cambio" };
  } catch (e) {
    if (!String((e as Error).message).includes("patrocinios_camino_semana")) throw e;
    return sinCupo();
  }
};

/** El correo para quien administra cuando entra un pago de un camino. Es el aviso para usar el freno. */
export const avisoDePago = (r: ResultadoPago, titulo: string, transaccion: string) => {
  const p = r.solicitud;
  if (!p) return null;
  const base = `${titulo}. ${textoSemana(p.semana)}.`;
  const de = (asunto: string, titular: string, detalle: string) => ({ clase: "camino" as const, marca: p.marca, asunto, titular, detalle });
  if (r.estado === "pagado") {
    return de(`Patrocinio pagado: ${p.marca}`, "Pagaron un patrocinio y sale sin revisión.",
      `${base} Si no lo quieres, bájalo en el panel y devuelve el pago.`);
  }
  if (r.estado === "sin-cupo") {
    return de(`Devuelve un pago: ${p.marca}`, "Pagaron un patrocinio que no puede salir.",
      `${base} La semana ya no estaba disponible. Devuelve el pago de la transacción ${transaccion}.`);
  }
  if (r.estado === "pago-repetido") {
    return de(`Pago repetido: ${p.marca}`, "Pagaron dos veces el mismo patrocinio.",
      `${base} Devuelve el segundo pago, transacción ${transaccion}.`);
  }
  return null;
};

// ---- Cifras del informe ----

export type Evento = "abrio" | "paso" | "termino" | "clic";

export const anotarCifra = async (db: Db, patrocinioId: string, evento: Evento, paso = 0) => {
  await db`insert into patrocinio_camino_cifras (patrocinio_id, evento, paso, n) values (${patrocinioId}, ${evento}, ${paso}, 1)
    on conflict (patrocinio_id, evento, paso) do update set n = patrocinio_camino_cifras.n + 1`;
};

export const leerInforme = async (db: Db, codigo: string) => {
  if (!/^[0-9a-f]{32}$/.test(codigo) || !(await hayPatrociniosCamino(db))) return undefined;
  const p = (await todos(db)).find((x) => x.informe === codigo && x.estado === "aceptada");
  if (!p) return undefined;
  const filas = await db`select evento, paso, n from patrocinio_camino_cifras where patrocinio_id = ${p.id}`;
  const de = (evento: Evento, paso = 0) => Number(filas.find((f) => f.evento === evento && Number(f.paso) === paso)?.n ?? 0);
  return { patrocinio: p, abrio: de("abrio"), termino: de("termino"), clic: de("clic"), paso: (n: number) => de("paso", n) };
};

// ---- Puntos ----

/**
 * La persona aplicó todos los pasos del camino durante su semana patrocinada. En total suma 150 por el camino, una vez.
 * Quien ya lo había terminado antes de esa semana no suma otra vez. Devuelve true la primera vez que lo termina.
 */
export const premiarCaminoPatrocinado = async (db: Db, usuarioId: string, camino: string, semana: string, hoy = hoyColombia()) => {
  const clave = `camino:${camino}`;
  const base = await db`
    insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos)
    values (${usuarioId}, ${clave}, 'camino', ${camino}, ${hoy}, ${PATROCINIO_CAMINO.puntos})
    on conflict (usuario_id, clave) do nothing returning clave`;
  // Si el cierre de lo gratis ya se había anotado esta semana, falta la diferencia. Si es de antes, no suma.
  const [antes] = await db`select to_char(dia, 'YYYY-MM-DD') as dia, puntos from avance_eventos where usuario_id = ${usuarioId} and clave = ${clave}`;
  const extra = !base.length && antes.dia >= semana && Number(antes.puntos) < PATROCINIO_CAMINO.puntos ? PUNTOS_EXTRA_PATROCINIO : 0;
  const marca = await db`
    insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos)
    values (${usuarioId}, ${`patrocinio:${camino}`}, 'camino', ${camino}, ${hoy}, ${extra})
    on conflict (usuario_id, clave) do nothing returning clave`;
  return marca.length > 0;
};
