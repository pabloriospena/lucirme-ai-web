// Parámetros de Pablo para armar planes y sugerencias (Plan con IA, corte 2, 19 dic 2026).
// Fuente: Notion, Definición · Arranque, plan armado con IA y sugerencias con progreso (sección 4 y sección 9)
// y su subpágina Teams · Configurar proyectos y crear y ver tareas de forma fácil (sección 6).
// La ruta de personas (src/data/ruta-personas.ts) y el plan de LuciRMe Teams (src/lib/plan-ia.ts y src/lib/empresas.ts)
// leen sus topes de aquí. La pantalla Cómo se arma tu plan, en /patrones, muestra este archivo tal cual.
//
// Cómo se cambia: Pablo lo pide, se cambia el valor, se sube la versión y la fecha, y se anota en la página de Notion.
// Un parámetro pendiente es una regla que la web ya usa pero que Pablo todavía no decidió como parámetro. Su valor
// es el de hoy en el código. No se inventa ninguno.

export const VERSION_PARAMETROS = 2;
export const FECHA_PARAMETROS = "2026-12-19";

export type EspacioParametro = "personas" | "empresas" | "proyectos";
export type EstadoParametro = "decidido" | "pendiente";

export interface Parametro {
  id: string;
  espacio: EspacioParametro;
  nombre: string;
  /** Lo que se decidió, en una línea, como se muestra en /patrones. */
  valor: string;
  estado: EstadoParametro;
  /** Fecha y palabras de Pablo cuando decidió. */
  decision?: { fecha: string; palabras: string };
  /** Dónde se usa hoy en el código, o que todavía no se usa. */
  usaHoy: string;
}

/** Valores que lee el código. Cambiar uno aquí cambia la ruta o el plan. */
export const PARAMETROS = {
  version: VERSION_PARAMETROS,
  fecha: FECHA_PARAMETROS,
  personas: {
    /** P1. Una persona arrancó bien si hace su primer paso en estos días. */
    diasPrimerPaso: 7,
    /** P2. Gratis antes que pago y terminar un camino antes de abrir otro. */
    gratisAntesQuePago: true,
    terminarCaminoAntesDeOtro: true,
    /** P3. Hasta cuántos caminos lleva una ruta a la vez. Es la regla 2 de la ruta, publicada el 17 dic. */
    maxCaminos: 2,
    /** P4. Pasos por semana según el tiempo que la persona dijo tener. Es la regla 4 de la ruta. */
    pasosPorSemana: { "15m": 1, "1h": 2, "2h": Infinity } as Record<string, number>,
    /** P5. Textos en la IA de cada persona y versión gratis si no usa ninguna. */
    textosEnSuIa: true,
    versionGratisSinIa: true,
    /** P6. Pago en los momentos del Mapa de cobro del 9 dic, y como mucho 1 de pago entre las sugerencias a la vista. */
    maxPagoEntreVisibles: 1,
    /** P7. Cuándo sugerir. */
    sugerirAlTerminarPaso: true,
    sugerirAlTerminarCamino: true,
    diasSinAvanzarParaAlgoCorto: 7,
    /** P8. Cuánto sugerir. */
    sugerenciasVisibles: 3,
    recomendadas: 1,
    diasSinVolverDescartada: 30,
    /** P9. Solo herramientas de la web y del catálogo de conectores. */
    soloHerramientasDelCatalogo: true,
    /** P12. Sugerencias con IA a lo sumo 1 vez por semana por cuenta, y sin IA para quien no tiene cuenta. */
    sugerenciasIaPorSemana: 1,
    iaSoloConCuenta: true,
  },
  teams: {
    /** T1. Quién crea tareas. */
    creanTareas: ["pablo", "administrador", "lider-de-area"] as const,
    /** T2. Lo obligatorio en una tarea. */
    obligatorioEnTarea: ["titulo", "persona", "fecha"] as const,
    /** T3. La IA propone tareas desde una iniciativa y ayuda a redactar, siempre como borrador. */
    iaProponeTareas: true,
    iaSiempreBorrador: true,
    /** T4. Tareas por persona por semana al arrancar. */
    tareasPorPersonaSemana: 1,
    /** T5. Iniciativas del plan. */
    minIniciativas: 3,
    maxIniciativas: 5,
    /** T6. Cuándo entra Pablo según el plan. */
    horasAjusteAsincrono: 72,
    /** T7. Tope de IA. */
    regeneracionesPorPlan: 3,
    tareasIaPorMes: 20,
  },
  portal: {
    /** R1. El cliente responde un arranque corto y la IA arma un borrador que Pablo aprueba antes de que el cliente lo vea. */
    pabloApruebaBorrador: true,
    /** R6. Borradores y regeneraciones por proyecto. */
    borradoresPorProyecto: 1,
    regeneracionesPorProyecto: 2,
  },
};

