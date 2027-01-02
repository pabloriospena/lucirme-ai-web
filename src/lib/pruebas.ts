// LuciRMe Descubre: proyectos para probar, respuestas y puntos (db/030). Recibe la conexión como parámetro para poder
// probarse con una base local. Los puntos de una prueba cuentan en el canje junto con los de invitar (src/lib/puntos.ts).
import type { Db } from "./cuenta-datos.ts";
import { congelar, revocarCanjesSinRespaldo } from "./atipicos.ts";
import { costoDe, faltan, hayPruebas, minimoInvitacion, PUNTOS_POR_INVITADO, type Saldo } from "./puntos.ts";
import { PUNTOS_MES_PREMIUM } from "./premium-puntos.ts";
import { hayBaseDeDatos, sql } from "./db.ts";
import { hoyBogota } from "./pagos-teams.ts";
import {
  AFECTA, CUPO_SUGERIDO, LOGRADO, MAX_CARACTERES, MIN_CARACTERES, MIN_NOTAS, MIN_SEGUNDOS, PREGUNTAS, PREGUNTA_ANTES,
  hayEjemplos, PRUEBAS_EJEMPLO, PUNTOS_POR_PRUEBA, TIPOS_PRUEBA, type Prueba, type TipoPrueba,
  FORMAS_PREMIO, MAX_CORTA, MAX_PREGUNTAS, MAX_PREGUNTAS_MARCA, normalizarPregunta, PATROCINIO, REDES,
  type FormaPremio, type Pregunta, type Redes,
} from "../data/pruebas.ts";
import { enlaceDeRed, leerPreguntas } from "./preguntas.ts";
import { textoPrecio } from "../data/precios.ts";

export { hayPruebas };

const aPrueba = (f: any): Prueba => ({
  id: f.id, slug: f.slug, nombre: f.nombre, linea: f.linea, enlace: f.enlace, pasos: f.pasos ?? [], minutos: f.minutos,
  puntos: f.puntos, cupo: f.cupo, tomados: f.tomados, cierra: f.cierra ?? null, estado: f.estado, tipo: f.tipo, marca: f.marca,
  porQue: f.por_que, comision: f.comision, preguntas: (f.preguntas ?? []).map(normalizarPregunta),
  formulario: f.formulario ?? "completo", premioUsd: Number(f.premio_usd ?? 0), premioGanadores: f.premio_ganadores ?? 0,
  premioForma: f.premio_forma ?? "primeras", redes: f.redes ?? {}, codigo: f.codigo, imagen: f.imagen ?? null, notas: f.notas ?? 0,
  // El promedio solo sale desde la quinta nota.
  promedio: (f.notas ?? 0) >= MIN_NOTAS ? Number(f.promedio) : null,
});

/**
 * Todos los proyectos con sus notas vigentes, el más nuevo primero. La nota sale de las mismas respuestas que el informe
 * (cuentaRespuesta): ni las anuladas, ni las que están en revisión, ni las de cuentas que administran el sitio.
 */
export const listarPruebas = async (db: Db): Promise<Prueba[]> => {
  if (!(await hayPruebas(db))) return [];
  const filas = await db`
    select p.id, p.slug, p.nombre, p.linea, p.enlace, p.pasos, p.minutos, p.puntos, p.cupo, p.tomados,
      to_char(p.cierra, 'YYYY-MM-DD') as cierra, p.estado, p.tipo, p.marca, p.por_que, p.comision, p.preguntas, p.codigo, p.imagen,
      to_jsonb(p)->>'formulario' as formulario, to_jsonb(p)->>'premio_usd' as premio_usd,
      (to_jsonb(p)->>'premio_ganadores')::int as premio_ganadores, to_jsonb(p)->>'premio_forma' as premio_forma,
      to_jsonb(p)->'redes' as redes,
      n.notas, n.promedio
    from pruebas p
    left join lateral (
      select count(*)::int as notas, round(avg(r.nota)::numeric, 1) as promedio
      from prueba_respuestas r join usuarios u on u.id = r.usuario_id
      where r.prueba_id = p.id and r.estado = 'valida'
        and not exists (select 1 from puntos_congelados c where c.origen = 'prueba' and c.referencia = r.id and c.estado = 'congelado')
        and not exists (select 1 from portal_admins a where lower(a.email) = lower(u.email))
    ) n on true
    order by p.created_at desc`;
  return filas.map(aPrueba);
};

