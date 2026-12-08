// Quién puede abrir las propuestas y las páginas personalizadas (decisión de Pablo, 8 dic 2026).
// Entran el administrador del portal y los miembros de un cliente cuyo portal enlaza esa misma página.
// Los correos viven en la base, nunca en el repositorio. Recibe la conexión como parámetro para poder probarse.
import { esAdmin, type Db, type Persona } from "./portal.ts";

const PREFIJOS = ["/propuestas/", "/soluciones-personalizadas/"];

export const esPaginaDeCliente = (ruta: string) => PREFIJOS.some((p) => ruta.toLowerCase().startsWith(p));

export const puedeVerPagina = async (db: Db, persona: Persona, ruta: string) => {
  if (await esAdmin(db, persona)) return true;
  const filas = await db`
    select 1 from portal_entregables e
    join portal_proyectos pr on pr.id = e.proyecto_id
    join portal_clientes c on c.id = pr.cliente_id
    join portal_miembros m on m.cliente_id = c.id
    where m.email = ${persona.email}
      and e.archivado_at is null and pr.archivado_at is null and c.archivado_at is null
      and split_part(split_part(e.enlace, '?', 1), '#', 1) in (${ruta}, ${"https://lucirme.com" + ruta})
    limit 1`;
  return filas.length > 0;
};
