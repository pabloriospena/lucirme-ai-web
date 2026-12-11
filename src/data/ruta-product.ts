import type { Seccion } from "./paso-guiado.ts";

export interface Recurso {
  id: string;
  titulo: string;
  descripcion: string;
  tipo: "gratis" | "gratis-con-correo" | "pago-proximamente" | "pago";
  url: string;
}

export interface PasoRuta {
  numero: string;
  titulo: string;
  subtituloCategoria: string;
  descripcion: string;
  estado: "disponible" | "en-construccion" | "proximamente";
  /** Permite entrar a la página del paso aunque su estado sea "proximamente". */
  entrable?: boolean;
  mailerliteGroup?: string;
  recursos?: Recurso[];
  loQueHacesHoy?: string[];
  loQueTienesAlTerminar?: string[];
  /** Paso a paso del camino descongelado (Notion, Camino completo. Product Management, 6 pasos, 9 dic 2026). */
  pasoAPaso?: PasoAPasoProduct;
}

export interface PasoAPasoProduct {
  lograr?: string;
  secciones: Seccion[];
  ejemplo?: string;
  comprobacion?: string;
}

// Ejemplo que avanza en el camino (Notion, 9 dic 2026). Inventado y marcado.
export const EJEMPLO_PRODUCT =
  "Sofía es PM de una app de pagos para tiendas. Su equipo tiene un backlog de 140 tarjetas y una función de cobro por QR que nadie sabe si se usa. Es un caso inventado.";

// Paso a paso de los cinco pasos publicados. Pablo pidió publicarlo el 11 dic 2026. Prompts sin probar.
// Fuera por ahora: el Paso 6 laboratorio, la Revisión asíncrona y la plantilla de conexión a 17 USD, que todavía no existen.
export const PASO_A_PASO_PRODUCT: PasoAPasoProduct[] = [
  {
    lograr: "Claude o ChatGPT leyendo tu contexto de producto en un proyecto, sin pegar todo cada vez.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Crea un proyecto en Claude o ChatGPT con el nombre de tu producto.",
          "En las instrucciones del proyecto pega el bloque de contexto de producto.",
          "Sube tres documentos. La visión o el one pager, el roadmap actual y las métricas principales.",
          "Si usas Claude, conecta Notion o Google Drive en Customize, pestaña Connectors, solo para leer.",
          "Prueba con la pregunta de control.",
        ],
      },
      {
        titulo: "Bloque de contexto de producto",
        prompt: {
          id: "pm1-contexto",
          texto:
            "Contexto de producto\nProducto. NOMBRE, qué problema resuelve y para quién.\nEtapa. Descubrimiento, crecimiento o madurez.\nMétrica principal. Cuál y su valor de hoy.\nEquipo. Cuántas personas y qué roles.\nCómo quiero las respuestas. Cortas, con supuestos marcados y sin inventar datos.",
        },
      },
      {
        titulo: "Pregunta de control",
        prompt: {
          id: "pm1-control",
          texto:
            "Con lo que tienes en este proyecto, dime en cinco líneas qué producto es, para quién, qué métrica importa y qué dato te falta para ayudarme mejor.",
        },
      },
    ],
    comprobacion: "Si la respuesta tiene un dato que no subiste, pregúntale de dónde lo sacó y corrígelo en las instrucciones.",
  },
  {
    lograr: "Hallazgos con cita de tus conversaciones con usuarios y una oportunidad escrita.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Reúne tres conversaciones recientes con usuarios, transcritas.",
          "Pasa cada una por el prompt de hallazgos con cita del ejemplo resuelto de este paso.",
          "Con los hallazgos que se repiten, escribe la oportunidad.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "pm2-oportunidad",
          texto:
            "Con estos hallazgos y sus citas, escribe una oportunidad en una frase con la forma Usuarios de TIPO necesitan NECESIDAD porque MOTIVO. Después dime qué evidencia la respalda y qué suposición falta comprobar.",
        },
      },
      {
        titulo: "Para ir más a fondo",
        parrafos: ["El camino Evidencia y su Kit."],
      },
    ],
    ejemplo:
      "Dos tenderos dicen con otras palabras que el QR falla cuando hay mala señal. Oportunidad, tiendas de barrio necesitan cobrar sin internet estable porque pierden ventas en hora pico.",
    comprobacion: "La oportunidad no menciona una solución.",
  },
  {
    lograr: "Un backlog con criterio escrito, una apuesta con límite de tiempo y sus primeras historias.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Exporta tu backlog en texto, una tarjeta por línea.",
          "Pégalo en Backlog Detox y clasifica qué hacer ya, qué validar primero y qué archivar.",
          "Toma lo de hacer ya que más conecta con tu oportunidad.",
          "Ábrelo en el Constructor de pitches ShapeUp y define problema, límite de tiempo, solución gruesa y lo que queda fuera.",
          "Convierte el pitch en historias con el prompt.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "pm3-historias",
          texto:
            "Convierte este pitch en historias de usuario listas para el equipo. Para cada una da título, Como TIPO quiero ACCIÓN para BENEFICIO, criterios de aceptación verificables y qué queda fuera. Máximo 8 historias. Marca las que dependen de una suposición sin validar.\n\nPITCH",
        },
      },
    ],
    comprobacion: "Cada criterio de aceptación se puede probar con un sí o un no.",
  },
  {
    lograr: "Un plan de lanzamiento de una página y los mensajes para usuarios, soporte y equipo comercial.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Pega tu pitch y tus historias.",
          "Genera el plan con el prompt.",
          "Define tú la acción clave que usarás en el Paso 5.",
          "Comparte el plan con soporte antes del lanzamiento.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "pm4-lanzamiento",
          texto:
            "Con este pitch, arma un plan de lanzamiento de una página. Quién lo recibe primero, qué cambia para el usuario, qué puede salir mal y cómo lo detectamos, el mensaje para usuarios en tres frases, lo que soporte debe saber y lo que dice el equipo comercial. Nada de cifras que no estén en el pitch.",
        },
      },
    ],
    comprobacion: "Soporte puede responder las tres preguntas más probables de un usuario con lo que dice el plan.",
  },
  {
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Escribe la acción clave. La única cosa que haría alguien a quien la función le sirvió.",
          "Define su evento y su ventana. Por ejemplo cobro_qr_completado en 14 días.",
          "Lee los cuatro números de la guía en tu herramienta de analítica.",
          "Decide mantener, cambiar o retirar con el prompt.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "pm5-adopcion",
          texto:
            "Estos son mis números de adopción de FUNCIÓN en VENTANA. Usuarios que la vieron, que la probaron, que hicieron la acción clave y que la repitieron. Dime en qué paso se pierde más gente, dos hipótesis de por qué y qué dato necesito para elegir entre ellas. Si la muestra es pequeña, dilo.",
        },
      },
    ],
  },
];

