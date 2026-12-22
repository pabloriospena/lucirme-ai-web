// Textos y datos de la landing de LuciRMe Teams en /empresas (14 dic 2026).
// Fuente: documento B2B de Pablo (Estructura de Producto SaaS, Google Docs) y Reglas LuciRMe sección 3 en Notion.
// Reglas de voz de la web: tú, solo puntos, comas, ¡! y ¿?, sin comillas, dos puntos, paréntesis ni guiones largos.
// Lo que es ejemplo se marca en la página como Ejemplo. Ninguna cifra de aquí es de un cliente real.

export type Area = "ventas" | "marketing" | "operaciones" | "finanzas" | "servicio" | "talento";

export const AREAS: { clave: Area; nombre: string }[] = [
  { clave: "ventas", nombre: "Ventas" },
  { clave: "marketing", nombre: "Marketing" },
  { clave: "operaciones", nombre: "Operaciones" },
  { clave: "finanzas", nombre: "Finanzas" },
  { clave: "servicio", nombre: "Servicio al cliente" },
  { clave: "talento", nombre: "Talento humano" },
];

// Vista previa del hero. Ejemplo ilustrativo, no es un cliente.
export const VISTA_PREVIA = [
  {
    clave: "ventas",
    nombre: "Ventas",
    plan: [
      { t: "Plantilla de cotización con el asistente de IA", e: "Hecho" },
      { t: "Seguimiento de clientes por WhatsApp Business", e: "En curso" },
      { t: "Informe semanal de oportunidades", e: "Por hacer" },
    ],
    evidencia: "Cotización armada con la plantilla y revisada por el líder.",
    mejora: 4,
    horas: 6,
  },
  {
    clave: "operaciones",
    nombre: "Operaciones",
    plan: [
      { t: "Actas de reunión con tareas y responsables", e: "Hecho" },
      { t: "Control de pedidos en una sola hoja", e: "Hecho" },
      { t: "Aviso automático de pedidos atrasados", e: "En curso" },
    ],
    evidencia: "Acta de la reunión del lunes con 7 tareas asignadas.",
    mejora: 5,
    horas: 9,
  },
  {
    clave: "marketing",
    nombre: "Marketing",
    plan: [
      { t: "Calendario de publicaciones del mes", e: "Hecho" },
      { t: "Textos de campaña con la voz de la marca", e: "En curso" },
      { t: "Lectura mensual de resultados", e: "Por hacer" },
    ],
    evidencia: "Calendario de enero con 12 piezas aprobadas.",
    mejora: 3,
    horas: 4,
  },
];

export const RECORRIDO = [
  { t: "Aprender", d: "Cada tarea trae su guía o su cápsula con un caso de negocio real." },
  { t: "Conectar", d: "El equipo elige qué herramientas usa cada área y sigue la guía para ponerlas a andar." },
  { t: "Aplicar", d: "Cada persona usa la IA en su trabajo de la semana y sube la evidencia." },
  { t: "Medir", d: "Cada evidencia dice cuánto tiempo ahorró y qué tanto mejoró, de 1 a 5." },
];

// enCamino marca lo que el documento B2B pone en la fase 2 del roadmap. Se muestra como Próximamente.
export const PILARES = [
  {
    n: "01",
    titulo: "Experiencia del empleado y del equipo",
    d: "Cada persona ve qué le toca, qué herramienta usar y cómo aprenderla.",
    items: [
      { t: "Evidencias de uso con capturas, documentos, enlaces o prompts reales" },
      { t: "Reporte de mejora con tiempo ahorrado y calificación de 1 a 5" },
      { t: "Comentarios entre compañeros, líderes y tu mentor de LuciRMe AI" },
      { t: "Club de recompensas con puntos e insignias por evidencias", enCamino: true },
    ],
  },
  {
    n: "02",
    titulo: "Performance y gestión",
    d: "El gerente ve qué área avanza, quién está quieto y cuántas horas se recuperaron.",
    items: [
      { t: "Constructor del plan de adopción por empresa y por área" },
      { t: "Catálogo guiado de conectores con su estado en tu plan" },
      { t: "Tareas con responsable, fecha y prioridad" },
      { t: "Alertas de baja adopción antes de que alguien abandone", enCamino: true },
      { t: "Tablero de horas ahorradas y adopción por equipo", enCamino: true },
    ],
  },
  {
    n: "03",
    titulo: "Equipo y alianza",
    d: "No quedan solos con la herramienta. El acompañamiento crece según el plan.",
    items: [
      { t: "Cápsulas y guías enlazadas a cada tarea y a cada conector" },
      { t: "Revisión de evidencias o sesiones en vivo, según el plan" },
      { t: "Onboarding por etapas de E0 a E5" },
    ],
  },
  {
    n: "04",
    titulo: "Seguridad y tecnología",
    d: "Los datos de tu empresa quedan en su propio espacio.",
    items: [
      { t: "Cada empresa aislada de las demás, con sus archivos y evidencias" },
      { t: "Permisos por rol, administrador, líder de área y colaborador" },
      { t: "Registro de cambios en planes, conectores y permisos" },
    ],
  },
];

