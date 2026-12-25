// Inicio en chat (Notion, Propuesta · Landing clara de lucirme.com, sección 8, aprobada por Pablo el 21 dic 2026 para
// construir: "empecemos el desarrollo, me gusta"). Prototipo: lienzo Inicio de LuciRMe AI en chat.
// Chat guiado con botones. Las respuestas están escritas aquí, iguales para todos, y no gastan IA.
// Habla Lucki, que dice que es una IA. Cada rama termina en un botón que lleva a una página que ya existe.
// Los precios, la clase y los caminos llegan por parámetro desde sus fuentes (premium.ts, pagos-teams.ts,
// clase-abierta.ts y caminos). Aquí no se escribe ningún precio ni fecha a mano.
// Desde el 25 dic 2026 sigue el diseño aprobado de Lucki guía: opciones grandes, frases cortas y una tarjeta con su
// botón Empezar y la barra de pasos.
// Voz de la web: español neutro, tuteando, sin dos puntos, comillas, paréntesis ni guiones largos en los textos.

import type { Tarjeta } from "../lib/lucki.ts";
import type { Orden, Tema } from "../lib/lucki-orden.ts";

export type Opcion =
  | "resolver" | "como" | "cuanto" | "equipo" | "puntos"
  | Tema | "otras" | "otro" | "otra"
  | "nec_plata" | "nec_excel" | "nec_correo" | "nec_pres"
  | "sesiones" | "pablo" | "gratis"
  | "ejemplo" | "planes" | "arranque" | "charla"
  | "negocio" | "empresa" | "producto" | "buscando";

