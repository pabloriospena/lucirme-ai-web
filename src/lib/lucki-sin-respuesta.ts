// Lo que Lucki no supo responder, para decidir qué contenido crear. Se guarda solo el tema en pocas palabras, ya sin
// datos personales (limpiarTema en lucki.ts). Ni la pregunta, ni la cuenta, ni la dirección IP.
// La tabla es db/037_lucki_sin_respuesta.sql. Mientras no exista, no se guarda nada y Lucki responde igual.
import { hayBaseDeDatos, sql } from "./db.ts";

export async function anotarSinRespuesta(tema: string): Promise<void> {
  if (!tema || !hayBaseDeDatos()) return;
  try {
    await sql()`insert into lucki_sin_respuesta (tema) values (${tema})`;
  } catch {
    console.warn("lucki: no se anotó el tema sin respuesta");
  }
}
