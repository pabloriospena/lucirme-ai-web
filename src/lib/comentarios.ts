// Canal del comentario "Qué quieres aprender": un webhook de Make (variable COMENTARIOS_WEBHOOK_URL).
// La variable no se crea hasta que Pablo apruebe modificar el escenario. Sin ella, en vista previa el envío se
// simula y no guarda nada, y en producción el bloque no se muestra.
export const urlComentarios = () => (process.env.COMENTARIOS_WEBHOOK_URL || "").trim();
export const comentariosSimulados = () => !urlComentarios() && process.env.VERCEL_ENV !== "production";
export const comentariosVisibles = () => Boolean(urlComentarios()) || comentariosSimulados();
