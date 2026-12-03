// Textos de la casilla de autorización de los formularios de la web nueva (Web LuciRMe v2).
//
// Decisión de Pablo, 2 dic 2026: el texto de Habeas Data no detiene la construcción de ningún formulario.
// La casilla se construye con el texto como contenido configurable, no fijo en el componente. Los textos de abajo
// son PROVISIONALES: los entrega Productos y funnel y los valida después un asesor legal (Ley 1581 de 2012).
// Cuando lleguen, se cambian aquí, sin tocar el diseño ni los formularios.
//
// Solo puntos, comas, signos de admiración e interrogación (Reglas LuciRMe, sección 1).

export const AUTORIZACION = {
  clases: "Autorizo a LuciRMe AI a usar mi correo para avisarme de las próximas clases.",
  rutaWeb: "Autorizo a LuciRMe AI a usar mi correo para avisarme cuando abra el Camino Web.",
} as const;

export type ClaveAutorizacion = keyof typeof AUTORIZACION;