export const vencida = (p: Prueba, hoy = hoyBogota()) => p.cierra !== null && p.cierra < hoy;
export const estaAbierta = (p: Prueba, hoy = hoyBogota()) => p.estado === "abierto" && !vencida(p, hoy);
export const cuposLibres = (p: Prueba) => Math.max(0, p.cupo - p.tomados);

export interface Mia {
  inicio?: { antes: string; empezadaEn: Date };
  respuesta?: {
    id: string; estado: "valida" | "anulada"; motivo: string | null; correcciones: number; puntos: number; nota: number;
    respuestas: Respuestas; congelada: boolean;
  };
}

export const leerMia = async (db: Db, pruebaId: string, usuarioId: string): Promise<Mia> => {
  const [[i], [r]] = await Promise.all([
    db`select antes, empezada_at from prueba_inicios where prueba_id = ${pruebaId} and usuario_id = ${usuarioId}`,
    db`select r.id, r.estado, r.motivo, r.correcciones, r.puntos, r.nota, r.respuestas,
         exists (select 1 from puntos_congelados c where c.origen = 'prueba' and c.referencia = r.id and c.estado = 'congelado') as congelada
       from prueba_respuestas r where r.prueba_id = ${pruebaId} and r.usuario_id = ${usuarioId}`,
  ]);
  return {
    inicio: i ? { antes: i.antes as string, empezadaEn: new Date(i.empezada_at) } : undefined,
    respuesta: r ? (r as Mia["respuesta"]) : undefined,
  };
};

/** Una opción, un texto o, en selección múltiple, varias opciones. */
export type Propia = string | string[];

export interface Respuestas {
  paraQue: string;
  logrado: keyof typeof LOGRADO;
  freno: string;
  esperabas: string;
  /** Vacío cuando el formulario es el de la marca. */
  afecta: keyof typeof AFECTA | "";
  cinco: string;
  /** Respuestas a las preguntas propias del proyecto, en su orden. */
  propias: Propia[];
}

export type Errores = Record<string, string>;
type Campos = { get(nombre: string): unknown; getAll?(nombre: string): unknown[] };

const texto = (f: Campos, n: string, max = MAX_CARACTERES) => String(f.get(n) ?? "").trim().slice(0, max);
export const errorTexto = (v: string) =>
  v.length >= MIN_CARACTERES ? "" : `Escribe al menos ${MIN_CARACTERES} caracteres. Llevas ${v.length}.`;

export const leerAntes = (f: Campos) => texto(f, "antes");

/** La respuesta a una pregunta propia según su tipo, con su error si falta o no vale. */
const leerPropia = (f: Campos, n: string, q: Pregunta): { valor: Propia; error: string } => {
  if (q.tipo === "larga") {
    const valor = texto(f, n);
    return { valor, error: errorTexto(valor) };
  }
  if (q.tipo === "corta") {
    const valor = texto(f, n, MAX_CORTA);
    return { valor, error: valor ? "" : "Escribe tu respuesta." };
  }
  const validas = q.tipo === "escala" ? ["1", "2", "3", "4", "5"] : q.tipo === "sino" ? ["Sí", "No"] : q.opciones ?? [];
  if (q.tipo === "multiple") {
    const marcadas = (f.getAll ? f.getAll(n) : [f.get(n)]).map(String);
    const valor = validas.filter((o) => marcadas.includes(o));
    return { valor, error: valor.length ? "" : "Marca al menos una opción." };
  }
  const valor = String(f.get(n) ?? "");
  return { valor, error: validas.includes(valor) ? "" : "Elige una opción." };
};

