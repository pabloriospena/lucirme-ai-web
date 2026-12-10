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
}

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
