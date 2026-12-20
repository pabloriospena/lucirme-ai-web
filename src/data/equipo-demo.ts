// Equipo de ejemplo para revisar el diseño de LuciRMe Teams sin entrar (lienzo Equipos rediseño, 17 dic 2026).
// Lo usan las páginas reales del equipo cuando el equipo es "demo-rediseno", solo en vistas previas y en local:
// en producción esas páginas no lo leen. Nombres, textos y cifras son de ejemplo, no de un cliente.
import { hoyBogota, lunesDe, sumarDias } from "../lib/equipo-tareas.ts";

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

// T3. Con ?rol=lider-area, Tomás es líder de Ventas. Bruno también es de Ventas; Carla y Lucía son de otras áreas.
export type RolDemo = "lider" | "integrante" | "lider-area";
export const leerRolDemo = (v: string | null): RolDemo => (v === "integrante" || v === "lider-area" ? v : "lider");
const YO: Record<RolDemo, string> = { lider: "m1", integrante: "m2", "lider-area": "m4" };
const AREAS_DEMO: Record<string, string | null> = { m1: null, m2: "ventas", m3: "operaciones", m4: "ventas", m5: "marketing" };

export const demoEquipo = (rol: RolDemo = "lider") => ({
  id: DEMO_EQUIPO, nombre: "Equipo de ejemplo", rol, miembroId: YO[rol],
  vencido: false, hasta: "2027-03-31",
  miembros: rol === "lider-area" ? miembros.map((m) => (m.id === "m4" ? { ...m, rol: "lider-area" as const } : m)) : miembros,
  area: rol === "lider-area" ? "ventas" : undefined,
  areas: rol === "lider-area" ? AREAS_DEMO : {} as Record<string, string | null>,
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

// Tareas creadas en la demo con Escribe una tarea (T1). Viven en una cookie del navegador de quien prueba, no en la base.
export const DEMO_COOKIE = "lucirme-demo-tareas";
export type TareaDemo = { titulo: string; persona: string; vence: string; revision?: boolean; instrucciones?: string };
export const leerDemo = (valor?: string): TareaDemo[] => {
  try {
    const v = JSON.parse(valor ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.titulo === "string" && typeof x?.persona === "string" && typeof x?.vence === "string").slice(-12) : [];
  } catch {
    return [];
  }
};

export const demoProyecto = (rol: RolDemo = "lider", creadas: TareaDemo[] = []) => {
  const yo = YO[rol];
  // Fechas de ejemplo alrededor de hoy, para ver Semana y Atrasada (T2).
  const hoy = hoyBogota();
  const viernes = sumarDias(lunesDe(hoy), 4);
  const persona = (id: string) => miembros.filter((m) => m.id === id).map((m) => ({ id: m.id, nombre: m.nombre }));
  const asignada = (clave: string, titulo: string, id: string, vence: string, extra: Record<string, unknown> = {}) =>
    tarea(clave, titulo, "integrante", "pendiente", {
      aCargo: persona(id), asignada: id, vence, instrucciones: "", listoCuando: "",
      puedoEntregar: id === yo, meFalta: id === yo, ...extra,
    });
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
    asignada("medir", "Medir cuánto tiempo ahorra", "m2", sumarDias(hoy, -1)),
    asignada("cartera", "Probar el prompt de cartera", "m4", hoy, { estado: "en-curso" }),
    asignada("compartir", "Compartir el resultado con el equipo", "m5", viernes > hoy ? viernes : sumarDias(hoy, 1)),
    asignada("plantilla", "Guardar la plantilla en la carpeta", "m3", sumarDias(hoy, 2), { estado: "lista", hechas: 1 }),
    asignada("leer", "Leer la guía de la sesión", "m2", sumarDias(lunesDe(hoy), 8)),
    ...creadas.map((c, i) => asignada(`creada-${i + 1}`, c.titulo, c.persona, c.vence, { revision: Boolean(c.revision), instrucciones: c.instrucciones ?? "" })),
  ];
  return {
    id: ID_PROYECTO, titulo: "Tu equipo deja de explicarle lo mismo a la IA", intro: "Texto de ejemplo de la introducción del proyecto guiado.",
    tareas, siguiente: "contexto", esperando: undefined, yo,
    progreso: { listas: tareas.filter((t) => t.estado === "lista").length, total: tareas.length },
  };
};

export const demoLectura = {
  horas: 12, validadasMes: 9, porRevisar: 3, personas: 5, subieron: 4,
  quietas: [{ id: "m4", nombre: "Tomás Vela", motivo: "sin-evidencia" as const }],
  porArea: [],
  accion: { tipo: "revisar", texto: "Revisa las 3 evidencias que esperan tu validación." },
};