/** Lee el formulario de después de probar. El código del patrocinador se compara aquí. */
export const leerRespuestas = (f: Campos, prueba: Pick<Prueba, "preguntas" | "tipo" | "codigo"> & Partial<Pick<Prueba, "formulario">>) => {
  const errores: Errores = {};
  const completo = prueba.formulario !== "propio";
  const abierta = (n: string) => {
    if (!completo) return "";
    const v = texto(f, n);
    const e = errorTexto(v);
    if (e) errores[n] = e;
    return v;
  };
  const opcion = <T extends string>(n: string, validas: Record<T, string>): T => {
    const v = String(f.get(n) ?? "");
    if (!Object.hasOwn(validas, v)) errores[n] = "Elige una opción.";
    return v as T;
  };
  const logrado = opcion<keyof typeof LOGRADO>("logrado", LOGRADO);
  const respuestas: Respuestas = {
    paraQue: abierta("paraQue"),
    logrado,
    // Si sí lo logró, dónde se frenó es opcional.
    freno: !completo ? "" : logrado === "si" ? texto(f, "freno") : abierta("freno"),
    esperabas: abierta("esperabas"),
    afecta: completo ? opcion<keyof typeof AFECTA>("afecta", AFECTA) : "",
    cinco: abierta("cinco"),
    propias: prueba.preguntas.map((q, i) => {
      const r = leerPropia(f, `propia${i}`, normalizarPregunta(q));
      if (r.error) errores[`propia${i}`] = r.error;
      return r.valor;
    }),
  };
  const nota = Number(f.get("nota"));
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) errores.nota = "Elige una nota.";
  if (prueba.tipo === "patrocinado" && texto(f, "codigo").toLowerCase() !== (prueba.codigo ?? "").trim().toLowerCase()) {
    errores.codigo = "Ese código no coincide. Cópialo tal como lo muestra la marca.";
  }
  return { respuestas, nota, errores, bien: Object.keys(errores).length === 0 };
};

export const textoDe = (v: Propia | undefined) => (Array.isArray(v) ? v.join(", ") : v ?? "");

export const huellaDe = (t: string) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, " ").trim();
// Solo los textos largos sirven para detectar copias: una palabra suelta u opción marcada se repite sin trampa.
const abiertas = (r: Respuestas, preguntas: Pregunta[]) => [
  r.paraQue, r.freno, r.esperabas, r.cinco,
  ...r.propias.filter((_, i) => normalizarPregunta(preguntas[i] ?? "").tipo === "larga").map(textoDe),
];

/** Guarda la respuesta de antes y la hora en que tocó Probar. La primera vez es la que vale. */
export const empezar = async (db: Db, pruebaId: string, usuarioId: string, antes: string) => {
  const f = await db`
    insert into prueba_inicios (prueba_id, usuario_id, antes) values (${pruebaId}, ${usuarioId}, ${antes})
    on conflict (prueba_id, usuario_id) do nothing returning prueba_id`;
  return f.length > 0;
};

/** sin-cupo y sin-puntos guardan la respuesta: la primera porque ya se usaron los cupos con puntos, la otra por ser de administración. */
export type ResultadoEnvio = "ganados" | "en-revision" | "sin-puntos" | "sin-cupo" | "cerrada" | "sin-empezar" | "ya-enviada";

interface Envio {
  prueba: Prueba; usuarioId: string; nombre: string; respuestas: Respuestas; nota: number;
  /** Las cuentas de quien administra no ganan puntos. */
  esAdmin?: boolean;
  ahora?: Date;
}

/** Motivos por los que los puntos quedan en revisión. Una corrección no vuelve a mirar el tiempo. */
const revisar = async (db: Db, id: string, usuarioId: string, huellas: string[], segundos: number | null) => {
  if (segundos !== null && segundos < MIN_SEGUNDOS) await congelar(db, usuarioId, "prueba", [id], "prueba-enviada-en-menos-de-60-segundos");
  if (new Set(huellas).size < huellas.length) await congelar(db, usuarioId, "prueba", [id], "mismo-texto-en-varias-preguntas");
  const copias = await db`select id, usuario_id from prueba_respuestas where usuario_id <> ${usuarioId} and huellas && ${huellas}::text[]`;
  if (copias.length) {
    await congelar(db, usuarioId, "prueba", [id], "mismo-texto-en-dos-cuentas");
    for (const c of copias) await congelar(db, c.usuario_id as string, "prueba", [c.id as string], "mismo-texto-en-dos-cuentas");
  }
  return (await db`select 1 from puntos_congelados where origen = 'prueba' and referencia = ${id} and estado = 'congelado'`).length > 0;
};

