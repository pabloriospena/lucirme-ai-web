// Patrocinio en Descubre (db/031 y db/033). Guarda lo que la empresa pide, con un clic de quien administra crea el
// borrador del proyecto y, cuando Wompi confirma el pago, lo abre. No envía correos. El cobro va solo por Wompi: las
// reglas de uso de Polar no permiten vender patrocinios. Recibe la conexión para poder probarse con una base local.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./cuenta-datos.ts";
import { enlaceDeRed, esHttps, leerPreguntas } from "./preguntas.ts";
import { guardarPrueba, type Errores } from "./pruebas.ts";
import {
  FORMAS_PREMIO, MAX_PREGUNTAS_MARCA, PATROCINIO, REDES, type FormaPremio, type Pregunta, type Redes,
} from "../data/pruebas.ts";

export interface DatosPatrocinio {
  marca: string; linea: string; enlace: string; pasos: string[]; minutos: number;
  totalUsd: number; premioUsd: number; premioGanadores: number; premioForma: FormaPremio;
  redes: Redes; preguntas: Pregunta[];
}
export interface Solicitud {
  id: string; estado: "recibida" | "aceptada" | "descartada"; contacto: string; correo: string; datos: DatosPatrocinio;
  pruebaId: string | null; creadaEn: string;
}

type Campos = { get(nombre: string): unknown };
const dinero = (v: unknown) => Math.round(Number(String(v ?? "").replace(",", ".")) * 100) / 100;

export const leerSolicitud = (f: Campos) => {
  const errores: Errores = {};
  const corto = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const contacto = corto("contacto", 80);
  const correo = corto("correo", 160).toLowerCase();
  const marca = corto("marca", 80);
  const linea = corto("linea", 160);
  const enlace = corto("enlace", 500);
  const pasos = corto("pasos", 800).split("\n").map((p) => p.trim()).filter(Boolean);
  const minutos = Math.trunc(Number(f.get("minutos")));
  const totalUsd = dinero(f.get("total"));
  const premioUsd = f.get("premio") === null || f.get("premio") === "" ? 0 : dinero(f.get("premio"));
  const premioGanadores = premioUsd > 0 ? Math.trunc(Number(f.get("ganadores"))) : 0;
  const premioForma = (corto("forma", 20) || "primeras") as FormaPremio;

  if (!contacto) errores.contacto = "Escribe tu nombre.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) errores.correo = "Escribe un correo válido.";
  if (!marca) errores.marca = "Escribe el nombre de tu negocio.";
  if (!linea) errores.linea = "Di en una línea qué quieres que prueben.";
  if (!esHttps(enlace)) errores.enlace = "El enlace debe empezar por https.";
  if (pasos.length < 1 || pasos.length > 3) errores.pasos = "Escribe de 1 a 3 pasos, uno por línea.";
  if (!(minutos > 0 && minutos <= 120)) errores.minutos = "Pon los minutos que toma.";
  if (!(totalUsd >= PATROCINIO.minimoUsd && totalUsd <= 100000)) errores.total = `El mínimo es ${PATROCINIO.minimoUsd} USD.`;
  if (!(premioUsd >= 0) || premioUsd > totalUsd / 2) errores.premio = "El premio puede ser hasta la mitad de tu aporte.";
  if (premioUsd > 0 && !(premioGanadores >= 1 && premioGanadores <= PATROCINIO.maxGanadores)) {
    errores.ganadores = `El premio es para 1 a ${PATROCINIO.maxGanadores} personas.`;
  }
  if (!Object.hasOwn(FORMAS_PREMIO, premioForma)) errores.forma = "Elige cómo se entrega.";

  const redes: Redes = {};
  for (const red of Object.keys(REDES) as (keyof typeof REDES)[]) {
    const escrito = corto(red, 300);
    const url = enlaceDeRed(red, escrito);
    if (url) redes[red] = url;
    else if (escrito) errores[red] = red === "web" ? "Escribe tu web o tu número de WhatsApp." : "Escribe tu usuario o el enlace a tu perfil.";
  }
  const armadas = leerPreguntas(f, MAX_PREGUNTAS_MARCA);
  if (armadas.error) errores.preguntas = armadas.error;
  else if (!armadas.preguntas.length) errores.preguntas = "Haz al menos una pregunta.";
  if (f.get("autorizo") === null) errores.autorizo = "Marca la casilla para enviar tu solicitud.";

  const datos: DatosPatrocinio = {
    marca, linea, enlace, pasos, minutos, totalUsd, premioUsd, premioGanadores, premioForma, redes, preguntas: armadas.preguntas,
  };
  return { contacto, correo, datos, errores, bien: Object.keys(errores).length === 0 };
};

