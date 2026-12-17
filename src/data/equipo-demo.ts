// Equipo de ejemplo para revisar el diseño de LuciRMe Teams sin entrar (lienzo Equipos rediseño, 17 dic 2026).
// Lo usan las páginas reales del equipo cuando el equipo es "demo-rediseno", solo en vistas previas y en local:
// en producción esas páginas no lo leen. Nombres, textos y cifras son de ejemplo, no de un cliente.
export const DEMO_EQUIPO = "demo-rediseno";
export const esDemo = (equipo: string) => equipo === DEMO_EQUIPO && process.env.VERCEL_ENV !== "production";

const miembros = [
  { id: "m1", nombre: "Ana Ruiz", rol: "lider" as const, correo: undefined },
  { id: "m2", nombre: "Bruno Díaz", rol: "integrante" as const, correo: undefined },
  { id: "m3", nombre: "Carla Gómez", rol: "responsable" as const, correo: undefined },
  { id: "m4", nombre: "Tomás Vela", rol: "integrante" as const, correo: undefined },
  { id: "m5", nombre: "Lucía Mora", rol: "integrante" as const, correo: undefined },
];
const ID_PROYECTO = "proyecto-demo";

export const demoEquipo = (rol: "lider" | "integrante" = "lider") => ({
  id: DEMO_EQUIPO, nombre: "Equipo de ejemplo", rol, miembroId: rol === "lider" ? "m1" : "m2",
  vencido: false, hasta: "2027-03-31",
  miembros,
  proyectos: [{ id: ID_PROYECTO, titulo: "Tu equipo deja de explicarle lo mismo a la IA", intro: "Texto de ejemplo de la introducción del proyecto guiado." }],
});

const tarea = (clave: string, titulo: string, rol: string, estado: string, extra: Record<string, unknown> = {}) => ({
  clave, titulo, rol, modo: "una", revision: false, estado,
  instrucciones: "Texto de ejemplo con las instrucciones de la tarea.",
  copiar: "", listoCuando: "Queda lista cuando el administrador la revisa.", campos: [] as { clave: string; etiqueta: string; tipo: "texto" | "fecha" }[],
  hechas: estado === "lista" ? 1 : 0, aCargo: [] as { id: string; nombre: string }[], asignada: undefined,
  puedoEntregar: false, puedoRevisar: false, meFalta: false,
  respuestas: [] as { miembroId: string; nombre: string; datos: Record<string, string>; estado: string; nota: string }[],
  ...extra,
});

export const demoProyecto = (rol: "lider" | "integrante" = "lider") => {
  const yo = rol === "lider" ? "m1" : "m2";
  const integrantes = miembros.filter((m) => m.rol === "integrante").map((m) => ({ id: m.id, nombre: m.nombre }));
  const enviadas = [
    { miembroId: "m4", nombre: "Tomás Vela", datos: { enlace: "Respuesta de ejemplo" }, estado: "en-revision", nota: "" },
    { miembroId: "m5", nombre: "Lucía Mora", datos: { enlace: "Respuesta de ejemplo" }, estado: "lista", nota: "" },
  ];
  const tareas = [
    tarea("elegir", "Elegir un trabajo y la herramienta", "lider", "lista", { aCargo: [{ id: "m1", nombre: "Ana Ruiz" }] }),
    tarea("espacio", "Crear el espacio y compartirlo", "responsable", "lista", { aCargo: [{ id: "m3", nombre: "Carla Gómez" }] }),
    tarea("contexto", "Escribir el contexto", "integrante", "en-curso", {
      modo: "cada-uno", quienes: "integrantes", revision: true, hechas: 1, aCargo: integrantes,
      instrucciones: "Texto de ejemplo. Abre un chat en Claude o en Gemini y pega este texto.\n\nGuarda el resultado como un documento.",
      copiar: "Texto de ejemplo para copiar y pegar en el chat.",
      campos: [{ clave: "enlace", etiqueta: "Tu respuesta", tipo: "texto" }],
      puedoEntregar: rol !== "lider", meFalta: rol !== "lider", puedoRevisar: rol === "lider",
      respuestas: rol === "lider" ? enviadas : [],
    }),
    tarea("instrucciones", "Poner las instrucciones", "responsable", "pendiente", { aCargo: [{ id: "m3", nombre: "Carla Gómez" }] }),
    tarea("probar", "Probar con un caso real", "integrante", "pendiente", { modo: "cada-uno", quienes: "integrantes", aCargo: integrantes }),
    tarea("ajustar", "Ajustar y aprobar", "lider", "pendiente", { aCargo: [{ id: "m1", nombre: "Ana Ruiz" }], revision: false }),
  ];
  return {
    id: ID_PROYECTO, titulo: "Tu equipo deja de explicarle lo mismo a la IA", intro: "Texto de ejemplo de la introducción del proyecto guiado.",
    tareas, siguiente: "contexto", esperando: undefined, yo,
    progreso: { listas: 2, total: tareas.length },
  };
};

export const demoLectura = {
  horas: 12, validadasMes: 9, porRevisar: 3, personas: 5, subieron: 4,
  quietas: [{ id: "m4", nombre: "Tomás Vela", motivo: "sin-evidencia" as const }],
  porArea: [],
  accion: { tipo: "revisar", texto: "Revisa las 3 evidencias que esperan tu validación." },
};
