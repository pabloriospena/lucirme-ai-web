import { AUTORIZACION } from "../data/autorizacion.ts";
// Mis datos (Cierre 4, decisión de Pablo del 7 dic 2026): casillas, descarga y borrado de la cuenta.
// Al borrar se van el usuario y, en cascada, su avance, puntos, canjes, racha, accesos, invitaciones y casillas.
// Se conservan las autorizaciones (prueba del consentimiento) y las compras (para recuperar el acceso).
// El contacto, los hechos y las inscripciones del funnel (db/032) también se borran.
// MailerLite no se toca desde aquí. Recibe la conexión como parámetro para poder probarse con una base local.
export type Db = (partes: TemplateStringsArray, ...valores: any[]) => Promise<any[]>;

export const REDES = [
  { clave: "sigue-instagram", texto: "Sigo a Pablo en Instagram" },
  { clave: "sigue-tiktok", texto: "Sigo a Pablo en TikTok" },
  { clave: "sigue-facebook", texto: "Sigo a Pablo en Facebook" },
  { clave: "sigue-linkedin", texto: "Sigo a Pablo en LinkedIn" },
];
export const NOMBRE_AL_INVITAR = { clave: "nombre-al-invitar", texto: "Mostrar mi nombre cuando invite a otras personas" };
// El texto de la casilla de correos es el de autorización (src/data/autorizacion.ts). Marcarla lleva a MailerLite (mailerlite-camino.ts).
export const CORREOS = { clave: "correos-contenido", texto: AUTORIZACION.correos };
/** Avisos de proyectos nuevos en LuciRMe Descubre (21 dic 2026). Casilla aparte de la de correos. */
export const AVISOS_PRUEBAS = { clave: "avisos-pruebas", texto: AUTORIZACION.avisoPruebas };
export const CLAVES = [...REDES, NOMBRE_AL_INVITAR, CORREOS, AVISOS_PRUEBAS].map((c) => c.clave);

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

// Las tablas de equipos pueden no estar todavía en una base: sin ellas, no hay nada que exportar ni borrar.
const hayEquipos = async (db: Db) => (await db`select to_regclass('equipo_miembros') is not null as hay`)[0]?.hay === true;

const datosDeEquipos = async (db: Db, lista: string[]) => {
  if (!(await hayEquipos(db))) return [];
  return db`
    select e.nombre as equipo, m.email, m.nombre, m.rol, r.tarea_clave, r.datos, r.entregada_at
    from equipo_miembros m join equipos e on e.id = m.equipo_id
    left join equipo_respuestas r on r.miembro_id = m.id
    where m.email = any(${lista}) order by e.nombre, r.entregada_at`;
};

const canjesDe = async (db: Db, clerkUserId: string) => {
  if (!(await db`select to_regclass('canjes') is not null as hay`)[0]?.hay) return [];
  return db`select c.contenido_slug, c.puntos_invitacion, c.puntos_aprendizaje, c.created_at from canjes c join usuarios u on u.id = c.usuario_id where u.clerk_user_id = ${clerkUserId}`;
};

// LuciRMe Descubre (db/030). Las respuestas se borran solas con la cuenta.
const pruebasDe = async (db: Db, clerkUserId: string) => {
  if (!(await db`select to_regclass('prueba_respuestas') is not null as hay`)[0]?.hay) return [];
  return db`
    select p.nombre as proyecto, i.antes, i.empezada_at, r.respuestas, r.nota, r.puntos, r.estado, r.enviada_at
    from prueba_inicios i join usuarios u on u.id = i.usuario_id join pruebas p on p.id = i.prueba_id
    left join prueba_respuestas r on r.prueba_id = i.prueba_id and r.usuario_id = i.usuario_id
    where u.clerk_user_id = ${clerkUserId} order by i.empezada_at`;
};

// Registro del funnel e inscripciones (db/032), por los correos verificados.
const hayFunnel = async (db: Db) => (await db`select to_regclass('contactos') is not null as hay`)[0]?.hay === true;

const funnelDe = async (db: Db, lista: string[]) => {
  if (!(await hayFunnel(db))) return undefined;
  return {
    contacto: await db`select email, nombre, whatsapp, empresa, utm_source, utm_medium, utm_campaign, pagina, posthog_id, permisos, created_at from contactos where email = any(${lista})`,
    hechos: await db`select e.tipo, e.frente, e.detalle, e.origen, e.fecha from eventos_funnel e join contactos c on c.id = e.contacto_id where c.email = any(${lista}) order by e.fecha`,
    inscripciones: await db`select i.evento, i.titulo, i.temas, i.propuesta, i.created_at from inscripciones i join contactos c on c.id = i.contacto_id where c.email = any(${lista}) order by i.created_at`,
  };
};

// Metas y propósitos (db/043). Lo creado, los avances y los planes se borran con la cuenta. La compra se conserva sin dueño.
const metasDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('metas_items') is not null as hay`;
  if (!t?.hay) return null;
  return {
    nombre: (await db`select p.nombre from metas_perfil p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkUserId}`)[0]?.nombre ?? null,
    metas: await db`select i.datos, i.compartida, i.creado_at from metas_items i join usuarios u on u.id = i.usuario_id where u.clerk_user_id = ${clerkUserId} order by i.creado_at`,
    avances: await db`select i.datos->>'titulo' as titulo, a.cantidad, a.dia::text as dia from metas_avances a join metas_items i on i.id = a.item_id
      join usuarios u on u.id = a.usuario_id where u.clerk_user_id = ${clerkUserId} order by a.dia`,
    planes: await db`select p.plan, p.codigo, p.regalo, p.estado, p.creado_at from metas_pases p join usuarios u on u.id = p.comprador_id where u.clerk_user_id = ${clerkUserId}`,
  };
};

// Al Peso (db/042): los movimientos, correcciones y topes. Se borra solo con la cuenta.
const alPesoDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('al_peso') is not null as hay`;
  if (!t?.hay) return null;
  const [f] = await db`select a.datos from al_peso a join usuarios u on u.id = a.usuario_id where u.clerk_user_id = ${clerkUserId}`;
  return f?.datos ?? null;
};

