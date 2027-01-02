// Empujón a Premium al final de lo gratis de cada camino (growth, 24 dic 2026). Cada camino dice a qué lleva lo que sigue,
// un adelanto de lo que se aprende y una frase del banco, al azar. El adelanto sale de sus pasos y su laboratorio reales.
import { CAMINOS_NUEVOS } from "./caminos-nuevos.ts";

// Banco de 40 frases (growth, 24 dic 2026). El número de cada una es su posición y llega a la medición.
// Las que prometen algo que no todos los caminos tienen solo salen donde sí es cierto.
const AUTOMATIZA = ["automatizar", "agentes-en-el-celular", "claude", "claude-duet", "ingresos-y-egresos"];
const HACE = [...AUTOMATIZA, "agentes-desde-cero", "claude-code"];
const CONSTRUYE = ["automatizar", "primera-herramienta", "claude-code", "antigravity", "agentes-desde-cero", "skills", "web", "asistente-documentos", "claude", "portafolio-ia", "excel-con-ia", "ingresos-y-egresos"];
const DATOS_PROPIOS = ["claude", "tus-cifras", "consulta-a-propuesta", "primera-herramienta", "excel-con-ia", "correo-y-agenda", "reuniones", "asistente-documentos", "marketing", "gemini-trabajo", "ingresos-y-egresos"];
const SE_REPITE = ["claude", "chatgpt-bien-usado", "claude-duet", "gemini-trabajo", "correo-y-agenda", "skills", "reuniones", "claude-code", "agentes-en-el-celular"];
const DAN_PUNTOS = ["presentaciones", "informacion-y-sintesis", "imagenes-y-videos", "carrera-profesional"];
const PERSONALES = ["fotos-con-ia", "voz-musica-avatar", "que-no-te-enganen", "que-sabe-la-ia-de-ti", "estudiar-para-un-examen", "decisiones-diarias", "certificados-gratis", "ingreso-extra", "carrera-profesional", "como-funciona-la-ia", "ingresos-y-egresos"];
const SIN_TAREA = ["como-funciona-la-ia", "que-no-te-enganen", "que-sabe-la-ia-de-ti", "estudiar-para-un-examen"];

interface Frase {
  texto: string;
  solo?: string[];
  menos?: string[];
}

export const FRASES_NUDGE: Frase[] = [
  { texto: "Ya diste el primer paso. Lo bueno viene ahora." },
  { texto: "Completar este camino te lleva al siguiente nivel en IA." },
  { texto: "¿Ya estás ahorrando tiempo con la IA? Sigue y mídelo." },
  { texto: "Probarla es fácil. Volverla costumbre es lo que cambia tu semana." },
  { texto: "Ya sabes pedirle. Ahora haz que trabaje por ti." },
  { texto: "Lo aprendido se olvida. Lo que dejas montado se queda." },
  { texto: "¿Te quedas en la prueba o lo llevas a tu trabajo?", menos: PERSONALES },
  { texto: "Tu próximo resultado está a un paso." },
  { texto: "La parte que te quita horas viene enseguida.", menos: SIN_TAREA },
  { texto: "Hasta aquí entendiste. Ahora vas a construir.", solo: CONSTRUYE },
  { texto: "Imagina abrir el computador y ver esto ya adelantado.", solo: AUTOMATIZA },
  { texto: "Lo que sigue se hace con tus propios datos.", solo: DATOS_PROPIOS },
  { texto: "Esto fue el calentamiento." },
  { texto: "¿Qué harías con una tarde libre? Empieza por recuperarla." },
  { texto: "Alguien en tu equipo va a aprender esto primero. Puedes ser tú.", menos: PERSONALES },
  { texto: "Deja de repetir la misma instrucción todos los días.", solo: SE_REPITE },
  { texto: "Aquí la IA responde. Más adelante, hace.", solo: HACE },
  { texto: "Termina el camino y ten algo que mostrar." },
  { texto: "Un buen resultado fue suerte. Repetirlo es método." },
  { texto: "¿Y si mañana no tuvieras que empezar de cero?" },
  // Fuera: no hay dato que la respalde. Se deja en su puesto para no mover los números.
  { texto: "Te falta la parte que casi nadie cuenta en un video corto.", solo: [] },
  { texto: "Ya rompiste el hielo. No lo dejes enfriar." },
  { texto: "El siguiente paso es el que vas a querer enseñarle a otros." },
  { texto: "Tienes la idea. Ponle sistema." },
  { texto: "Cierra el camino mientras lo tienes fresco." },
  { texto: "De curioso a quien lo resuelve en la oficina.", menos: PERSONALES },
  { texto: "¿Confías en la respuesta? Aprende a comprobarla." },
  { texto: "Lo que hoy haces a mano puede llegar solo.", solo: AUTOMATIZA },
  { texto: "Vas bien. Sería una lástima parar aquí." },
  { texto: "Un paso más y esto deja de ser teoría." },
  { texto: "Guarda tu primer logro y ve por el segundo." },
  { texto: "¿Cuántas veces vas a hacer esta tarea este año?", menos: SIN_TAREA },
  { texto: "La IA no conoce tu trabajo todavía. Enséñale.", menos: PERSONALES },
  { texto: "Sigue, que aquí se pone interesante." },
  { texto: "Tu yo del lunes te lo va a agradecer." },
  { texto: "Ya tienes la base. Falta sacarle provecho." },
  { texto: "Hazlo una vez bien y úsalo muchas." },
  { texto: "¿Listo para que se note en tu trabajo?", menos: PERSONALES },
  { texto: "Aprender IA da Luquitas. Aplicarla da tiempo.", solo: DAN_PUNTOS },
  { texto: "No te quedes a mitad de camino." },
];

