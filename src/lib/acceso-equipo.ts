// Lo que un equipo abre a sus personas (Reglas sección 3, Pablo, 24 dic 2026). Los planes de empresa incluyen los
// laboratorios y los pasos de Premium de los caminos de los bloques que estén en el mapa del equipo, sin cambiar el
// precio. No da nada más: ni productos que se venden sueltos, ni sesiones, ni la suscripción.
// No escribe derechos: se calcula en cada visita, así que sacar a alguien, vencer el plan o quitar un bloque lo cierra.
// Entra quien cumple todo: es miembro activo de un equipo sin archivar, con acceso vigente y plan activo (una empresa
// en prueba no cuenta, un equipo creado a mano sí), y el camino está en el mapa de ese equipo.
import { bloquesDelEquipo } from "./mapa-equipo.ts";
import { personaPortal } from "./portal-sesion.ts";
import type { Db } from "./portal.ts";

export const equiposConPlan = async (db: Db, email: string): Promise<string[]> => {
  const f = await db`
    select e.id from equipo_miembros m
    join equipos e on e.id = m.equipo_id
    left join equipo_empresas x on x.equipo_id = e.id
    where m.email = ${email.toLowerCase()} and m.archivado_at is null and e.archivado_at is null
      and e.acceso_hasta >= (now() at time zone 'America/Bogota')::date
      and (x.equipo_id is null or x.estado = 'activa')`;
  return f.map((x) => x.id as string);
};

export const incluidoPorEquipo = async (db: Db, email: string, camino: string): Promise<boolean> => {
  for (const equipoId of await equiposConPlan(db, email)) {
    if ((await bloquesDelEquipo(db, equipoId)).has(camino)) return true;
  }
  return false;
};

/**
 * Para las páginas: si quien visita entra a este camino por su equipo. Solo vale un correo verificado, porque el equipo
 * se reconoce por correo. Si algo falla, responde que no.
 */
export const abreMiEquipo = async (db: Db, locals: unknown, camino: string): Promise<boolean> => {
  try {
    const persona = await personaPortal(locals);
    return persona ? await incluidoPorEquipo(db, persona.email, camino) : false;
  } catch (e) {
    console.warn("No se pudo leer lo que incluye el equipo", e);
    return false;
  }
};
