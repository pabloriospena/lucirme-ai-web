// Puntos por redes (Reglas LuciRMe sección 3, 9 dic 2026). Cada acción vale una sola vez por persona.
// Esto solo guarda el punto ya verificado. La verificación todavía no está conectada:
//  - Seguir una red: pantallazo revisado con Groq, sin guardar la imagen. Espera /privacidad y la casilla con el visto bueno del abogado.
//  - Comentar un código: lectura del comentario con Composio, por confirmar. Like, guardar y compartir no dan puntos.
// De la imagen solo queda su huella, para detectar el mismo pantallazo en dos cuentas.
import type { Db } from "./cuenta-datos.ts";
import { hayPuntosRedes, PUNTOS_REDES, type AccionRedes } from "./puntos.ts";

export const esAccionRedes = (x: unknown): x is AccionRedes => typeof x === "string" && Object.hasOwn(PUNTOS_REDES, x);

export const huellaDe = async (bytes: Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

export type ResultadoRedes = "registrado" | "ya-registrado" | "accion-desconocida" | "sin-migracion";

export const registrarPuntosRedes = async (
  db: Db,
  usuarioId: string,
  accion: string,
  verificado: { huella?: string; referencia?: string; usuarioRed?: string },
): Promise<ResultadoRedes> => {
  if (!esAccionRedes(accion)) return "accion-desconocida";
  if (!(await hayPuntosRedes(db))) return "sin-migracion";
  const f = await db`
    insert into puntos_redes (usuario_id, accion, puntos, huella, referencia, usuario_red)
    values (${usuarioId}, ${accion}, ${PUNTOS_REDES[accion]}, ${verificado.huella ?? null}, ${verificado.referencia ?? null}, ${verificado.usuarioRed ?? null})
    on conflict (usuario_id, accion) do nothing returning id`;
  return f.length ? "registrado" : "ya-registrado";
};
