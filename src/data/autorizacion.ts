// Textos de la casilla de autorización de los formularios de la web nueva (Web LuciRMe v2).
//
// Textos entregados por Productos y funnel y aprobados por Pablo el 7 dic 2026. Siguen sin validación de abogado
// (Ley 1581 de 2012). Se cambian aquí, sin tocar el diseño ni los formularios.
// Cada vez que cambie un texto, cambia también AUTORIZACION_VERSION: con ella se guarda qué aceptó cada persona.
//
// Solo puntos, comas, signos de admiración e interrogación (Reglas LuciRMe, sección 1).

export const AUTORIZACION_VERSION = "2026-12-07";

export const AUTORIZACION = {
  clases: "Autorizo a LuciRMe AI a guardar mi correo y los temas que elijo, y a escribirme sobre las próximas clases. Puedo darme de baja cuando quiera.",
  rutaWeb: "Autorizo a LuciRMe AI a guardar mi correo y la opción que elijo, y a escribirme cuando abra el Camino Web. Puedo darme de baja cuando quiera.",
  comentario: "Autorizo a LuciRMe AI a guardar mi nombre, mi correo y mi comentario para decidir qué enseñar.",
} as const;

export type ClaveAutorizacion = keyof typeof AUTORIZACION;