export const hayPatrocinios = async (db: Db) =>
  (await db`select exists (select 1 from information_schema.tables where table_name = 'patrocinios') as hay`)[0]?.hay === true;

export const guardarSolicitud = async (db: Db, s: { contacto: string; correo: string; datos: DatosPatrocinio }) =>
  (await db`insert into patrocinios (contacto, correo, datos) values (${s.contacto}, ${s.correo}, ${JSON.stringify(s.datos)}::jsonb) returning id`)[0].id as string;

/** Las que esperan respuesta, la más nueva primero. */
export const solicitudesPendientes = async (db: Db): Promise<Solicitud[]> => {
  if (!(await hayPatrocinios(db))) return [];
  const filas = await db`
    select id, estado, contacto, correo, datos, prueba_id, to_char(created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as creada
    from patrocinios where estado = 'recibida' order by created_at desc limit 50`;
  return filas.map((f) => ({
    id: f.id, estado: f.estado, contacto: f.contacto, correo: f.correo, datos: f.datos, pruebaId: f.prueba_id, creadaEn: f.creada,
  })) as Solicitud[];
};

const codigoNuevo = () =>
  `LR-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("")}`;

/** Lo que se cobra en pesos por un aporte en dólares, con el mínimo. */
export const valorCop = (totalUsd: number) => Math.max(PATROCINIO.minimoCop, Math.round(totalUsd * PATROCINIO.copPorUsd));
export const enPesos = (n: number) => `${n.toLocaleString("es-CO")} COP`;

/**
 * Crea el proyecto en borrador con lo que pidió la marca. Sin cobro entra con 30 cupos y sin premio. Con cobro queda
 * el valor en pesos, y el enlace para pagarlo es /descubre/pagar/<id de la solicitud>.
 */
export const crearBorrador = async (
  db: Db, id: string, sinCobro: boolean, montoCop?: number,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
  if (!sinCobro && montoCop !== undefined && !(Number.isInteger(montoCop) && montoCop >= PATROCINIO.minimoCop && montoCop <= 1_000_000_000)) {
    return { ok: false, error: `El cobro mínimo es ${enPesos(PATROCINIO.minimoCop)}.` };
  }
  // Se marca primero, para que dos clics no creen dos proyectos.
  const [s] = await db`update patrocinios set estado = 'aceptada', updated_at = now() where id = ${id} and estado = 'recibida' returning datos`;
  if (!s) return { ok: false, error: "Esa solicitud ya se atendió." };
  const d = s.datos as DatosPatrocinio;
  const campos = new Map<string, string>(Object.entries({
    nombre: d.marca, linea: d.linea, enlace: d.enlace, pasos: d.pasos.join("\n"), minutos: String(d.minutos),
    cupo: String(sinCobro ? PATROCINIO.cupoPiloto : PATROCINIO.cupoPago), estado: "borrador", tipo: "patrocinado", marca: d.marca,
    codigo: codigoNuevo(), formulario: "propio", premioUsd: String(sinCobro ? 0 : d.premioUsd),
    premioGanadores: String(sinCobro ? 0 : d.premioGanadores), premioForma: d.premioForma,
    instagram: d.redes.instagram ?? "", tiktok: d.redes.tiktok ?? "", web: d.redes.web ?? "",
  }));
  d.preguntas.forEach((q, i) => {
    campos.set(`q${i}_texto`, q.texto);
    campos.set(`q${i}_tipo`, q.tipo);
    campos.set(`q${i}_opciones`, (q.opciones ?? []).join("\n"));
    campos.set(`q${i}_imagen`, q.imagen ?? "");
  });
  const r = await guardarPrueba(db, campos);
  if (!r.ok) {
    await db`update patrocinios set estado = 'recibida' where id = ${id}`;
    return r;
  }
  await db`update patrocinios set prueba_id = ${r.id} where id = ${id}`;
  if (!sinCobro) await db`update patrocinios set monto_cop = ${montoCop ?? valorCop(d.totalUsd)} where id = ${id}`;
  return r;
};

export const descartar = async (db: Db, id: string) =>
  (await db`update patrocinios set estado = 'descartada', updated_at = now() where id = ${id} and estado = 'recibida' returning id`).length > 0;

// ---- Pago con Wompi ----

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ES_UUID = new RegExp(`^${UUID}$`);
// Referencia de Wompi: pt_<solicitud>_<azar>. El monto se compara con el guardado al recibir el aviso.
const REFERENCIA = new RegExp(`^pt_(${UUID})_[0-9a-f]{6,32}$`);
export const referenciaPatrocinio = (id: string) => `pt_${id}_${randomBytes(6).toString("hex")}`;
export const esReferenciaPatrocinio = (r: string) => r.startsWith("pt_");

