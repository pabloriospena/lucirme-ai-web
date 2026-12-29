// Registro del funnel (db/032; Notion, Growth · El funnel completo, secciones 3, 4 y 6, partes 1 y 2).
// Todo formulario escribe primero en la base y después avisa a MailerLite. Si MailerLite falla, el dato ya quedó y
// el envío se reintenta con el siguiente que sí pase. Cada anotación lleva página, UTM e id de PostHog, que salen de la
// visita (cookies y página de origen), sin tocar cada formulario.
// Sin la tabla (antes de correr db/032) los formularios siguen como antes: solo MailerLite.
import { createHash } from "node:crypto";
import { hayBaseDeDatos, sql } from "./db.ts";
import type { Db } from "./cuenta-datos.ts";
import { COOKIE_UTM, utmDeCookie, utmDeParametros, type Utm } from "./utm.ts";

export const ML_SUSCRIPTORES = "https://connect.mailerlite.com/api/subscribers";
/** La cookie que deja PostHog en el navegador, con la clave pública del sitio (components/PostHog.astro). */
export const COOKIE_POSTHOG = "ph_phc_kSyqfd9vkMePJjoH95yV9oPupWgV3de8zftzZLPtzzM7_posthog";
const MAX_INTENTOS = 5;

export interface Contexto {
  request: Request;
  cookies?: { get: (nombre: string) => { value: string } | undefined };
}
export interface Origen {
  pagina?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utmPrimero?: Utm;
  posthog_id?: string;
}

/** Id anónimo de PostHog. Nunca un correo. */
export const leerPosthogId = (valor: string | undefined): string | undefined => {
  if (!valor) return undefined;
  try {
    const id = JSON.parse(valor.startsWith("%") ? decodeURIComponent(valor) : valor)?.distinct_id;
    return typeof id === "string" && /^[A-Za-z0-9._:-]{6,100}$/.test(id) ? id : undefined;
  } catch { return undefined; }
};

/** De dónde viene la visita: la página que envió el formulario, sus UTM, el primer UTM guardado y el id de PostHog. */
export const origenDe = ({ request, cookies }: Contexto): Origen => {
  let pagina: string | undefined;
  let actual: Utm | undefined;
  try {
    const de = new URL(request.headers.get("referer") ?? "");
    // Solo páginas de este mismo sitio.
    if (de.host === new URL(request.url).host || de.host === request.headers.get("host")) {
      pagina = de.pathname.slice(0, 200);
      actual = utmDeParametros(de.searchParams);
    }
  } catch {}
  const primero = utmDeCookie(cookies?.get(COOKIE_UTM)?.value) ?? actual;
  const utm = actual ?? primero;
  return {
    pagina, utm_source: utm?.source, utm_medium: utm?.medium, utm_campaign: utm?.campaign, utmPrimero: primero,
    posthog_id: leerPosthogId(cookies?.get(COOKIE_POSTHOG)?.value),
  };
};

export interface Anotacion {
  email: string;
  tipo: "correo" | "inscripcion" | "pedido_empresa";
  /** De qué formulario salió. */
  formulario: string;
  frente?: "personas" | "empresas";
  usuarioId?: string;
  nombre?: string;
  whatsapp?: string;
  empresa?: string;
  detalle?: Record<string, unknown>;
  /** El cuerpo que se le manda a MailerLite, para poder reintentarlo. */
  mailerlite?: Record<string, unknown>;
}

/** La misma persona, el mismo formulario y el mismo contenido el mismo día son una sola anotación. */
export const claveDe = (a: Pick<Anotacion, "tipo" | "formulario" | "email" | "detalle">, ahora = new Date()) =>
  `${a.tipo}:${a.formulario}:${createHash("sha256").update(`${a.email.trim().toLowerCase()}|${JSON.stringify(a.detalle ?? {})}|${ahora.toISOString().slice(0, 10)}`).digest("hex").slice(0, 32)}`;

export const hayFunnel = async (db: Db) => (await db`select to_regclass('eventos_funnel') is not null as hay`)[0]?.hay === true;

