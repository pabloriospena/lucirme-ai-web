// Invitaciones (Web LuciRMe v2, Fase 3). Decisión de Pablo, 1 dic 2026: 5 invitaciones desbloquean un recurso de pago
// y una invitación cuenta cuando la persona invitada crea su cuenta con el enlace.
import { comprasDeCuentaNueva } from "./pagos/cuenta-nueva.ts";
import { sql } from "./db.ts";

export const INVITACIONES_REQUERIDAS = 5;

/**
 * Se pone en true cuando exista la entrega de los beneficios. Mientras tanto se cuentan los invitados,
 * pero ningún beneficio se muestra como activo (Pablo, 7 dic 2026).
 */
export const ENTREGA_REFERIDOS_ACTIVA = false;
export const COOKIE_REF = "lucirme_ref";
// La cuenta debe ser nueva para contar: solo vale si se creó en las últimas 24 horas.
const VENTANA_CUENTA_NUEVA_MS = 24 * 60 * 60 * 1000;

const DESECHABLES = new Set([
  "mailinator.com", "10minutemail.com", "guerrillamail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com",
]);
export const esCorreoDesechable = (email: string) => DESECHABLES.has(email.split("@")[1]?.toLowerCase() ?? "");

export const codigoValido = (c: unknown): c is string => typeof c === "string" && /^[A-Za-z0-9]{6,12}$/.test(c);

const nuevoCodigo = () => crypto.randomUUID().replace(/-/g, "").slice(0, 8).toLowerCase();

interface Persona {
  clerkUserId: string;
  email: string;
  // Fecha de creación de la cuenta en Clerk, en milisegundos.
  cuentaCreadaEn?: number;
}

const usuarioId = async (p: Persona): Promise<string> => {
  const db = sql();
  const f = await db`
    insert into usuarios (clerk_user_id, email) values (${p.clerkUserId}, ${p.email})
    on conflict (clerk_user_id) do update set email = excluded.email
    returning id, (xmax = 0) as nueva`;
  if (f[0].nueva) await comprasDeCuentaNueva(db, f[0].id as string, p.email);
  return f[0].id as string;
};

export const codigoDe = async (p: Persona): Promise<string> => {
  const db = sql();
  const id = await usuarioId(p);
  const actual = await db`select codigo_invitacion from usuarios where id = ${id}`;
  if (actual[0]?.codigo_invitacion) return actual[0].codigo_invitacion as string;
  for (let i = 0; i < 5; i++) {
    const c = nuevoCodigo();
    const r = await db`update usuarios set codigo_invitacion = ${c} where id = ${id} and codigo_invitacion is null returning codigo_invitacion`;
    if (r[0]) return r[0].codigo_invitacion as string;
    const otra = await db`select codigo_invitacion from usuarios where id = ${id}`;
    if (otra[0]?.codigo_invitacion) return otra[0].codigo_invitacion as string;
  }
  throw new Error("sin-codigo");
};

export const contarInvitados = async (p: Persona): Promise<number> => {
  const db = sql();
  const f = await db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id where u.clerk_user_id = ${p.clerkUserId}`;
  return (f[0]?.n as number) ?? 0;
};

export type ResultadoInvitacion = "registrada" | "ya-registrada" | "codigo-desconocido" | "uno-mismo" | "correo-desechable" | "cuenta-no-nueva";

// Registra que esta persona creó su cuenta con el enlace de otra. Una persona solo puede ser invitada una vez.
export const registrarInvitacion = async (p: Persona, codigo: string): Promise<ResultadoInvitacion> => {
  const db = sql();
  const aliado = await db`select id, clerk_user_id, email from usuarios where codigo_invitacion = ${codigo.toLowerCase()}`;
  if (!aliado[0]) return "codigo-desconocido";
  if (aliado[0].clerk_user_id === p.clerkUserId || (aliado[0].email as string).toLowerCase() === p.email.toLowerCase()) return "uno-mismo";
  if (esCorreoDesechable(p.email)) return "correo-desechable";
  const id = await usuarioId(p);
  const previa = await db`select 1 from referidos where referido_id = ${id}`;
  if (previa[0]) return "ya-registrada";
  if (!p.cuentaCreadaEn || Date.now() - p.cuentaCreadaEn > VENTANA_CUENTA_NUEVA_MS) return "cuenta-no-nueva";
  await db`insert into referidos (aliado_id, referido_id, fuente) values (${aliado[0].id}, ${id}, 'enlace') on conflict (referido_id) do nothing`;
  return "registrada";
};