/** Las frases que pueden salir en un camino, con su número del banco. */
export const frasesDe = (camino: string) =>
  FRASES_NUDGE.map((f, i) => ({ ...f, numero: i + 1 })).filter((f) => (!f.solo || f.solo.includes(camino)) && !f.menos?.includes(camino));

interface Nudge {
  /** Completa la frase Lo que sigue te lleva a. */
  lleva: string;
  /** Nombre del laboratorio de Premium del camino. */
  lab?: string;
  /** Solo en los caminos anteriores. En los nuevos el adelanto sale de sus pasos de Premium. */
  aprendes?: string[];
}

const NUDGES: Record<string, Nudge> = {
  presentaciones: { lleva: "presentaciones que puedes defender cifra por cifra", lab: "Rescata unas notas desordenadas", aprendes: ["El método de 5 pasos del curso, para que cada presentación se pueda verificar."] },
  "informacion-y-sintesis": { lleva: "resolver fuentes que no coinciden sin inventar un acuerdo", lab: "Tres fuentes que no coinciden" },
  claude: { lleva: "que Claude lea tus documentos, te entregue algo que puedes compartir y lo repita cada semana", lab: "Un contexto que evita inventos", aprendes: ["Contexto con conectores.", "Artefactos.", "Tareas programadas."] },
  "product-management": { lleva: "convertir comentarios sueltos en una historia lista para tu equipo", lab: "De ocho comentarios a una historia", aprendes: ["El ebook Product Management sin bullshit."] },
  evidencia: { lleva: "una decisión con cada cita a la vista, lista para tu equipo", lab: "La cita o no existe", aprendes: ["Cruzar tus fuentes y ver dónde se contradicen.", "Decidir con tu criterio escrito antes de mirar.", "Llevarlo a tu equipo con la cita pegada."] },
  "carrera-profesional": { lleva: "responder una vacante sin exagerar y seguir un plan de ocho semanas", lab: "La vacante sin exagerar", aprendes: ["Tu plan de carrera de 8 semanas."] },
  "imagenes-y-videos": { lleva: "un guion de treinta segundos que vende sin prometer de más", lab: "Un guion de treinta segundos que no promete de más" },
  web: { lleva: "tu página con dirección propia, contactos que te llegan y visitas que puedes medir", lab: "La prueba de los cinco segundos", aprendes: ["Revisar tu página ya publicada.", "Tu propia dirección.", "Recibir contactos y medir visitas."] },
  automatizar: { lleva: "un bot que recuerda la conversación, avisa cuando falla y te pasa lo que necesita una persona", lab: "El bot que admite que no sabe" },
  "tus-cifras": { lleva: "un informe de una página donde cada cifra dice si está comprobada", lab: "El pago que aparece dos veces" },
  "ia-con-cuidado": { lleva: "reconocer órdenes escondidas antes de que la IA las siga", lab: "La orden escondida" },
  reuniones: { lleva: "que el acta salga como tú la escribes y nada de lo acordado se te pase", lab: "Del apunte suelto al correo" },
  "asistente-documentos": { lleva: "un asistente probado que tu equipo usa sin preguntarte todo a ti", lab: "Dos precios distintos" },
  marketing: { lleva: "un mes de publicaciones en tu forma de hablar y saber cuáles repetir", lab: "Una semana desde las preguntas" },
  "consulta-a-propuesta": { lleva: "propuestas con tus precios de verdad y ningún cliente olvidado", lab: "Solo tus precios" },
  "empresa-lista": { lleva: "un piloto medido y una decisión clara sobre si la IA se queda", lab: "Cuál proceso va primero" },
  "primera-herramienta": { lleva: "tu herramienta leyendo tus datos, en un enlace que puedes compartir", lab: "La calculadora de pintura" },
  "preparar-clases": { lleva: "llegar a clase con el ejercicio probado y una rúbrica clara", lab: "Resuélvelo antes que ellos" },
  "agentes-en-el-celular": { lleva: "un resumen cada mañana de un agente que no acumula permisos", lab: "El encargo que solo lee" },
  "gemini-trabajo": { lleva: "fórmulas que entiendes y pedidos que no vuelves a escribir", lab: "El correo con la cuenta clara" },
  "chatgpt-bien-usado": { lleva: "un ChatGPT que recuerda lo justo y arma tu entregable de cada semana", lab: "Con instrucciones y sin ellas" },
  "claude-duet": { lleva: "dejarle a Claude una tarea de tu semana y saber cómo revisarla", lab: "Solo, propone o nunca" },
  "que-ia-usar": { lleva: "saber qué usar para cada tarea y qué plan sí vale la pena pagar", lab: "La misma prueba en tres chats" },
  "fotos-con-ia": { lleva: "una foto de familia recuperada y lista para imprimir", lab: "Que cambie el fondo y nada más" },
  "videos-capcut": { lleva: "videos sin problemas de derechos y saber cuál versión funcionó", lab: "Veinte segundos en tres tomas" },
  "voz-musica-avatar": { lleva: "tu primera pista lista y usar voces y avatares sin meterte en líos", lab: "Permiso antes que audio" },
  "disenos-canva": { lleva: "diseños que rellenas en minutos y salen bien impresos o por mensaje", lab: "El menú que se lee en el celular" },
  "certificados-gratis": { lleva: "que tu certificado cuente de verdad en la hoja de vida y en la entrevista", lab: "Un curso, una prueba" },
  "ingreso-extra": { lleva: "tu primer encargo, con acuerdo escrito y cobro claro", lab: "Un servicio que sí puedes cumplir" },
  "portafolio-ia": { lleva: "un portafolio de tres casos en un enlace para tu hoja de vida", lab: "La página con lo que corregiste" },
  "ia-y-tu-cargo": { lleva: "un plan de tres meses y saber contarlo en tu trabajo", lab: "Tus tareas en tres columnas" },
  "excel-con-ia": { lleva: "un tablero con pocas cifras que se entiende sin explicarlo", lab: "La hoja sucia" },
  "correo-y-agenda": { lleva: "una agenda sin cruces y el día ordenado en quince minutos", lab: "Leer antes de responder" },
  "escribir-sin-sonar-a-ia": { lleva: "propuestas que suenan a ti y se leen hasta el final", lab: "Un cobro con tu voz" },
  "claude-code": { lleva: "tu primera herramienta hecha con Claude Code y saber volver atrás cuando falle", lab: "Unir dos listas" },
  antigravity: { lleva: "mejorar lo que construiste sin romperlo y mostrar tu idea en un video corto", lab: "Dos personas a la misma hora" },
  skills: { lleva: "una skill probada que otra persona puede usar", lab: "Tres visitas, un solo formato" },
  "agentes-desde-cero": { lleva: "un agente pequeño, probado con casos difíciles, que pide permiso cuando debe", lab: "No todo necesita un agente" },
  "como-funciona-la-ia": { lleva: "notar cuándo la IA se está inventando algo y leer un anuncio sin dejarte llevar", lab: "Tres experimentos" },
  "que-no-te-enganen": { lleva: "mirar un mensaje sospechoso con método", lab: "Cuatro mensajes" },
  "que-sabe-la-ia-de-ti": { lleva: "dejar conectado solo lo que usas y tener claro qué nunca pegas", lab: "Cuenta lo mismo sin decir quién eres" },
  "estudiar-para-un-examen": { lleva: "llegar al examen con lo que fallabas ya repasado", lab: "Que te pregunte" },
  "decisiones-diarias": { lleva: "decidir después de ver el argumento contrario, con la semana en una sola vista", lab: "Arreglar o comprar" },
  "que-la-ia-te-recomiende": { lleva: "reseñas reales y páginas que responden lo que tus clientes preguntan", lab: "Tres versiones de lo mismo" },
  "ingresos-y-egresos": { lleva: "una hoja que se llena sola y tus gastos en un tablero con filtros", lab: "La plata que solo cambia de cuenta" },
  "cotizaciones-en-minutos": { lleva: "una hoja que suma tus cotizaciones y te dice cuál toca seguir hoy", lab: "La cotización y el descuento que aparece y desaparece" },
  "seguimiento-whatsapp": { lleva: "saber cada mañana a quién escribir, sin dejar preguntas sin responder", lab: "A quién escribir hoy" },
  "informe-de-ventas": { lleva: "un informe de una página cada lunes, con los negocios que se están enfriando", lab: "La semana que parece mejor de lo que fue" },
  "textos-con-tu-voz": { lleva: "los textos de la semana en una sentada y revisados antes de publicar", lab: "El texto que promete de más" },
  "mensajes-de-campana": { lleva: "una bandeja ordenada por urgencia y un traspaso limpio a ventas", lab: "Cinco mensajes y uno que no espera" },
  "informe-de-campanas": { lleva: "un informe que gerencia entiende y una decisión sobre qué campaña repetir", lab: "La conversación barata que no vende" },
  "informe-de-operacion": { lleva: "ver en diez segundos qué área está en riesgo y qué quedó pendiente", lab: "Tres reportes y un dato que falta" },
  "inventario-al-dia": { lleva: "saber qué pedir antes de quedarte sin nada y cuadrar el conteo", lab: "El saldo que no cuadra con la estantería" },
  "procedimientos": { lleva: "un procedimiento probado por alguien nuevo y que no se queda viejo", lab: "El paso que faltaba" },
  "conciliar-pagos": { lleva: "cerrar la semana con un total que cuadra, también con abonos y pagos juntos", lab: "Un pago que cubre dos facturas" },
  "cartera-al-dia": { lleva: "los cobros de la semana listos y cada promesa con su fecha", lab: "El cliente que ya pagó" },
  "resumen-de-gastos": { lleva: "saber qué cambió frente al mes pasado con cada cifra en su soporte", lab: "El recibo repetido" },
  "respuestas-del-equipo": { lleva: "que todo el equipo conteste lo mismo, con respuestas al día", lab: "La respuesta vencida" },
  "quejas-y-casos": { lleva: "casos con plazo y responsable, y el problema que más se repite a la vista", lab: "El mismo problema tres veces" },
  "mensajes-despues-de-la-venta": { lleva: "una hoja que te dice a quién escribir hoy después de la compra", lab: "La fecha de cada mensaje" },
  "hojas-de-vida": { lleva: "una tabla de evidencias por persona y entrevistas con las mismas preguntas", lab: "La hoja que brilla y no muestra" },
  "dudas-de-nomina": { lleva: "un asistente que cita el reglamento y sabe cuándo pasar la duda a una persona", lab: "Lo que el reglamento no dice" },
  "induccion": { lleva: "comprobar que la persona nueva aprendió y mejorar el plan con cada ingreso", lab: "La primera semana que no cabe" },
};

/** Lo que muestra el bloque de un camino, o undefined si no tiene. */
export const nudgeDe = (camino: string) => {
  const n = NUDGES[camino];
  if (!n) return undefined;
  const pasos = CAMINOS_NUEVOS.find((c) => c.slug === camino)?.pasos.filter((p) => p.soloPremium).map((p) => `${p.titulo}.`);
  const aprendes = [...(n.aprendes ?? pasos ?? []), ...(n.lab ? [`Laboratorio práctico. ${n.lab}.`] : [])];
  return { lleva: n.lleva, aprendes };
};

/** Último paso gratis de un camino nuevo. */
export const ultimoGratis = (pasos: { numero: number; soloPremium?: boolean; textoEnBase?: boolean }[]) =>
  // El paso de emergencia (texto en la base) no lleva invitación a Premium.
  pasos.filter((p) => !p.soloPremium && !p.textoEnBase).at(-1)?.numero;