export const enviar = async (db: Db, e: Envio): Promise<ResultadoEnvio> => {
  const { prueba, usuarioId } = e;
  const mia = await leerMia(db, prueba.id, usuarioId);
  const huellas = abiertas(e.respuestas, prueba.preguntas).map(huellaDe).filter(Boolean);
  const datos = JSON.stringify(e.respuestas);
  const resultado = (puntos: number, congelada: boolean): ResultadoEnvio =>
    puntos === 0 ? (e.esAdmin ? "sin-puntos" : "sin-cupo") : congelada ? "en-revision" : "ganados";

  // Corregir una respuesta que Pablo anuló, una sola vez. Vale aunque el proyecto ya esté cerrado.
  if (mia.respuesta) {
    const [f] = await db`
      update prueba_respuestas set respuestas = ${datos}::jsonb, nota = ${e.nota}, huellas = ${huellas}::text[], nombre = ${e.nombre},
        estado = 'valida', motivo = null, correcciones = correcciones + 1, enviada_at = now()
      where id = ${mia.respuesta.id} and estado = 'anulada' and correcciones = 0 returning id, puntos`;
    if (!f) return "ya-enviada";
    await db`delete from puntos_congelados where origen = 'prueba' and referencia = ${f.id}`;
    return resultado(f.puntos as number, await revisar(db, f.id as string, usuarioId, huellas, null));
  }

  if (!estaAbierta(prueba)) return "cerrada";
  if (!mia.inicio) return "sin-empezar";
  let puntos = e.esAdmin ? 0 : prueba.puntos;
  let filas: any[] = [];
  try {
    // El cupo y la respuesta van en una sola instrucción: si la respuesta choca, el cupo no se gasta.
    if (puntos > 0) {
      filas = await db`
        with cupo as (update pruebas set tomados = tomados + 1 where id = ${prueba.id} and tomados < cupo returning id)
        insert into prueba_respuestas (prueba_id, usuario_id, nombre, respuestas, nota, huellas, puntos)
        select id, ${usuarioId}, ${e.nombre}, ${datos}::jsonb, ${e.nota}, ${huellas}::text[], ${puntos} from cupo
        returning id`;
    }
    // Sin cupo, o desde una cuenta que administra, la respuesta se recibe sin puntos y no gasta cupo.
    if (!filas.length) {
      puntos = 0;
      filas = await db`
        insert into prueba_respuestas (prueba_id, usuario_id, nombre, respuestas, nota, huellas, puntos)
        values (${prueba.id}, ${usuarioId}, ${e.nombre}, ${datos}::jsonb, ${e.nota}, ${huellas}::text[], 0)
        returning id`;
    }
  } catch (error: any) {
    if (error?.code === "23505") return "ya-enviada";
    throw error;
  }
  const segundos = ((e.ahora ?? new Date()).getTime() - mia.inicio.empezadaEn.getTime()) / 1000;
  return resultado(puntos, await revisar(db, filas[0].id as string, usuarioId, huellas, segundos));
};

/** Pablo quita los puntos de una respuesta, con motivo. Si ya se canjearon, se retira el acceso de los canjes más recientes. */
export const anular = async (db: Db, respuestaId: string, motivo: string) => {
  const [f] = await db`
    update prueba_respuestas set estado = 'anulada', motivo = ${motivo} where id = ${respuestaId} and estado = 'valida'
    returning usuario_id`;
  if (!f) return undefined;
  await db`update puntos_congelados set estado = 'revocado', resuelto_at = now() where origen = 'prueba' and referencia = ${respuestaId} and estado = 'congelado'`;
  return { usuarioId: f.usuario_id as string, canjesRevocados: await revocarCanjesSinRespaldo(db, f.usuario_id as string) };
};

