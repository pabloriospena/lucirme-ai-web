// Recorrido guiado en toda la web (28 dic 2026). Especificación y textos: Notion, Rutas, "Recorrido guiado en toda LuciRMe".
// Aquí van las zonas, los pasos y lo que se recuerda en el navegador. La pantalla está en src/scripts/recorrido.ts.
// El recorrido de Metas es aparte (src/scripts/metas.ts) y no cambia.

export type Zona = "general" | "camino" | "cuenta" | "empresas" | "equipo";

/** clave es el data-recorrido del elemento, o un selector si empieza por #. */
export interface Opcion { clave: string; texto: string }
/** Un paso marca la primera opción que exista para la persona. Sin ninguna, el paso se omite. */
export type Paso = Opcion[];

export const CLAVE_GUARDADO = "lucirme-recorrido";
export const CLAVE_VISITA = "lucirme-recorrido-visita";
export const ESPERA_MS = 2000;

export const PREGUNTA: Record<Zona, string> = {
  general: "¿Te muestro dónde está todo?",
  camino: "¿Te muestro cómo se hace un camino?",
  cuenta: "¿Te muestro qué hay en tu cuenta?",
  empresas: "¿Te muestro dónde está todo para empresas?",
  equipo: "¿Te muestro dónde está cada cosa de tu equipo?",
};

const paso = (clave: string, texto: string): Paso => [{ clave, texto }];

export function pasosDe(zona: Zona, conCuenta: boolean): Paso[] {
  if (zona === "general") {
    return [
      paso("caminos", "En Caminos eliges una tarea y la haces paso a paso con tu IA."),
      paso("recursos", "En Recursos buscas por lo que necesitas, como gastos, currículo o reuniones."),
      paso("clases", "En Clases ves la próxima sesión en vivo y te anotas."),
      paso("lucki", "Si no sabes por dónde empezar, cuéntale a Lucki qué haces."),
      paso("cuenta", conCuenta ? "En Mi cuenta está tu avance y lo que sigue." : "Entra gratis para guardar tu avance."),
    ];
  }
  if (zona === "camino") {
    return [
      conCuenta
        ? paso("#paso-actual", "Este es el paso que te toca.")
        : ["#paso-actual", "primer-paso"].map((clave) => ({ clave, texto: "Empieza por este paso. Se lee sin cuenta." })),
      paso("pasos", "Dentro de cada paso está el prompt que copias y usas en tu IA."),
      paso("laboratorio", "Al final hay un laboratorio para practicar con material inventado."),
    ];
  }
  if (zona === "cuenta") {
    return [
      paso("ruta", "Aquí está lo que sigue para ti."),
      [
        { clave: "caja", texto: "Los prompts que llenes quedan guardados aquí." },
        { clave: "progreso", texto: "Aquí ves los pasos que ya aplicaste." },
      ],
      paso("puntos", "Aquí ves tus Luquitas y tu enlace para invitar."),
    ];
  }
  if (zona === "empresas") {
    return [
      paso("como-funciona", "En Cómo funciona ves cómo se arma el plan de tu equipo."),
      paso("planes", "En Planes está lo que trae cada uno."),
      paso("empezar", "Con Empezar armas el plan de tu equipo."),
    ];
  }
  return [
    paso("mapa", "En Mapa está el plan de IA de tu equipo, por área."),
    paso("proyecto", "En Tareas ves el proyecto guiado y cuántas van listas."),
    // Quien lidera ve Equipo. Quien integra no lo tiene y ve Evidencias.
    [
      { clave: "personas", texto: "En Equipo están las personas y desde ahí invitas cuando quieras." },
      { clave: "evidencias", texto: "En Evidencias queda lo que va haciendo el equipo." },
    ],
  ];
}

const limpia = (ruta: string) => ruta.replace(/\/+$/, "") || "/";
const CAMINOS_CON_EJEMPLOS = ["/ruta-claude", "/ruta-evidencia", "/ruta-product", "/ruta-web"];

/** La zona donde el recorrido se ofrece solo. En cualquier otra página no sale. */
export function zonaAuto(ruta: string): Zona | undefined {
  const p = limpia(ruta);
  if (p === "/" || p === "/recursos") return "general";
  if (/^\/camino\/[^/]+$/.test(p) || CAMINOS_CON_EJEMPLOS.includes(p)) return "camino";
  if (p === "/v2/mi-cuenta") return "cuenta";
  if (p === "/empresas") return "empresas";
  return undefined;
}

/** La que repite Ver recorrido: la de la zona donde está la persona, o el general. */
export function zonaManual(ruta: string): Zona {
  return zonaAuto(ruta) ?? (limpia(ruta).startsWith("/empresas/") ? "empresas" : "general");
}

/** Las pantallas del panel de equipo. Dentro de una tarea, en el plan, el pago o la bienvenida no sale. */
export const esPanelDeEquipo = (ruta: string) => /^\/equipo\/[^/]+(\/(mapa|evidencias|avance|personas))?$/.test(limpia(ruta));

export interface Guardado { saltado: boolean; vistas: Zona[] }

export function leerGuardado(texto: string | null): Guardado {
  try {
    const g = JSON.parse(texto ?? "{}");
    return { saltado: g?.saltado === true, vistas: Array.isArray(g?.vistas) ? g.vistas : [] };
  } catch {
    return { saltado: false, vistas: [] };
  }
}

export const seOfrece = (g: Guardado, zona: Zona) => !g.saltado && !g.vistas.includes(zona);
export const conVista = (g: Guardado, zona: Zona): Guardado => (g.vistas.includes(zona) ? g : { ...g, vistas: [...g.vistas, zona] });
