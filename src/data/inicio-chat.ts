// Inicio en chat (Notion, Propuesta · Landing clara de lucirme.com, sección 8, aprobada por Pablo el 21 dic 2026 para
// construir: "empecemos el desarrollo, me gusta"). Prototipo: lienzo Inicio de LuciRMe AI en chat.
// Chat guiado con botones. Las respuestas están escritas aquí, iguales para todos, y no gastan IA.
// Habla Lucki, que dice que es una IA. Cada rama termina en un botón que lleva a una página que ya existe.
// Los precios, la clase y los caminos llegan por parámetro desde sus fuentes (premium.ts, pagos-teams.ts,
// clase-abierta.ts y caminos). Aquí no se escribe ningún precio ni fecha a mano.
// Voz de la web: español neutro, tuteando, sin dos puntos, comillas, paréntesis ni guiones largos en los textos.

export type Opcion =
  | "resolver" | "como" | "cuanto" | "equipo" | "puntos"
  | "pres" | "info" | "claude" | "evid" | "carrera" | "otra"
  | "sesiones" | "pablo" | "gratis"
  | "ejemplo" | "planes" | "arranque" | "charla"
  | "negocio" | "empresa" | "producto" | "buscando";

export interface TarjetaCaminoChat {
  titulo: string;
  trayecto: string;
  conteo: string;
  numero: number;
  paso: string;
  href: string;
  slug: string;
  /** El primer paso es una guía que pide el correo antes de abrirse. */
  pideCorreo?: boolean;
}

export interface PlanChat { nombre: string; precio: string; linea: string; destacado?: boolean }

export type Mensaje =
  | { texto: string }
  | { tarjeta: "camino"; camino: TarjetaCaminoChat }
  | { tarjeta: "premium" }
  | { tarjeta: "sesion" }
  | { tarjeta: "planes" }
  | { tarjeta: "enlace"; boton: string; href: string; clave: string };

export interface Nodo { mensajes: Mensaje[]; opciones: Opcion[]; publico: "personas" | "empresas" }

export interface DatosChat {
  /** Tarjetas de los cinco caminos de la rama Tengo algo que resolver ya. */
  caminos: Record<"pres" | "info" | "claude" | "evid" | "carrera", TarjetaCaminoChat>;
  /** Segmentos de la pregunta 1 de /empezar, con la clave que /empezar entiende en ?s=. */
  segmentos: Record<"negocio" | "empresa" | "producto" | "buscando", string>;
  /** Hay una clase gratis con inscripción abierta en clase-abierta.ts. */
  hayClase: boolean;
}

export const SALUDO_PERSONAS = [
  "Hola, soy Lucki, el asistente con IA de LuciRMe AI. Aquí aprendes a usar la IA en tu trabajo con caminos cortos y gratis, y si quieres, resuelves tus dudas en vivo con Pablo.",
  "¿Por dónde quieres empezar?",
];

export const OPCIONES_INICIO: Opcion[] = ["resolver", "como", "cuanto", "equipo"];
/** Con algún proyecto abierto se suma el botón de Descubre. */
export const opcionesInicio = (conDescubre: boolean): Opcion[] => (conDescubre ? [...OPCIONES_INICIO, "puntos"] : OPCIONES_INICIO);

/** Los cinco problemas con los que se elige camino. Los usa también /recursos. */
export const ETIQUETAS_CAMINO = {
  pres: "Preparar presentaciones",
  info: "Resumir y ordenar información",
  claude: "Aprender a usar Claude",
  evid: "Decidir con lo que dicen tus clientes",
  carrera: "Buscar trabajo",
};

export const etiquetas = (d: DatosChat): Record<Opcion, string> => ({
  resolver: "Tengo algo que resolver ya",
  como: "¿Cómo funciona?",
  cuanto: "¿Cuánto cuesta?",
  equipo: "Es para mi equipo",
  puntos: "Prueba, invita y redime",
  ...ETIQUETAS_CAMINO,
  otra: "Otra cosa",
  sesiones: "¿Hay sesiones en vivo?",
  pablo: "¿Quién es Pablo?",
  gratis: "Empezar gratis",
  ejemplo: "Una empresa de ejemplo",
  planes: "Planes y precios",
  arranque: "Cómo arrancamos",
  charla: "Solo una charla o un taller",
  negocio: d.segmentos.negocio,
  empresa: d.segmentos.empresa,
  producto: d.segmentos.producto,
  buscando: d.segmentos.buscando,
});

const QUE_TE_QUITA: Opcion[] = ["pres", "info", "claude", "evid", "carrera", "otra"];
const PREGUNTAS = (s: string): Mensaje[] => [
  { texto: "Con cuatro preguntas más te muestro por dónde empezar." },
  { tarjeta: "enlace", boton: "Seguir con las preguntas", href: `/empezar?s=${s}`, clave: "seguir-preguntas" },
];