export interface RespuestaAdmin {
  id: string; nombre: string; correo: string; antes: string; respuestas: Respuestas; nota: number; puntos: number;
  estado: "valida" | "anulada"; motivo: string | null; correcciones: number; congelada: boolean; enviadaEn: string;
  /** De una cuenta que administra el sitio: no cuenta en el promedio ni en el informe. */
  deAdmin: boolean;
}

/** La regla única de qué respuestas cuentan, en el promedio público, en el informe y en lo que se copia. */
export const cuentaRespuesta = (r: Pick<RespuestaAdmin, "estado" | "congelada" | "deAdmin">) =>
  r.estado === "valida" && !r.congelada && !r.deAdmin;

export const respuestasDe = async (db: Db, pruebaId: string) => {
  const filas = await db`
    select r.id, r.nombre, u.email as correo, coalesce(i.antes, '') as antes, r.respuestas, r.nota, r.puntos, r.estado, r.motivo,
      r.correcciones, r.enviada_at,
      exists (select 1 from puntos_congelados c where c.origen = 'prueba' and c.referencia = r.id and c.estado = 'congelado') as congelada,
      exists (select 1 from portal_admins a where lower(a.email) = lower(u.email)) as "deAdmin"
    from prueba_respuestas r join usuarios u on u.id = r.usuario_id
    left join prueba_inicios i on i.prueba_id = r.prueba_id and i.usuario_id = r.usuario_id
    where r.prueba_id = ${pruebaId} order by r.enviada_at desc`;
  return filas.map((f) => ({ ...f, enviadaEn: String(f.enviada_at) })) as unknown as RespuestaAdmin[];
};

export const sinEnviar = async (db: Db, pruebaId: string) =>
  (await db`
    select count(*)::int as n from prueba_inicios i join usuarios u on u.id = i.usuario_id where i.prueba_id = ${pruebaId}
    and not exists (select 1 from portal_admins a where lower(a.email) = lower(u.email))
    and not exists (select 1 from prueba_respuestas r where r.prueba_id = i.prueba_id and r.usuario_id = i.usuario_id)`)[0].n as number;

/** Las preguntas y respuestas de una persona, en orden y sin las que no contestó. */
export const detalleDe = (prueba: Pick<Prueba, "preguntas">, r: Pick<RespuestaAdmin, "antes" | "respuestas" | "nota">) => {
  const x = r.respuestas;
  return ([
    [PREGUNTA_ANTES, r.antes], [PREGUNTAS.paraQue, x.paraQue], [PREGUNTAS.logrado, LOGRADO[x.logrado]],
    [PREGUNTAS.freno, x.freno], [PREGUNTAS.esperabas, x.esperabas], [PREGUNTAS.afecta, x.afecta ? AFECTA[x.afecta] : ""],
    [PREGUNTAS.nota, `${r.nota} de 5`], [PREGUNTAS.cinco, x.cinco],
    ...prueba.preguntas.map((q, i) => [normalizarPregunta(q).texto, textoDe(x.propias[i])]),
  ] as [string, string][]).filter(([, a]) => a);
};

/** Las respuestas como texto para copiar, sin nombres ni correos, para poder compartirlas. */
export const comoTexto = (prueba: Pick<Prueba, "nombre" | "preguntas">, lista: RespuestaAdmin[]) =>
  [prueba.nombre, ...lista.filter(cuentaRespuesta).map((r, i) =>
    [`\nRespuesta ${i + 1}`, ...detalleDe(prueba, r).map(([q, a]) => `${q} ${a}`)].join("\n"))].join("\n");

/** Con premio para las primeras: las respuestas válidas más antiguas. */
export const primerasGanadoras = (lista: RespuestaAdmin[], cuantas: number) =>
  lista.filter(cuentaRespuesta).sort((a, b) => Date.parse(a.enviadaEn) - Date.parse(b.enviadaEn)).slice(0, cuantas);