const env = (nombre: string) => (process.env[nombre] || "").trim();
export const cobroListo = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));

/** Checkout de Wompi para una solicitud aceptada. null si faltan las llaves: entonces no se muestra el botón. */
export const urlPagoPatrocinio = (c: { id: string; montoCop: number; correo: string }, volver: string): string | null => {
  if (!cobroListo()) return null;
  const referencia = referenciaPatrocinio(c.id);
  const monto = String(c.montoCop * 100);
  // Firma de integridad: referencia + monto + moneda + secreto (docs.wompi.co, widget y checkout web).
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", volver);
  u.searchParams.set("customer-data:email", c.correo);
  return u.href;
};

export interface Cobro {
  id: string; contacto: string; correo: string; datos: DatosPatrocinio; montoCop: number;
  estado: "pendiente" | "pagado" | "anulado"; proyecto: { slug: string; codigo: string; abierto: boolean };
}

const aCobro = (f: Record<string, any>): Cobro => ({
  id: f.id, contacto: f.contacto, correo: f.correo, datos: f.datos, montoCop: Number(f.monto_cop),
  estado: f.anulado_at ? "anulado" : f.pagado_at ? "pagado" : "pendiente",
  proyecto: { slug: f.slug, codigo: f.codigo ?? "", abierto: f.prueba_estado === "abierto" },
});

// to_jsonb para que las lecturas no fallen en una base sin db/033.
const cobros = (db: Db, id: string | null) => db`
  select s.id, s.contacto, s.correo, s.datos, to_jsonb(s)->>'monto_cop' as monto_cop,
    to_jsonb(s)->>'pagado_at' as pagado_at, to_jsonb(s)->>'anulado_at' as anulado_at,
    p.slug, p.codigo, p.estado as prueba_estado
  from patrocinios s join pruebas p on p.id = s.prueba_id
  where s.estado = 'aceptada' and to_jsonb(s)->>'monto_cop' is not null and (${id}::uuid is null or s.id = ${id}::uuid)
  order by s.updated_at desc limit 30`;

export const leerCobro = async (db: Db, id: string): Promise<Cobro | null> => {
  if (!ES_UUID.test(id) || !(await hayPatrocinios(db))) return null;
  const [f] = await cobros(db, id);
  return f ? aCobro(f) : null;
};

export const cobrosPatrocinio = async (db: Db): Promise<Cobro[]> =>
  (await hayPatrocinios(db)) ? (await cobros(db, null)).map(aCobro) : [];

/**
 * Aviso de Wompi ya autenticado, con referencia pt_. Un pago aprobado por el valor exacto marca la solicitud como
 * pagada y abre el proyecto en la misma sentencia. Si Wompi lo anula, el proyecto se cierra.
 */
export const aplicarPagoPatrocinio = async (db: Db, t: any): Promise<string> => {
  const id = REFERENCIA.exec(String(t?.reference ?? ""))?.[1];
  if (!id) return "referencia-ajena";
  const pago = `wompi:${String(t?.id ?? "")}`;
  if (t?.status === "VOIDED") {
    const [x] = await db`
      with s as (
        update patrocinios set anulado_at = now(), updated_at = now()
        where id = ${id} and pago_id = ${pago} and anulado_at is null returning prueba_id
      ), p as (
        update pruebas set estado = 'cerrado', updated_at = now() where id in (select prueba_id from s) returning id
      )
      select count(*)::int as n from s`;
    return x.n ? "anulado" : "sin-cambio";
  }
  if (t?.status !== "APPROVED") return "sin-aprobar";
  const centavos = Number(t?.amount_in_cents);
  if (t?.currency !== "COP" || !Number.isSafeInteger(centavos)) return "monto-distinto";
  const [x] = await db`
    with s as (
      update patrocinios set pago_id = ${pago}, pagado_at = now(), updated_at = now()
      where id = ${id} and estado = 'aceptada' and pago_id is null and monto_cop::bigint * 100 = ${centavos}::bigint
      returning prueba_id
    ), p as (
      update pruebas set estado = 'abierto', updated_at = now()
      where id in (select prueba_id from s) and estado = 'borrador' returning id
    )
    select (select count(*) from s)::int as pagos, (select count(*) from p)::int as abiertos`;
  if (!x.pagos) return "sin-cambio";
  return x.abiertos ? "pagado-y-abierto" : "pagado";
};