export const MAILERLITE_GROUPS = {
  RECURSOS_GRATIS: "201424892057355422",
  AVISO_PASO_1: "204243655956891051",
  AVISO_PASO_2: "201424892603663640",
  AVISO_PASO_3: "201424893076571466",
  AVISO_PASO_4: "201424893655385439",
};

export const RUTA_PRODUCTO_DATA: PasoRuta[] = [
  {
    numero: "00",
    titulo: "Paso 1 · Conexiones",
    subtituloCategoria: "Conexiones entre herramientas",
    descripcion: "Conecta las herramientas que ya usas antes de empezar el ciclo de producto.",
    estado: "disponible",
    recursos: [
      {
        id: "rec-p0-intro",
        titulo: "Introducción al mapa de conexiones",
        descripcion: "El mapa integral de integración entre tus herramientas de producto.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-0/intro"
      },
      {
        id: "rec-p0-notion",
        titulo: "Notion + Jira",
        descripcion: "Sincroniza notas de entrevista y crea historias en Jira con Claude.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-0/notion-jira"
      },
      {
        id: "rec-p0-posthog",
        titulo: "PostHog + Claude",
        descripcion: "Convierte datos analíticos y eventos de usuarios en hipótesis de discovery.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-0/posthog-claude"
      },
      {
        id: "rec-p0-plantilla",
        titulo: "Plantilla de conexión completa",
        descripcion: "El flujo completo listo para montar en tu cuenta.",
        tipo: "pago",
        url: "/ruta-product/paso-0/plantilla-conexion"
      }
    ]
  },
  {
    numero: "01",
    titulo: "Paso 2 · Discovery",
    subtituloCategoria: "Validación del problema",
    descripcion: "Decide qué problema vale la pena resolver antes de construir.",
    estado: "proximamente",
    entrable: true,
    mailerliteGroup: MAILERLITE_GROUPS.AVISO_PASO_1,
    loQueHacesHoy: [
      "Recibes solicitudes de múltiples stakeholders sin un criterio claro de priorización.",
      "Inicias desarrollos basándote en opiniones o intuiciones sin métricas de validación.",
      "Inviertes semanas diseñando soluciones para problemas que los usuarios no consideran críticos."
    ],
    loQueTienesAlTerminar: [
      "Un criterio estructurado para filtrar y descartar ideas de baja viabilidad.",
      "Evidencias claras sobre el dolor principal del usuario antes de escribir código.",
      "Un entregable validado para presentar ante stakeholders y alinear expectativas."
    ],
    recursos: [
      {
        id: "rec-ideador",
        titulo: "Ideador de Productos",
        descripcion: "Estructura, valida y prototipa tu proyecto o hipótesis con prompts guiados.",
        tipo: "gratis",
        url: "/recursos/ideador-producto"
      },
      {
        id: "rec-3",
        titulo: "Guía de Prompting para PMs",
        descripcion: "Los prompts para research y síntesis.",
        tipo: "gratis",
        url: "/recursos/checklistpm-vol1"
      },
      {
        id: "rec-p1-ejemplo",
        titulo: "De entrevista a decisión: un ejemplo resuelto",
        descripcion: "Tres entrevistas analizadas con la regla de la cita, y el prompt para hacerlo con la tuya.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-1/ejemplo-discovery"
      },
      {
        // El Kit de Discovery pasó a llamarse Kit de Evidencia y vive en el camino Evidencia (Pablo, 10 dic 2026).
        id: "rec-p1-kit",
        titulo: "Kit de Evidencia",
        descripcion: "Base de Notion, guion de entrevista y prompts para pasar de entrevistas a decisiones.",
        tipo: "pago",
        url: "/ruta-evidencia/kit"
      }
    ]
  },
  {
    numero: "02",
    titulo: "Paso 3 · Ejecución",
    subtituloCategoria: "PRD y specs",
    descripcion: "Prioriza el backlog y convierte pitches en historias ejecutables.",
    estado: "disponible",
    mailerliteGroup: MAILERLITE_GROUPS.AVISO_PASO_2,
    loQueHacesHoy: [
      "Tu backlog crece más rápido de lo que el equipo ejecuta y nadie sabe qué sacar.",
      "Las ideas llegan como pitches largos que cuesta convertir en historias que el equipo pueda tomar.",
      "Priorizas por quién insiste más y no por un criterio escrito.",
    ],
    loQueTienesAlTerminar: [
      "Un backlog ordenado con un criterio explícito que puedes defender.",
      "Apuestas de producto con alcance claro y un límite de tiempo.",
      "Historias listas para pasar a Jira, con lo necesario para empezar.",
    ],
    recursos: [
      {
        id: "rec-1",
        titulo: "Backlog Detox",
        descripcion: "Prioriza tu backlog con IA en minutos.",
        tipo: "gratis",
        url: "/recursos/backlog-detox"
      },
      {
        id: "rec-2",
        titulo: "Shape Up Builder",
        descripcion: "Define apuestas claras de producto sin ciclos infinitos de planificación.",
        tipo: "gratis",
        url: "/recursos/shapeup-builder"
      }
    ]
  },
  {
    numero: "03",
    titulo: "Paso 4 · Lanzamiento",
    subtituloCategoria: "Lanzamiento y rollout",
    descripcion: "Define criterios de salida y comunica el lanzamiento.",
    estado: "disponible",
    mailerliteGroup: MAILERLITE_GROUPS.AVISO_PASO_3,
    loQueHacesHoy: [
      "Lanzas cuando se cumple la fecha, sin una lista de condiciones que se pueda comprobar.",
      "Soporte y ventas se enteran del cambio el mismo día o después.",
      "Cuentas el lanzamiento igual para todos, sin pensar en quién lo lee.",
    ],
    loQueTienesAlTerminar: [
      "Criterios de salida con una forma de comprobarse y una persona responsable.",
      "Un plan de lanzamiento por etapas con señales para avanzar o volver atrás.",
      "Tres mensajes, para usuarios, equipo interno y stakeholders.",
    ],
    recursos: [
      {
        id: "rec-p3-guia",
        titulo: "Guía de lanzamiento",
        descripcion: "Criterios de salida, lanzamiento por etapas y tres prompts para prepararlo desde Notion.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-3/guia-lanzamiento"
      }
    ]
  },
  {
    numero: "04",
    titulo: "Paso 5 · Adopción",
    subtituloCategoria: "Analítica y retención",
    descripcion: "Mide si los usuarios usan lo que lanzaste y qué cambiar.",
    estado: "disponible",
    mailerliteGroup: MAILERLITE_GROUPS.AVISO_PASO_4,
    loQueHacesHoy: [
      "Miras visitas y clics y los tomas como señal de que el feature se usa.",
      "No hay una acción clave escrita, así que cada persona interpreta distinto los números.",
      "Cuando algo no se usa, se discute por opinión y no por evidencia.",
    ],
    loQueTienesAlTerminar: [
      "Una acción clave definida, con su evento y su ventana de tiempo.",
      "Cuatro números de adopción leídos desde PostHog con un filtro fijo.",
      "Una decisión de mantener, cambiar o retirar, con la evidencia que la respalda.",
    ],
    recursos: [
      {
        id: "rec-p4-guia",
        titulo: "Guía de adopción",
        descripcion: "La acción clave, los cuatro números y tres prompts para decidir qué cambiar.",
        tipo: "gratis-con-correo",
        url: "/ruta-product/paso-4/guia-adopcion"
      }
    ]
  }
];