export type Dificultad = "Baja" | "Media" | "Alta";
export type Estado = "Por evaluar" | "En configuración" | "Activo";
export const ESTADOS: Estado[] = ["Por evaluar", "En configuración", "Activo"];

export const CONECTORES: {
  clave: string;
  nombre: string;
  para: string;
  dificultad: Dificultad;
  areas: Area[];
  estado: Estado;
  guia: string[];
}[] = [
  {
    clave: "google-workspace", nombre: "Google Workspace", dificultad: "Baja", estado: "Activo",
    areas: ["ventas", "marketing", "operaciones", "finanzas", "talento"],
    para: "Que la IA trabaje sobre los documentos, hojas y correos que el equipo ya usa.",
    guia: ["Confirma qué cuentas tienen Gemini o qué asistente usa cada área.", "Cada área deja en una carpeta compartida sus plantillas de trabajo.", "Prueba con una tarea real de la semana y sube la evidencia."],
  },
  {
    clave: "microsoft-365", nombre: "Microsoft 365", dificultad: "Media", estado: "Por evaluar",
    areas: ["operaciones", "finanzas", "talento", "ventas"],
    para: "Usar la IA sobre Word, Excel, Outlook y Teams sin cambiar de herramienta.",
    guia: ["Revisa con el administrador qué permite la cuenta de la empresa.", "Elige un archivo maestro por área en OneDrive o SharePoint.", "Arma el primer resumen o informe con el asistente y compáralo con el de antes."],
  },
  {
    clave: "whatsapp-business", nombre: "WhatsApp Business", dificultad: "Media", estado: "En configuración",
    areas: ["ventas", "servicio"],
    para: "Responder más rápido y no perder el seguimiento de cada cliente.",
    guia: ["Ordena las preguntas que más llegan en respuestas rápidas.", "Usa la IA para redactar respuestas con el tono de tu marca.", "Marca etiquetas por estado para saber a quién falta responder."],
  },
  {
    clave: "slack", nombre: "Slack", dificultad: "Baja", estado: "Por evaluar",
    areas: ["operaciones", "servicio", "talento"],
    para: "Resumir hilos largos y dejar claro quién hace qué.",
    guia: ["Elige los canales donde más se pierde información.", "Pide al asistente el resumen del día con tareas y responsables.", "Comparte el resumen en el canal y mide cuánto tiempo ahorró."],
  },
  {
    clave: "crm", nombre: "CRM", dificultad: "Media", estado: "Por evaluar",
    areas: ["ventas", "servicio", "marketing"],
    para: "Tener cada oportunidad con su siguiente paso y no depender de la memoria.",
    guia: ["Define las etapas reales de tu venta.", "Usa la IA para resumir cada llamada o reunión en la ficha del cliente.", "Revisa cada semana qué oportunidades llevan días sin moverse."],
  },
  {
    clave: "erp-facturacion", nombre: "ERP y facturación", dificultad: "Alta", estado: "Por evaluar",
    areas: ["finanzas", "operaciones"],
    para: "Sacar reportes de cartera, ventas e inventario sin armarlos a mano.",
    guia: ["Identifica qué reportes exporta hoy tu sistema.", "Lleva la exportación a una hoja y pide a la IA el análisis.", "Deja la plantilla lista para repetirla cada mes."],
  },
  {
    clave: "notion-trello", nombre: "Notion y Trello", dificultad: "Baja", estado: "Activo",
    areas: ["operaciones", "marketing", "talento"],
    para: "Tener tareas, procesos y documentos del equipo en un solo tablero.",
    guia: ["Crea un tablero por área con sus tareas del plan.", "Escribe cada proceso clave como una página con sus pasos.", "Usa la IA para convertir notas de reunión en tareas del tablero."],
  },
  {
    clave: "make", nombre: "Make", dificultad: "Media", estado: "Por evaluar",
    areas: ["ventas", "marketing", "operaciones"],
    para: "Conectar herramientas para que la información pase sola de una a otra.",
    guia: ["Escoge una tarea que hoy se copia y pega a mano.", "Arma el escenario con un disparador y una acción.", "Prueba con datos reales una semana antes de dejarlo fijo."],
  },
  {
    clave: "zapier", nombre: "Zapier", dificultad: "Media", estado: "Por evaluar",
    areas: ["ventas", "marketing", "finanzas"],
    para: "Automatizar avisos y registros entre las aplicaciones que ya pagas.",
    guia: ["Lista las aplicaciones que usa el área.", "Crea un zap con un paso y revísalo por unos días.", "Suma pasos solo cuando el primero funcione sin fallar."],
  },
  {
    clave: "n8n", nombre: "n8n", dificultad: "Alta", estado: "Por evaluar",
    areas: ["operaciones", "finanzas"],
    para: "Flujos más complejos con control total sobre dónde viven los datos.",
    guia: ["Decide si lo instalan ustedes o lo usan en la nube.", "Empieza con un flujo que hoy hace una sola persona.", "Documenta el flujo para que no dependa de quien lo armó."],
  },
  {
    clave: "asistentes-ia", nombre: "Asistentes de IA", dificultad: "Baja", estado: "Activo",
    areas: ["ventas", "marketing", "operaciones", "finanzas", "servicio", "talento"],
    para: "ChatGPT, Claude o Gemini con el contexto de tu empresa, usando las cuentas que ya tienen.",
    guia: ["Reúne en un documento el contexto de la empresa y del área.", "Crea un proyecto o un Gem compartido con ese contexto.", "Cada persona lo usa en una tarea real y sube la evidencia."],
  },
];