export const slugDe = (nombre: string) => huellaDe(nombre).replace(/ /g, "-").slice(0, 60) || "proyecto";

/** Crea o cambia un proyecto. Devuelve el id, o el error para mostrar en el panel. */
export const guardarPrueba = async (db: Db, f: Campos, id?: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
  const corto = (n: string, max = 200) => String(f.get(n) ?? "").trim().slice(0, max);
  const numero = (n: string) => Math.trunc(Number(f.get(n)));
  const nombre = corto("nombre", 80);
  const linea = corto("linea", 160);
  const enlace = corto("enlace", 500);
  const pasos = corto("pasos", 800).split("\n").map((p) => p.trim()).filter(Boolean);
  const propio = f.get("formulario") === "propio" && corto("tipo") === "patrocinado";
  const armadas = leerPreguntas(f, corto("tipo") === "patrocinado" ? MAX_PREGUNTAS_MARCA : MAX_PREGUNTAS);
  const preguntas = armadas.preguntas;
  const formulario = propio ? "propio" : "completo";
  const conPremio = corto("tipo") === "patrocinado";
  const premioUsd = conPremio ? Math.round(Number(f.get("premioUsd") || 0) * 100) / 100 : 0;
  const premioGanadores = conPremio && premioUsd > 0 ? numero("premioGanadores") : 0;
  const premioForma = (corto("premioForma") || "primeras") as FormaPremio;
  const redes: Redes = {};
  for (const red of Object.keys(REDES) as (keyof typeof REDES)[]) {
    const url = enlaceDeRed(red, corto(red, 300));
    if (url) redes[red] = url;
  }
  const minutos = numero("minutos");
  const cupo = numero("cupo") || CUPO_SUGERIDO;
  const cierra = corto("cierra", 10) || null;
  const estado = corto("estado") || "borrador";
  const tipo = (corto("tipo") || "tuyo") as TipoPrueba;
  const marca = corto("marca", 80) || null;
  const porQue = corto("porQue", 200) || null;
  const codigo = corto("codigo", 60) || null;
  const imagen = corto("imagen", 500) || null;
  const comision = f.get("comision") === "si";

  const error =
    !nombre || !linea ? "Faltan el nombre y la línea de qué hace."
    : !/^https:\/\/[^\s]+\.[^\s]+$/.test(enlace) ? "El enlace debe empezar por https."
    : pasos.length < 1 || pasos.length > 3 ? "Escribe de 1 a 3 pasos, uno por línea."
    : !(minutos > 0) ? "Pon los minutos que toma."
    : !(cupo > 0) ? "El cupo debe ser mayor que cero."
    : cierra && !/^\d{4}-\d{2}-\d{2}$/.test(cierra) ? "La fecha de cierre no es válida."
    : !["borrador", "abierto", "cerrado"].includes(estado) || !Object.hasOwn(TIPOS_PRUEBA, tipo) ? "Datos no válidos."
    : tipo === "recomendado" && !porQue ? "Un recomendado lleva tu línea de por qué."
    : tipo === "patrocinado" && (!marca || !codigo) ? "Un patrocinado necesita la marca y su código."
    : imagen && !/^https:\/\/[^\s]+\.[^\s]+$/.test(imagen) ? "El enlace de la imagen debe empezar por https."
    : armadas.error ? armadas.error
    : propio && !preguntas.length ? "El formulario de la marca necesita al menos una pregunta."
    : !Number.isFinite(premioUsd) || premioUsd < 0 || !Object.hasOwn(FORMAS_PREMIO, premioForma) ? "Revisa el premio."
    : premioUsd > 0 && !(premioGanadores >= 1 && premioGanadores <= PATROCINIO.maxGanadores) ? `El premio es para 1 a ${PATROCINIO.maxGanadores} personas.`
    : "";
  if (error) return { ok: false, error };

  if (id) {
    const [x] = await db`
      update pruebas set nombre = ${nombre}, linea = ${linea}, enlace = ${enlace}, pasos = ${JSON.stringify(pasos)}::jsonb, minutos = ${minutos},
        cupo = ${cupo}, cierra = ${cierra}::date, estado = ${estado}, tipo = ${tipo}, marca = ${marca}, por_que = ${porQue}, comision = ${comision},
        preguntas = ${JSON.stringify(preguntas)}::jsonb, codigo = ${codigo}, imagen = ${imagen}, formulario = ${formulario},
        premio_usd = ${premioUsd}, premio_ganadores = ${premioGanadores}, premio_forma = ${premioForma},
        redes = ${JSON.stringify(redes)}::jsonb, updated_at = now()
      where id = ${id} returning id`;
    return x ? { ok: true, id } : { ok: false, error: "Ese proyecto no existe." };
  }
  const base = slugDe(nombre);
  for (let n = 1; n <= 20; n++) {
    // /descubre/patrocinar es una página: ningún proyecto puede quedar con esa dirección.
    const slug = n === 1 && base !== "patrocinar" ? base : `${base}-${n + (base === "patrocinar" ? 1 : 0)}`;
    const [x] = await db`
      insert into pruebas (slug, nombre, linea, enlace, pasos, minutos, puntos, cupo, cierra, estado, tipo, marca, por_que, comision, preguntas, codigo, imagen,
        formulario, premio_usd, premio_ganadores, premio_forma, redes)
      values (${slug}, ${nombre}, ${linea}, ${enlace}, ${JSON.stringify(pasos)}::jsonb, ${minutos}, ${PUNTOS_POR_PRUEBA}, ${cupo}, ${cierra}::date, ${estado},
        ${tipo}, ${marca}, ${porQue}, ${comision}, ${JSON.stringify(preguntas)}::jsonb, ${codigo}, ${imagen},
        ${formulario}, ${premioUsd}, ${premioGanadores}, ${premioForma}, ${JSON.stringify(redes)}::jsonb)
      on conflict (slug) do nothing returning id`;
    if (x) return { ok: true, id: x.id as string };
  }
  return { ok: false, error: "Cambia el nombre, ya hay muchos iguales." };
};

