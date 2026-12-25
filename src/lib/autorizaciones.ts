// Registro de la casilla aceptada: quién, en qué formulario, qué versión del texto y cuándo (Ley 1581 de 2012).
// La tabla está en db/009_autorizaciones.sql. Si la base falla, la persona igual queda inscrita y se avisa en el log.
import { AUTORIZACION, AUTORIZACION_VERSION, type ClaveAutorizacion } from "../data/autorizacion.ts";
import { hayBaseDeDatos, sql } from "./db.ts";

export const registrarAutorizacion = async (email: string, formulario: ClaveAutorizacion): Promise<boolean> => {
  if (!hayBaseDeDatos()) return false;
  try {
    const db = sql();
    await db`insert into autorizaciones (email, formulario, version, texto)
      values (${email.toLowerCase()}, ${formulario}, ${AUTORIZACION_VERSION}, ${AUTORIZACION[formulario]})`;
    return true;
  } catch (e) {
    console.error(`[autorizaciones] No se guardó la autorización del formulario ${formulario}`, e);
    return false;
  }
};