/** Escribe la anotación y devuelve su id. */
export const anotar = async (db: Db, a: Anotacion, o: Origen = {}): Promise<string | null> => {
  // El primer origen va al contacto y el del momento, a la anotación.
  const p = {
    email: a.email, tipo: a.tipo, frente: a.frente ?? "personas", usuario_id: a.usuarioId, nombre: a.nombre, whatsapp: a.whatsapp,
    empresa: a.empresa, detalle: { formulario: a.formulario, ...a.detalle }, clave: claveDe(a), mailerlite: a.mailerlite,
    pagina: o.pagina, utm_source: o.utm_source, utm_medium: o.utm_medium, utm_campaign: o.utm_campaign, posthog_id: o.posthog_id,
  };
  const [f] = await db`select funnel_anotar(${JSON.stringify(p)}::jsonb) as id`;
  const id = (f?.id as string) ?? null;
  const primero = o.utmPrimero;
  if (id && primero) {
    await db`
      update contactos set utm_source = ${primero.source ?? null}, utm_medium = ${primero.medium ?? null}, utm_campaign = ${primero.campaign ?? null}
      where email = ${a.email.trim().toLowerCase()} and created_at > now() - interval '1 minute'`;
  }
  return id;
};

/**
 * En las vistas previas no se escribe en MailerLite, que es el mismo de producción. Para probar un envío real hay que poner
 * MAILERLITE_EN_PREVIEW=1 en ese entorno.
 */
export const mailerliteSimulado = () => process.env.VERCEL_ENV === "preview" && process.env.MAILERLITE_EN_PREVIEW !== "1";

export const fetchMailerLite = async (url: string, init: RequestInit): Promise<Response> => {
  if (mailerliteSimulado()) {
    console.info("[mailerlite] Vista previa: no se envía.");
    return new Response(JSON.stringify({ data: { fields: {} }, simulado: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return fetch(url, init);
};

export const marcarEnviado = (db: Db, id: string) =>
  db`update eventos_funnel set mailerlite_at = now(), mailerlite_pendiente = null where id = ${id}`;

/** Vuelve a mandar lo que quedó sin llegar a MailerLite. Pocos por vez, para no demorar a quien está enviando. */
export const reintentarPendientes = async (db: Db, apiKey: string, cuantos = 3): Promise<number> => {
  if (!apiKey) return 0;
  const filas = await db`
    select id, mailerlite_pendiente as cuerpo from eventos_funnel
    where mailerlite_pendiente is not null and mailerlite_at is null and mailerlite_intentos < ${MAX_INTENTOS}
      and fecha < now() - interval '2 minutes'
    order by mailerlite_intentos, fecha limit ${cuantos}`;
  let enviados = 0;
  for (const f of filas) {
    const cuerpo = typeof f.cuerpo === "string" ? JSON.parse(f.cuerpo) : f.cuerpo;
    const enviar = (c: unknown) => fetchMailerLite(ML_SUSCRIPTORES, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(c),
      signal: AbortSignal.timeout(4000),
    });
    try {
      let r = await enviar(cuerpo);
      if (r.status === 422 && cuerpo.fields) {
        const { fields: _omitido, ...sinCampos } = cuerpo;
        r = await enviar(sinCampos);
      }
      if (r.ok || r.status === 409) { await marcarEnviado(db, f.id as string); enviados++; continue; }
    } catch (e) {
      console.warn("[funnel] No se pudo reintentar", e);
    }
    await db`update eventos_funnel set mailerlite_intentos = mailerlite_intentos + 1 where id = ${f.id}`;
  }
  return enviados;
};

export interface Registro {
  /** guardado: quedó en la base. sin-tabla: todavía no hay registro, se sigue como antes. fallo: no se pudo guardar. */
  estado: "guardado" | "sin-tabla" | "fallo";
  /** Se llama cuando MailerLite ya recibió. De paso reintenta lo que haya quedado atrás. */
  enviado: () => Promise<void>;
}

export const NO_SE_GUARDO = "No pudimos guardar tus datos. Intenta de nuevo en un momento.";

/** Lo que usa cada formulario. Nunca lanza. */
export const registrarFormulario = async (ctx: Contexto, a: Anotacion, base?: Db): Promise<Registro> => {
  const nada = async () => {};
  if (!base && !hayBaseDeDatos()) return { estado: "sin-tabla", enviado: nada };
  try {
    const db = base ?? (sql() as unknown as Db);
    if (!(await hayFunnel(db))) {
      console.error("[funnel] Falta correr db/032_funnel.sql en esta base.");
      return { estado: "sin-tabla", enviado: nada };
    }
    const id = await anotar(db, a, origenDe(ctx));
    if (!id) return { estado: "fallo", enviado: nada };
    return {
      estado: "guardado",
      enviado: async () => {
        try {
          if (!a.mailerlite) return;
          await marcarEnviado(db, id);
          await reintentarPendientes(db, (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim());
        } catch (e) {
          console.warn("[funnel] No se marcó el envío", e);
        }
      },
    };
  } catch (e) {
    console.error(`[funnel] No se guardó el formulario ${a.formulario}`, e);
    return { estado: "fallo", enviado: nada };
  }
};