// Las entradas solo se muestran cuando hay algo que probar, para que nadie llegue a una sección vacía.
// Se recuerda un minuto por instancia, porque la cabecera lo pregunta en cada página.
let recuerdo: { abiertos: boolean; conPuntos: boolean; hasta: number } | undefined;
const loAbierto = async () => {
  // En vista previa siempre, para poder revisar cómo se llega.
  if (hayEjemplos()) return { abiertos: true, conPuntos: true };
  if (!hayBaseDeDatos()) return { abiertos: false, conPuntos: false };
  if (recuerdo && recuerdo.hasta > Date.now()) return recuerdo;
  let abiertas: Prueba[] = [];
  try {
    abiertas = (await listarPruebas(sql())).filter((p) => estaAbierta(p));
  } catch (e) {
    console.warn("[pruebas] No se pudo revisar si hay proyectos abiertos", e);
  }
  recuerdo = { abiertos: abiertas.length > 0, conPuntos: abiertas.some((p) => cuposLibres(p) > 0), hasta: Date.now() + 60_000 };
  return recuerdo;
};
/** Los puntos que hoy se pueden ganar probando, sumando los proyectos abiertos que todavía tienen cupo. */
export const puntosPorProbar = async () => {
  let abiertas: Prueba[] = [];
  if (hayBaseDeDatos()) {
    try {
      abiertas = (await listarPruebas(sql())).filter((p) => estaAbierta(p));
    } catch (e) {
      console.warn("[pruebas] No se pudieron sumar las Luquitas abiertas", e);
    }
  }
  // Fuera de producción y sin proyectos se cuentan los de ejemplo, los mismos que muestra /descubre.
  if (!abiertas.length && hayEjemplos()) abiertas = PRUEBAS_EJEMPLO;
  return abiertas.filter((p) => cuposLibres(p) > 0).reduce((n, p) => n + p.puntos, 0);
};

