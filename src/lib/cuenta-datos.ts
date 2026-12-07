// Mis datos (Cierre 4, decisión de Pablo del 7 dic 2026): casillas, descarga y borrado de la cuenta.
// Al borrar se van el usuario y, en cascada, su avance, puntos, racha, accesos, invitaciones y casillas.
// Se conservan las autorizaciones (prueba del consentimiento) y las compras (para recuperar el acceso).
// MailerLite no se toca desde aquí. Recibe la conexión como parámetro para poder probarse con una base local.
export type Db = (partes: TemplateStringsArray, ...valores: any[]) => Promise<any[]>;

export const REDES = [
  { clave: "sigue-instagram", texto: "Sigo a Pablo en Instagram" },
  { clave: "sigue-tiktok", texto: "Sigo a Pablo en TikTok" },
  { clave: "sigue-facebook", texto: "Sigo a Pablo en Facebook" },
  { clave: "sigue-linkedin", texto: "Sigo a Pablo en LinkedIn" },
];
export const NOMBRE_AL_INVITAR = { clave: "nombre-al-invitar", texto: "Mostrar mi nombre cuando invite a otras personas" };
export const CORREOS = { clave: "correos-contenido", texto: "Recibir correos con contenido nuevo" };
export const CLAVES = [...REDES, NOMBRE_AL_INVITAR, CORREOS].map((c) => c.clave);

export const leerPreferencias = async (db: Db, clerkUserId: string): Promise<Record<string, boolean>> => {
  const filas = await db`
    select p.clave, p.activa from preferencias p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkUserId}`;
  return Object.fromEntries(filas.map((f) => [f.clave as string, f.activa as boolean]));
};

export const guardarPreferencia = async (db: Db, usuario: string, clave: string, activa: boolean) => {
  if (!CLAVES.includes(clave)) return false;
  await db`
    insert into preferencias (usuario_id, clave, activa) values (${usuario}, ${clave}, ${activa})
    on conflict (usuario_id, clave) do update set activa = excluded.activa, actualizado_at = now()`;
  return true;
};

// correos: solo los verificados de la cuenta, para no entregar datos de otra persona.
export const exportarDatos = async (db: Db, clerkUserId: string, correos: string[]) => {
  const lista = correos.map((c) => c.toLowerCase());
  const [cuenta, progreso, logros, accesos, invitaciones, casillas, autorizaciones, compras] = await Promise.all([
    db`select email, rol, codigo_invitacion, created_at from usuarios where clerk_user_id = ${clerkUserId}`,
    db`select p.contenido_slug, p.estado, p.actualizado_at from progreso p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    db`select a.tipo, a.slug, a.dia::text as dia, a.puntos from avance_eventos a join usuarios u on u.id = a.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    db`select d.contenido_slug, d.origen, d.desde, d.hasta from derechos d join usuarios u on u.id = d.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id where u.clerk_user_id = ${clerkUserId}`,
    leerPreferencias(db, clerkUserId),
    db`select email, formulario, version, texto, aceptado_at from autorizaciones where lower(email) = any(${lista})`,
    db`select proveedor, transaccion, contenido_slug, email, estado, creada_at from compras where lower(email) = any(${lista})`,
  ]);
  return {
    cuenta: cuenta[0] ?? null,
    progreso,
    puntos: logros,
    accesos,
    personasInvitadas: (invitaciones[0]?.n as number) ?? 0,
    casillas,
    autorizaciones,
    compras,
  };
};

export const borrarDatosDeCuenta = async (db: Db, clerkUserId: string) => {
  await db`delete from usuarios where clerk_user_id = ${clerkUserId}`;
};