export type Parametros = typeof PARAMETROS;

const dic19 = (palabras: string) => ({ fecha: "2026-12-19", palabras });
const CUATRO = dic19("Las cuatro como sugieres");
const TRES_TEAMS = dic19("Las tres como sugieres");
const TRES_PORTAL = dic19("Los tres como sugieres");
// P3, P4 y P12 de personas, decididos el 19 dic 2026 a las 22:18 UTC con las mismas palabras que T1 a T3.
const TRES_PERSONAS = dic19("Las tres como sugieres");

/** Los parámetros en texto, en el orden de Notion. Es lo que ve Pablo en Cómo se arma tu plan. */
export const LISTA_PARAMETROS: Parametro[] = [
  { id: "P1", espacio: "personas", nombre: "Qué es arrancar bien", estado: "decidido", decision: CUATRO,
    valor: `Hacer el primer paso en ${PARAMETROS.personas.diasPrimerPaso} días.`, usaHoy: "Todavía no se usa. Lo leerán las sugerencias y la medición." },
  { id: "P2", espacio: "personas", nombre: "Prioridad del contenido", estado: "decidido", decision: CUATRO,
    valor: "Gratis antes que pago. Terminar un camino antes de abrir otro.", usaHoy: "Ruta de personas, solo pasos gratis y el candado al final de cada camino." },
  { id: "P3", espacio: "personas", nombre: "Tamaño de la ruta", estado: "decidido", decision: TRES_PERSONAS,
    valor: `Hasta ${PARAMETROS.personas.maxCaminos} caminos a la vez, como la regla 2 de la ruta publicada el 17 dic.`, usaHoy: "Ruta de personas." },
  { id: "P4", espacio: "personas", nombre: "Ritmo", estado: "decidido", decision: TRES_PERSONAS,
    valor: "1 paso a la semana con 15 minutos, 2 con 1 hora y un camino por semana con más de 2 horas, como la regla 4 de la ruta.", usaHoy: "Ruta de personas." },
  { id: "P5", espacio: "personas", nombre: "IA de cada quien", estado: "decidido", decision: CUATRO,
    valor: "Textos y versiones en la IA de cada persona. Si no usa ninguna, una versión gratis sin pagar nada.", usaHoy: "Plan de Teams, en el texto que se le manda a la IA." },
  { id: "P6", espacio: "personas", nombre: "Momento de pago", estado: "decidido", decision: CUATRO,
    valor: `En los momentos del Mapa de cobro del 9 dic. Como mucho ${PARAMETROS.personas.maxPagoEntreVisibles} de pago entre las ${PARAMETROS.personas.sugerenciasVisibles} sugerencias a la vista.`, usaHoy: "Todavía no se usa. Lo leerán las sugerencias." },
  { id: "P7", espacio: "personas", nombre: "Cuándo sugerir", estado: "decidido", decision: CUATRO,
    valor: `Al terminar un paso o un camino, y algo corto tras ${PARAMETROS.personas.diasSinAvanzarParaAlgoCorto} días sin avanzar.`, usaHoy: "Todavía no se usa. Lo leerán las sugerencias." },
  { id: "P8", espacio: "personas", nombre: "Cuánto sugerir", estado: "decidido", decision: CUATRO,
    valor: `${PARAMETROS.personas.sugerenciasVisibles} a la vista y ${PARAMETROS.personas.recomendadas} Recomendada. Una descartada no vuelve en ${PARAMETROS.personas.diasSinVolverDescartada} días.`, usaHoy: "Todavía no se usa. Lo leerán las sugerencias." },
  { id: "P9", espacio: "personas", nombre: "Herramientas que se pueden sugerir", estado: "decidido", decision: CUATRO,
    valor: "Solo las de la web y las del catálogo de conectores. Una nueva entra con el sí de Pablo.", usaHoy: "Plan de Teams, que solo acepta conectores del catálogo." },
  { id: "P10", espacio: "personas", nombre: "Qué nunca hace la IA", estado: "decidido", decision: CUATRO,
    valor: "Inventar datos, casos ni resultados. Prometer horas de Pablo. Mencionar la comunidad mientras no exista.", usaHoy: "Plan de Teams, en el texto que se le manda a la IA y en la limpieza de lo que devuelve." },
  { id: "P12", espacio: "personas", nombre: "Tope de sugerencias con IA", estado: "decidido", decision: TRES_PERSONAS,
    valor: `Sugerencias con IA a lo sumo ${PARAMETROS.personas.sugerenciasIaPorSemana} vez por semana por cuenta. Sin IA para quien no tiene cuenta.`, usaHoy: "Todavía no se usa. Entra con las sugerencias con IA (corte 5)." },

  { id: "T1", espacio: "empresas", nombre: "Quién crea tareas", estado: "decidido", decision: TRES_TEAMS,
    valor: "Pablo, el Administrador de la empresa y el líder de área en su área.", usaHoy: "Pablo y el Administrador ya crean tareas. El líder de área entra con el corte T3." },
  { id: "T2", espacio: "empresas", nombre: "Qué es obligatorio en una tarea", estado: "decidido", decision: TRES_TEAMS,
    valor: "Título, persona y fecha. Lo demás es opcional.", usaHoy: "Escribe una tarea, publicado el 19 dic." },
  { id: "T3", espacio: "empresas", nombre: "Qué hace la IA con las tareas", estado: "decidido", decision: TRES_TEAMS,
    valor: "Propone tareas desde una iniciativa y ayuda a redactar, siempre como borrador que una persona confirma.", usaHoy: "Todavía no se usa. Entra con el corte T5." },
  { id: "T4", espacio: "empresas", nombre: "Ritmo por persona", estado: "decidido", decision: CUATRO,
    valor: `Al arrancar, ${PARAMETROS.teams.tareasPorPersonaSemana} tarea por persona por semana.`, usaHoy: "Aviso suave al crear una tarea en Teams." },
  { id: "T5", espacio: "empresas", nombre: "Tamaño del plan", estado: "decidido", decision: CUATRO,
    valor: `De ${PARAMETROS.teams.minIniciativas} a ${PARAMETROS.teams.maxIniciativas} iniciativas.`, usaHoy: "Plan de Teams armado con IA." },
  { id: "T6", espacio: "empresas", nombre: "Cuándo entra Pablo", estado: "decidido", decision: CUATRO,
    valor: `Autónomo nunca. Asíncrono con ajustes en ${PARAMETROS.teams.horasAjusteAsincrono} horas. En vivo en sesión.`, usaHoy: "Ajustes de Asíncrono en Teams." },
  { id: "T7", espacio: "empresas", nombre: "Tope de IA", estado: "decidido", decision: CUATRO,
    valor: `${PARAMETROS.teams.regeneracionesPorPlan} regeneraciones por plan y ${PARAMETROS.teams.tareasIaPorMes} tareas con IA al mes por empresa.`, usaHoy: "Las regeneraciones del plan de Teams. Las tareas con IA entran con el corte T5." },

  { id: "R1", espacio: "proyectos", nombre: "Quién configura el arranque", estado: "decidido", decision: TRES_PORTAL,
    valor: "El cliente responde un arranque corto y la IA arma un borrador que Pablo aprueba antes de que el cliente lo vea.", usaHoy: "Todavía no se usa. Entra con el arranque de proyectos." },
  { id: "R2", espacio: "proyectos", nombre: "De dónde arma la IA el borrador", estado: "decidido", decision: TRES_PORTAL,
    valor: "De la propuesta aprobada, las respuestas del cliente y el catálogo.", usaHoy: "Todavía no se usa." },
  { id: "R3", espacio: "proyectos", nombre: "Qué puede cambiar el cliente", estado: "decidido", decision: TRES_PORTAL,
    valor: "Comentar, subir archivos y crear sus tareas en Pendientes del cliente. Fases y entregables solo Pablo.", usaHoy: "Todavía no se usa." },
  { id: "R4", espacio: "proyectos", nombre: "Sugerencias en el portal", estado: "decidido", decision: TRES_PORTAL,
    valor: "Guías, herramientas y conectores del catálogo, sin productos de pago de personas.", usaHoy: "Todavía no se usa." },
  { id: "R5", espacio: "proyectos", nombre: "Tareas en el portal", estado: "decidido", decision: TRES_PORTAL,
    valor: "El mismo patrón de Teams. Título, persona y fecha, con vistas por persona y semana.", usaHoy: "Todavía no se usa." },
  { id: "R6", espacio: "proyectos", nombre: "Tope de IA en proyectos", estado: "decidido", decision: TRES_PORTAL,
    valor: `${PARAMETROS.portal.borradoresPorProyecto} borrador y ${PARAMETROS.portal.regeneracionesPorProyecto} regeneraciones por proyecto.`, usaHoy: "Todavía no se usa." },
];
