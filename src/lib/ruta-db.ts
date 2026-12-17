// Guarda y lee la ruta de una persona (Personas, corte A, 17 dic 2026). La tabla está en db/022_rutas_personas.sql.
// La ruta no se guarda armada: se guardan las respuestas y se vuelve a armar con las reglas de src/data/ruta-personas.ts.
// Si la tabla todavía no existe, Mi cuenta sigue como antes y guardar avisa que no se pudo.
import { caminosDeRuta, MAX_TAREA, type Respuestas } from "../data/ruta-personas.ts";
import type { Db } from "./cuenta-datos.ts";

export const guardarRuta = async (db: Db, usuarioId: string, r: Respuestas, tarea: string, autoriza: boolean) => {
  const texto = autoriza ? tarea.trim().slice(0, MAX_TAREA) || null : null;
  await db`
    insert into rutas_personas (usuario_id, segmento, temas, ia, ritmo, caminos, tarea, autoriza_patrones)
    values (${usuarioId}, ${r.segmento ?? null}, ${r.temas}, ${r.ia ?? null}, ${r.ritmo ?? null}, ${caminosDeRuta(r)}, ${texto}, ${autoriza})
    on conflict (usuario_id) do update set segmento = excluded.segmento, temas = excluded.temas, ia = excluded.ia,
      ritmo = excluded.ritmo, caminos = excluded.caminos, tarea = excluded.tarea, autoriza_patrones = excluded.autoriza_patrones,
      updated_at = now()`;
};

export const leerRuta = async (db: Db, clerkUserId: string): Promise<Respuestas | undefined> => {
  const [f] = await db`
    select r.segmento, r.temas, r.ia, r.ritmo from rutas_personas r join usuarios u on u.id = r.usuario_id
    where u.clerk_user_id = ${clerkUserId}`;
  if (!f) return undefined;
  return { segmento: f.segmento ?? undefined, temas: (f.temas as string[]) ?? [], ia: f.ia ?? undefined, ritmo: f.ritmo ?? undefined };
};

// Borra las respuestas y la ruta. El avance de los pasos, los puntos y las invitaciones no se tocan.
export const borrarRuta = async (db: Db, clerkUserId: string) => {
  await db`delete from rutas_personas where usuario_id in (select id from usuarios where clerk_user_id = ${clerkUserId})`;
};
