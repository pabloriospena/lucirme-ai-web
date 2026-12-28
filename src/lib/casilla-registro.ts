// Casilla opcional de correos al crear la cuenta (25 dic 2026). Es la misma casilla de Mi cuenta: mismo texto,
// misma preferencia y mismo registro de autorización. Sin marcarla no se guarda ni se envía nada.
// La marca viaja en una cookie desde /v2/entrar hasta la primera página con sesión, donde la aplica el middleware.
import { registrarAutorizacion } from "./autorizaciones.ts";
import { CORREOS, guardarPreferencia, type Db } from "./cuenta-datos.ts";
import { inscribirCuenta, pasoGratisDe, sincronizarCamino } from "./mailerlite-camino.ts";

export const COOKIE_CORREOS = "lucirme_correos";

/** Si la cuenta se pidió desde Metas y propósitos, la casilla dice otra cosa y entra a su propio grupo. */
export const desdeMetas = (ruta: string | undefined) => /^\/metas($|[/?])/.test(ruta ?? "");

export type ResultadoCasilla = "aplicada" | "ya-tenia" | "sin-guardar";

export const aceptarCorreosAlRegistrarse = async (
  db: Db,
  p: { usuarioId: string; email: string; desde?: string },
  { enviar = fetch, registrar = registrarAutorizacion }: { enviar?: typeof fetch; registrar?: typeof registrarAutorizacion } = {},
): Promise<ResultadoCasilla> => {
  const filas = await db`select activa from preferencias where usuario_id = ${p.usuarioId} and clave = ${CORREOS.clave}`;
  if (filas[0]?.activa === true) return "ya-tenia";
  // Primero la prueba del consentimiento. Si no queda guardada, no se le escribe a nadie.
  const metas = desdeMetas(p.desde);
  if (!(await registrar(p.email, metas ? "correosMetas" : "correos"))) return "sin-guardar";
  await guardarPreferencia(db, p.usuarioId, CORREOS.clave, true);
  // Si MailerLite falla, el consentimiento ya quedó en la cuenta.
  await inscribirCuenta(p.email, enviar, { metas }).catch((e) => console.warn("No se pudo inscribir la cuenta en MailerLite", e));
  // Quien se registró desde un paso gratis de Claude o Evidencia entra al grupo de ese camino, como al abrirlo.
  const slug = p.desde ? pasoGratisDe(p.desde) : undefined;
  if (slug) {
    await sincronizarCamino(db, { usuarioId: p.usuarioId, email: p.email, slug }, enviar)
      .catch((e) => console.warn("No se pudo enviar a MailerLite", e));
  }
  return "aplicada";
};