// Banco de fases del constructor. Son ejemplos de referencia, como dice el documento B2B.
export const FASES_INICIALES = ["Exploración", "Piloto", "Adopción", "Optimización"];
export const BANCO_FASES = [
  "Diagnóstico de herramientas",
  "Contexto de la empresa",
  "Primeras evidencias",
  "Caso de la semana",
  "Automatización de una tarea",
  "Lectura de resultados",
];

export const ONBOARDING = [
  { e: "E0", t: "Preparación", d: "Bienvenida, activación de la cuenta, líderes definidos y objetivos iniciales." },
  { e: "E1", t: "Configuración inicial", d: "Áreas y equipos creados, colaboradores invitados, permisos y revisión de las herramientas que ya usan." },
  { e: "E2", t: "Plan y conectores", d: "Primer plan de adopción armado y conectores prioritarios elegidos por área." },
  { e: "E3", t: "Capacitación base", d: "Cada equipo recibe sus rutas de aprendizaje según su perfil." },
  { e: "E4", t: "Primeras evidencias", d: "Arranca el trabajo con metas de primeras evidencias y medición de mejora." },
  { e: "E5", t: "Cierre de arranque y NPS", d: "Revisión de los primeros resultados, ajustes al plan y encuesta de satisfacción." },
];

// Los tres planes, como en el documento B2B y en Reglas sección 3 (aprobados el 11 dic 2026).
// Desde el 15 dic 2026 Autónomo y Asíncrono muestran precio y se pagan en la web. En vivo sigue por conversación. Precios en pagos-teams.ts.
export const PLANES = [
  {
    clave: "autonomo",
    nombre: "Autónomo",
    para: "Para pymes con un líder técnico interno que solo necesitan la herramienta.",
    incluye: [
      "Plataforma completa, plan de adopción, conectores, evidencias, mejora y comentarios",
      "Plan armado por tu equipo con plantillas",
      "Guías de la web para cada tarea",
    ],
    noIncluye: ["Comentarios de un consultor", "Sesiones en vivo"],
    recomendado: false,
  },
  {
    clave: "asincrono",
    nombre: "Asíncrono",
    para: "Para pymes que avanzan a su ritmo y quieren criterio experto sin reuniones.",
    incluye: [
      "Todo lo del Autónomo",
      "Revisión de tu plan con ajustes sugeridos",
      "Cuatro revisiones en video al mes sobre evidencias del equipo",
      "Una lectura escrita del avance cada mes",
    ],
    noIncluye: ["Sesiones en vivo"],
    recomendado: true,
  },
  {
    clave: "en-vivo",
    nombre: "Acompañamiento en vivo",
    para: "Para pymes que buscan avanzar rápido con acompañamiento cercano.",
    incluye: [
      "Plataforma completa para tu equipo",
      "Onboarding guiado en vivo de E0 a E5",
      "Sesiones periódicas en vivo y capacitación a los equipos",
      "Retroalimentación continua en sesiones y en la plataforma",
    ],
    noIncluye: [],
    recomendado: false,
  },
];