/** Las opciones que se ven grandes, con su ícono, y la página que abren sin JavaScript. */
export const GRANDES = {
  plata: { icono: "M3 7h18v12H3zM16 13h2M3 7l12-3v3", href: "/camino/ingresos-y-egresos" },
  excel: { icono: "M4 4h16v16H4zM4 10h16M10 4v16", href: "/camino/excel-con-ia" },
  correo: { icono: "M3 6h18v12H3zM3 7l9 7 9-7", href: "/camino/correo-y-agenda" },
  comparar: { icono: "M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4", href: "/comparador-proveedores" },
  pres: { icono: "M3 4h18v12H3zM8 20l4-4 4 4", href: "/camino/presentaciones" },
  claude: { icono: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z", href: "/ruta-claude" },
  carrera: { icono: "M4 8h16v12H4zM9 8V4h6v4", href: "/camino/carrera-profesional" },
  info: { icono: "M4 6h16M4 12h16M4 18h10", href: "/camino/informacion-y-sintesis" },
} satisfies Record<Tema, { icono: string; href: string }>;

export interface PlanChat { nombre: string; precio: string; linea: string; destacado?: boolean }

export type Mensaje =
  | { texto: string }
  | { tarjeta: "guia"; datos: Tarjeta; camino: string }
  | { tarjeta: "premium" }
  | { tarjeta: "sesion" }
  | { tarjeta: "planes" }
  | { tarjeta: "enlace"; boton: string; href: string; clave: string };

export interface Nodo { mensajes: Mensaje[]; opciones: Opcion[]; publico: "personas" | "empresas" }

export interface DatosChat {
  /** El orden por toques y cuál es lo más visto. */
  orden: Orden;
  /** La tarjeta de cada opción grande, con los datos del catálogo de Lucki. */
  tarjetas: Record<keyof typeof GRANDES, Tarjeta>;
  /** Lo que hace falta para empezar cada camino. */
  necesitas: Record<"plata" | "excel" | "correo" | "pres", string>;
  /** Segmentos de la pregunta 1 de /empezar, con la clave que /empezar entiende en ?s=. */
  segmentos: Record<"negocio" | "empresa" | "producto" | "buscando", string>;
  /** Hay una clase gratis con inscripción abierta en clase-abierta.ts. */
  hayClase: boolean;
}

export const SALUDO_PERSONAS = [
  "Hola, soy Lucki, el asistente con IA de LuciRMe AI.",
  "Dime qué quieres resolver y te digo por dónde empezar.",
];

const cuatro = (orden: Orden): Opcion[] => orden.orden.slice(0, 4);
/** Las cuatro más tocadas, el botón para ver las demás y los botones de siempre. Con algún proyecto abierto, Descubre. */
export const opcionesInicio = (orden: Orden, conDescubre: boolean): Opcion[] => [
  ...cuatro(orden), "otras", "resolver", "cuanto", "equipo", "como", ...(conDescubre ? (["puntos"] as Opcion[]) : []),
];

/** Los cinco problemas con los que se elige camino. Los usa también /recursos. */
export const ETIQUETAS_CAMINO = {
  pres: "Preparar presentaciones",
  info: "Resumir y ordenar información",
  claude: "Aprender a usar Claude",
  evid: "Decidir con lo que dicen tus clientes",
  carrera: "Buscar trabajo",
};

export const etiquetas = (d: DatosChat): Record<Opcion, string> => ({
  resolver: "No sé por dónde empezar",
  como: "¿Cómo funciona?",
  cuanto: "¿Cuánto cuesta?",
  equipo: "Es para mi equipo",
  puntos: "Prueba, invita y redime",
  plata: "Saber en qué se me va la plata",
  excel: "Ordenar un Excel",
  correo: "Poner al día mi correo",
  comparar: "Comparar cotizaciones",
  pres: ETIQUETAS_CAMINO.pres,
  claude: ETIQUETAS_CAMINO.claude,
  carrera: ETIQUETAS_CAMINO.carrera,
  info: ETIQUETAS_CAMINO.info,
  otras: "Ver otras opciones",
  otro: "Muéstrame otro",
  nec_plata: "¿Qué necesito?",
  nec_excel: "¿Qué necesito?",
  nec_correo: "¿Qué necesito?",
  nec_pres: "¿Qué necesito?",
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

const QUE_TE_QUITA: Tema[] = ["correo", "excel", "pres", "plata"];
const PREGUNTAS = (s: string): Mensaje[] => [
  { texto: "Con cuatro preguntas más te muestro por dónde empezar." },
  { tarjeta: "enlace", boton: "Seguir con las preguntas", href: `/empezar?s=${s}`, clave: "seguir-preguntas" },
];

export const nodos = (d: DatosChat): Record<Opcion, Nodo> => {
  const esEsto = (k: Tema, frase: string) => (d.orden.masVisto === k ? `${frase} Es lo más visto.` : frase);
  const camino = (k: Exclude<Tema, "comparar">, slug: string): Nodo => ({
    mensajes: [{ texto: esEsto(k, "Este es el tuyo.") }, { tarjeta: "guia", datos: d.tarjetas[k], camino: slug }],
    opciones: k in d.necesitas ? [`nec_${k}` as Opcion, "otro"] : ["otro", "cuanto"],
    publico: "personas",
  });
  const necesita = (k: keyof DatosChat["necesitas"]): Nodo => ({
    mensajes: [{ texto: d.necesitas[k] }],
    opciones: ["otro", "cuanto"],
    publico: "personas",
  });
  const enQue = "¿En qué se te va más tiempo en la semana?";
  const queTeQuita: Opcion[] = [...d.orden.orden.filter((t) => QUE_TE_QUITA.includes(t)), "otra"];
  return {
    resolver: { mensajes: [{ texto: enQue }], opciones: queTeQuita, publico: "personas" },
    gratis: { mensajes: [{ texto: enQue }], opciones: queTeQuita, publico: "personas" },
    plata: camino("plata", "ingresos-y-egresos"),
    excel: camino("excel", "excel-con-ia"),
    correo: camino("correo", "correo-y-agenda"),
    pres: camino("pres", "presentaciones"),
    claude: camino("claude", "claude"),
    carrera: camino("carrera", "carrera-profesional"),
    info: camino("info", "informacion-y-sintesis"),
    comparar: {
      mensajes: [{ texto: esEsto("comparar", "Para eso hay una herramienta.") }, { tarjeta: "guia", datos: d.tarjetas.comparar, camino: "comparador" }],
      opciones: ["otro", "cuanto"],
      publico: "personas",
    },
    nec_plata: necesita("plata"),
    nec_excel: necesita("excel"),
    nec_correo: necesita("correo"),
    nec_pres: necesita("pres"),
    otras: {
      mensajes: [{ texto: "Estas son otras que puedes resolver." }],
      opciones: [...d.orden.orden.slice(4), "otro"],
      publico: "personas",
    },
    otro: {
      mensajes: [{ texto: "Estas son las que puedes resolver." }],
      opciones: [...cuatro(d.orden), "otras"],
      publico: "personas",
    },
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
        { texto: "Eliges qué resolver y te muestro el camino. Cada paso trae un prompt y tu avance queda guardado." },
        { texto: "Si te trabas, lo llevas a una sesión en vivo con Pablo." },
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