export const nodos = (d: DatosChat): Record<Opcion, Nodo> => {
  const camino = (k: keyof DatosChat["caminos"]): Nodo => ({
    mensajes: [{ texto: "Este camino te sirve." }, { tarjeta: "camino", camino: d.caminos[k] }],
    opciones: ["como", "cuanto", "sesiones"],
    publico: "personas",
  });
  return {
    resolver: { mensajes: [{ texto: "¿Qué te quita más tiempo?" }], opciones: QUE_TE_QUITA, publico: "personas" },
    gratis: { mensajes: [{ texto: "Para empezar, cuéntame qué te quita más tiempo." }], opciones: QUE_TE_QUITA, publico: "personas" },
    pres: camino("pres"),
    info: camino("info"),
    claude: camino("claude"),
    evid: camino("evid"),
    carrera: camino("carrera"),
    otra: {
      mensajes: [{ texto: "Te hago cinco preguntas cortas y te armo tu ruta." }, { texto: "La primera. ¿En qué trabajas?" }],
      opciones: ["negocio", "empresa", "producto", "buscando"],
      publico: "personas",
    },
    negocio: { mensajes: PREGUNTAS("negocio"), opciones: ["como", "cuanto"], publico: "personas" },
    empresa: { mensajes: PREGUNTAS("empresa"), opciones: ["como", "cuanto", "equipo"], publico: "personas" },
    producto: { mensajes: PREGUNTAS("producto"), opciones: ["como", "cuanto"], publico: "personas" },
    buscando: { mensajes: PREGUNTAS("buscando"), opciones: ["como", "cuanto"], publico: "personas" },
    como: {
      mensajes: [
        { texto: "Eliges lo que quieres resolver y te muestro el camino. Cada paso trae el prompt y un ejemplo para probarlo con tu propio material, y tu avance queda guardado." },
        { texto: "Si te trabas, llevas tu caso a una sesión en vivo con Pablo." },
      ],
      opciones: ["resolver", "cuanto", "pablo"],
      publico: "personas",
    },
    puntos: {
      mensajes: [
        { texto: "En LuciRMe Descubre pruebas un proyecto, cuentas cómo te fue y ganas 100 puntos. Junto con los de invitar, los redimes por guías y Premium. Para redimir necesitas al menos 2 personas invitadas para una guía y 4 para Premium." },
        { tarjeta: "enlace", boton: "Ver proyectos para probar", href: "/descubre?desde=inicio", clave: "ver-descubre" },
      ],
      opciones: ["resolver", "cuanto"],
      publico: "personas",
    },
    cuanto: {
      mensajes: [
        { texto: "Empezar es gratis. Los pasos gratis de todos los caminos y las sesiones gratis en vivo no cuestan nada." },
        { texto: "Si quieres todo, está Premium." },
        { tarjeta: "premium" },
      ],
      opciones: ["gratis", "sesiones", "pablo"],
      publico: "personas",
    },
    sesiones: {
      mensajes: [
        { texto: d.hayClase ? "Sí. Esta es la próxima sesión gratis." : "Sí. Todavía no hay fecha para la próxima sesión gratis. Deja tu correo y te avisamos." },
        { tarjeta: "sesion" },
      ],
      opciones: ["resolver", "cuanto"],
      publico: "personas",
    },
    pablo: {
      mensajes: [
        { texto: "Pablo Ríos lleva 13 años haciendo producto en startups de Latinoamérica y desde 2013 acompaña a otras personas en su trabajo. Hoy da las sesiones en vivo de LuciRMe." },
        { tarjeta: "enlace", boton: "Conoce su historia", href: "/sobre-pablo", clave: "conoce-su-historia" },
      ],
      opciones: ["resolver", "sesiones"],
      publico: "personas",
    },
    equipo: {
      mensajes: [
        { texto: "Con tu equipo trabajamos así. Armamos un plan por área con las cuentas de IA que ya tienen, cada persona aprende con guías paso a paso y cada mejora queda medida en horas." },
        { texto: "¿Qué quieres ver primero?" },
      ],
      opciones: ["ejemplo", "planes", "arranque", "charla"],
      publico: "empresas",
    },
    ejemplo: {
      mensajes: [
        { texto: "Así se ve una empresa con su plan por área y las horas que ahorra cada una. Los datos son de ejemplo." },
        { tarjeta: "enlace", boton: "Ver la empresa de ejemplo", href: "/empresas/ejemplo", clave: "ver-empresa-ejemplo" },
      ],
      opciones: ["planes", "arranque"],
      publico: "empresas",
    },
    planes: {
      mensajes: [{ texto: "Es la misma plataforma. Cambia cuánto te acompañamos." }, { tarjeta: "planes" }],
      opciones: ["ejemplo", "arranque", "charla"],
      publico: "empresas",
    },
    arranque: {
      mensajes: [
        { texto: "Primero creas la cuenta de tu empresa y nos cuentas sus áreas y sus herramientas. Con eso armamos el plan por área." },
        { texto: "Después cada persona recibe sus guías paso a paso y cada mejora queda escrita con su antes y su después." },
        { tarjeta: "enlace", boton: "Empezar con mi equipo", href: "/empresas/empezar", clave: "empezar-con-mi-equipo" },
      ],
      opciones: ["planes", "ejemplo"],
      publico: "empresas",
    },
    charla: {
      mensajes: [
        { texto: "También damos charlas y cursos a la medida para equipos, sin suscripción." },
        { tarjeta: "enlace", boton: "Pedir cotización", href: "/empresas#formacion", clave: "pedir-cotizacion" },
      ],
      opciones: ["planes", "ejemplo"],
      publico: "empresas",
    },
  };
};