export const FORMACION = [
  {
    clave: "charlas",
    nombre: "Charlas y conferencias empresariales",
    d: "Sesiones prácticas para directivos, líderes de área o toda la empresa, con oportunidades y casos de uso de IA aplicada a su sector.",
  },
  {
    clave: "in-company",
    nombre: "Cursos a la medida in company",
    d: "Programas cerrados por módulos o por paquetes de horas, armados sobre los procesos, las herramientas y los retos reales de tu empresa.",
  },
];

// Nombres y frases autorizados por Pablo el 8 dic 2026 (ver CitasClientes). Son los mismos de la página anterior.
export const CASOS = [
  { nombre: "Almamotor", detalle: "Automotriz. Equipo administrativo.", servicio: "Taller de Inmersión y Ciclo de Autonomía", texto: "Nos encantó la metodología y la manera de enseñar. Nos diste claridad práctica para aplicar lo aprendido de inmediato en el equipo." },
  { nombre: "InterobrasER", detalle: "Construcción e infraestructura. Operaciones.", servicio: "Taller de Inmersión y Ciclo de Autonomía", texto: "Un taller productivo y muy necesario. El equipo entendió la situación operativa y vio los beneficios reales de aplicar estos cambios." },
  { nombre: "Fundación Universitaria La Chinca", detalle: "Educación. Equipo directivo y administrativo.", servicio: "Taller de Inmersión", texto: "Excelente taller práctico con el equipo. Nos dio claridad inmediata para ordenar procesos internos y aplicar cambios que se sostienen." },
];

export const FAQ = [
  {
    p: "¿Los planes incluyen licencias de ChatGPT, Claude o Gemini?",
    r: "No. LuciRMe Teams trabaja sobre las cuentas y licencias que tu empresa ya tiene. Si todavía no tienen ninguna, te ayudamos a elegir la que conviene.",
  },
  {
    p: "¿Necesitamos un programador o integraciones técnicas?",
    r: "No para empezar. El catálogo de conectores es guiado, cada herramienta trae su paso a paso y su estado dentro del plan.",
  },
  {
    p: "¿Qué pasa si somos más de 10 personas?",
    r: "Los tres planes incluyen 10 personas. Si son más, cada persona extra suma un valor al mes que baja mientras más sean, con el mismo acompañamiento que elegiste.",
  },
  {
    p: "¿Cómo se paga?",
    r: "En pesos colombianos con Wompi o en dólares con Polar. El precio de Autónomo y de Asíncrono está arriba, en Planes, y sube si son más de 10 personas. El acompañamiento en vivo se cuadra en una conversación.",
  },
  {
    p: "¿Hay anuncios dentro de la plataforma?",
    r: "No. LuciRMe Teams no tiene anuncios ni patrocinios. Tu equipo solo ve su trabajo.",
  },
  {
    p: "¿Ya está todo construido?",
    r: "La base para equipos ya funciona, con empresas separadas, roles y proyectos guiados. El club de recompensas, las alertas de baja adopción y el tablero de horas están en camino y los marcamos como Próximamente.",
  },
];

// Respuestas fijas de Lucki para empresas. Sin modelo de IA, para que siempre diga lo mismo.
export const LUCKI_B2B = [
  { p: "¿Por dónde empiezo?", r: "Toca Empezar. En cuatro pasos creas la cuenta de tu empresa, eliges áreas y fases, marcas tus conectores y escoges el plan." },
  { p: "¿Qué plan me conviene?", r: "Si tienes a alguien que lidera la IA por dentro, el Autónomo. Si quieren criterio experto sin reuniones, el Asíncrono, que es el que más recomendamos. Si quieren avanzar rápido con sesiones, el Acompañamiento en vivo." },
  { p: "¿Sirve si usamos Gemini o Copilot?", r: "Sí. La plataforma no depende de una sola IA. Trabajamos con las cuentas que tu empresa ya usa." },
  { p: "¿Y si no sé qué proceso mejorar?", r: "Haz primero el diagnóstico de procesos. Son siete preguntas y te dice dónde se va el tiempo de tu equipo." },
];

// Plantillas del paso 2 del flujo Empezar. Áreas y fases sugeridas por tipo de pyme.
export const PLANTILLAS = [
  { clave: "comercial", nombre: "Pyme comercial y de servicios", areas: ["ventas", "servicio", "operaciones", "finanzas"] as Area[] },
  { clave: "ecommerce", nombre: "E-commerce y retail", areas: ["ventas", "marketing", "operaciones", "servicio"] as Area[] },
  { clave: "agencia", nombre: "Agencia y consultoría", areas: ["ventas", "marketing", "operaciones", "talento"] as Area[] },
];