// correos: solo los verificados de la cuenta, para no entregar datos de otra persona.
// La tabla de laboratorios puede no estar todavía en una base.
const laboratoriosDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('laboratorio_resultados') is not null as hay`;
  if (!t?.hay) return [];
  return db`select r.lab, r.titulo, r.resultado, r.creado_at from laboratorio_resultados r join usuarios u on u.id = r.usuario_id where u.clerk_user_id = ${clerkUserId}`;
};

// Mi caja de prompts (db/044). Se borra con la cuenta, en cascada.
const cajaDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('caja_prompts') is not null as hay`;
  if (!t?.hay) return [];
  return db`select c.prompt_id, c.valores, c.actualizado_at from caja_prompts c join usuarios u on u.id = c.usuario_id where u.clerk_user_id = ${clerkUserId}`;
};

// Hagámoslo juntos (db/049). Se borra con la cuenta, en cascada.
const juntosDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('juntos_marcas') is not null as hay`;
  if (!t?.hay) return { marcas: [], propuestas: [] };
  return {
    marcas: await db`select m.tipo, m.clave, m.dia::text as dia from juntos_marcas m join usuarios u on u.id = m.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    propuestas: await db`select p.texto, p.estado, p.created_at from juntos_propuestas p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkUserId}`,
  };
};

// Los primeros 10 (db/050). La ficha, lo que vende y sus sumas se borran con la cuenta, en cascada.
const impulsorDe = async (db: Db, clerkUserId: string) => {
  const [t] = await db`select to_regclass('impulsores') is not null as hay`;
  if (!t?.hay) return undefined;
  const [f] = await db`
    select i.id, i.nombre, i.para_quien, i.enlace, i.instagram, i.red, i.post_url, i.video_url, i.estado, i.fotos, i.sigue, i.redes, i.posts, i.captura,
      i.autorizo_version, i.created_at, o.nombre as vende
    from impulsores i join usuarios u on u.id = i.usuario_id left join impulsor_ofertas o on o.impulsor_id = i.id
    where u.clerk_user_id = ${clerkUserId}`;
  return f;
};

// La Convocatoria abierta (db/050) pide correo y no pide cuenta: se exporta y se borra por los correos y la cuenta.
const hayPostulaciones = async (db: Db) => (await db`select to_regclass('convocatoria_postulaciones') is not null as hay`)[0]?.hay === true;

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
    canjes: await canjesDe(db, clerkUserId),
    pruebas: await pruebasDe(db, clerkUserId),
    laboratorios: await laboratoriosDe(db, clerkUserId),
    cajaDePrompts: await cajaDe(db, clerkUserId),
    metas: await metasDe(db, clerkUserId),
    alPeso: await alPesoDe(db, clerkUserId),
    hagamosloJuntos: await juntosDe(db, clerkUserId),
    impulsor: await impulsorDe(db, clerkUserId),
    convocatoria: (await hayPostulaciones(db))
      ? await db`select negocio, problema, compartir_con, email, whatsapp, created_at from convocatoria_postulaciones
          where email = any(${correos.map((c) => c.toLowerCase())}) or usuario_id in (select id from usuarios where clerk_user_id = ${clerkUserId})`
      : [],
    accesos,
    personasInvitadas: (invitaciones[0]?.n as number) ?? 0,
    casillas,
    autorizaciones,
    compras,
    equipos: await datosDeEquipos(db, lista),
    recorrido: await funnelDe(db, lista),
  };
};

// En un equipo se van las respuestas propias y la persona queda sin nombre ni correo.
// Las respuestas compartidas son del trabajo de la empresa y se conservan.
export const borrarDatosDeCuenta = async (db: Db, clerkUserId: string, correos: string[] = []) => {
  const lista = correos.map((c) => c.toLowerCase());
  if (lista.length && (await hayEquipos(db))) {
    await db`delete from equipo_respuestas where not compartida and miembro_id in (select id from equipo_miembros where email = any(${lista}))`;
    await db`delete from equipo_asignaciones where miembro_id in (select id from equipo_miembros where email = any(${lista}))`;
    await db`
      update equipo_miembros set email = 'borrado-' || id || '@cuenta.invalid', nombre = 'Cuenta borrada',
        archivado_at = coalesce(archivado_at, now())
      where email = any(${lista})`;
  }
  // El registro del funnel de la persona se va con la cuenta: el de sus correos verificados y el unido a la cuenta.
  if (await hayFunnel(db)) {
    await db`delete from contactos where email = any(${lista}) or usuario_id in (select id from usuarios where clerk_user_id = ${clerkUserId})`;
  }
  // Y lo que hubiera quedado apartado como robot con esos correos (db/045).
  if ((await db`select to_regclass('inscripciones_sospechosas') is not null as hay`)[0]?.hay === true) {
    await db`delete from inscripciones_sospechosas where email = any(${lista})`;
  }
  if (await hayPostulaciones(db)) {
    await db`delete from convocatoria_postulaciones where email = any(${lista}) or usuario_id in (select id from usuarios where clerk_user_id = ${clerkUserId})`;
  }
  await db`delete from usuarios where clerk_user_id = ${clerkUserId}`;
};