/** Hay algún proyecto que se puede probar, con o sin puntos. */
export const hayEntradas = async () => (await loAbierto()).abiertos;
/** Hay algún proyecto abierto que todavía da puntos. */
export const hayPuntosPorGanar = async () => (await loAbierto()).conPuntos;

const miles = (n: number) => n.toLocaleString("es-CO");

/** Lo que falta para lo siguiente que se puede abrir, con el reparto y el mínimo de invitados ya aplicados. */
export const siguienteDesbloqueo = (saldo: Saldo) => {
  const guia = costoDe("ruta-claude-tramo-pago")!;
  const paraGuia = faltan(guia, saldo);
  const paraMes = faltan(PUNTOS_MES_PREMIUM, saldo);
  const costo = paraGuia ? guia : PUNTOS_MES_PREMIUM;
  // Cuántas personas faltan para el mínimo de este canje. Se muestra siempre junto a los puntos.
  const personas = Math.max(0, Math.ceil((minimoInvitacion(costo) - saldo.invitacion) / PUNTOS_POR_INVITADO));
  const linea = paraGuia ? `Te faltan ${miles(paraGuia)} Luquitas para abrir una guía de ${textoPrecio("ruta-claude-tramo-pago")}.`
    : paraMes ? `Ya te alcanza para una guía. Te faltan ${miles(paraMes)} Luquitas para un mes de Premium.`
    : "Ya te alcanza para un mes de Premium.";
  const falta = paraGuia || paraMes;
  return {
    linea,
    // Las personas invitadas no se reemplazan probando: se avisa mientras falten.
    invitados: falta && personas > 0
      ? `Para ese canje te falta invitar a ${personas === 1 ? "1 persona" : `${personas} personas`}.` : "",
  };
};

/** Informe para una empresa: solo cifras juntas, sin nombres, correos ni respuestas sueltas. Las trabas las resume Pablo. */
export const informeDeEmpresa = (prueba: Pick<Prueba, "nombre"> & Partial<Pick<Prueba, "preguntas">>, lista: RespuestaAdmin[], sinEnviarlas: number) => {
  const validas = lista.filter(cuentaRespuesta);
  const enviadas = lista.filter((r) => !r.deAdmin);
  const cuantas = <T extends string>(nombres: Record<T, string>, de: (r: RespuestaAdmin) => T) =>
    (Object.keys(nombres) as T[]).map((k) => `${nombres[k]} ${validas.filter((r) => de(r) === k).length}`).join(", ");
  const promedio = validas.length ? (validas.reduce((s, r) => s + r.nota, 0) / validas.length).toLocaleString("es-CO", { maximumFractionDigits: 1 }) : "sin notas";
  return [
    `Informe de ${prueba.nombre}`,
    `Empezaron ${enviadas.length + sinEnviarlas}. Enviaron ${enviadas.length}. Respuestas válidas ${validas.length}.`,
    `Nota promedio de 1 a 5: ${validas.length >= MIN_NOTAS ? promedio : `se muestra desde ${MIN_NOTAS} respuestas`}.`,
    `${PREGUNTAS.logrado} ${cuantas(LOGRADO, (r) => r.respuestas.logrado)}.`,
    ...(validas.some((r) => r.respuestas.afecta) || !prueba.preguntas
      ? [`${PREGUNTAS.afecta} ${cuantas(AFECTA, (r) => r.respuestas.afecta as keyof typeof AFECTA)}.`] : []),
    // Las preguntas de opciones, contadas. Los textos se entregan aparte, sin nombres.
    ...(prueba.preguntas ?? []).map(normalizarPregunta).flatMap((q, i) => {
      const opciones = q.tipo === "escala" ? ["1", "2", "3", "4", "5"] : q.tipo === "sino" ? ["Sí", "No"] : q.opciones ?? [];
      if (!opciones.length) return [];
      const n = (o: string) => validas.filter((r) => ([] as string[]).concat(r.respuestas.propias[i] ?? []).includes(o)).length;
      return [`${q.texto} ${opciones.map((o) => `${o} ${n(o)}`).join(", ")}.`];
    }),
    "Principales trabas, resumidas sin nombres:",
    "",
  ].join("\n");
};
