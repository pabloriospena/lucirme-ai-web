// Caminos nuevos (planeados en growth, 23 dic 2026). Fuente: Notion, 10 caminos nuevos, propuesta sin aprobar.
// CAMINOS_NUEVOS_PUBLICADOS está vacío: en producción responden 404 y no aparecen en ninguna lista. En vista previa
// se ven todos. Un slug entra solo con el sí de Pablo, después de probar sus pasos.
// Los pasos de Premium no traen su texto aquí porque este repo es público: vive en contenido_pago (mismo slug del paso).
// Ninguno se vende suelto todavía: el precio de cada tramo está por decidir. Ejemplos inventados.
import { enVistaPrevia } from "./en-venta.ts";
import type { PasoGuiadoDatos, Seccion } from "./paso-guiado.ts";

export interface Enlace {
  texto: string;
  url: string;
}

export interface PasoNuevo extends PasoGuiadoDatos {
  enlaces?: Enlace[];
}

export interface CaminoNuevo {
  slug: string;
  titulo: string;
  trayecto: string;
  enfoque: string;
  paraQuien: string;
  necesitas: string;
  ejemplo: string;
  /** Enlace que acompaña el último paso, cuando el camino lleva a otra parte. */
  cierre?: Enlace;
  pasos: PasoNuevo[];
}

export const CAMINOS_NUEVOS_PUBLICADOS: string[] = [];

/** Arma los pasos de un camino: numera y da a cada uno su slug. */
const camino = (datos: Omit<CaminoNuevo, "pasos">, pasos: Omit<PasoNuevo, "numero" | "slug">[]): CaminoNuevo => ({
  ...datos,
  pasos: pasos.map((p, i) => ({ ...p, numero: i + 1, slug: `${datos.slug}-paso-${i + 1}` })),
});

/** Paso de Premium: aquí solo va su adelanto. */
const premium = (titulo: string, lograr: string, adelanto: string[]) => ({ titulo, lograr, adelanto, soloPremium: true, secciones: [] as Seccion[] });

export const CAMINOS_NUEVOS: CaminoNuevo[] = [
  camino(
    {
      slug: "automatizar",
      titulo: "Automatiza tu primera tarea",
      trayecto: "De una tarea repetida a un flujo que corre solo",
      enfoque: "Escribe el proceso, monta un bot en Telegram que responde con tus datos y después dale memoria, un plan para los errores y un formulario que te avisa.",
      paraQuien: "Para empleados y emprendedores que repiten la misma tarea cada semana.",
      necesitas: "Telegram y una cuenta de Make. El último paso también usa una cuenta de Google. Mira cuántos créditos trae el plan de Make antes de dejar algo encendido.",
      ejemplo: "Ana tiene una veterinaria y todos los días responde lo mismo sobre horarios y vacunas. Es un caso inventado.",
    },
    [
      {
        titulo: "Elige la tarea y escribe el proceso",
        lograr: "Media página con lo que pasa hoy, qué puede hacer la IA y qué se queda contigo.",
        porque: "Si automatizas sin escribirlo, repites pasos que nadie ha revisado.",
        secciones: [
          {
            titulo: "Paso a paso",
            lista: [
              "Elige una tarea que hagas cada semana y que casi siempre sea igual.",
              "Pega el prompt y responde una pregunta a la vez.",
              "Muestra el resultado a alguien que también haga esa tarea y corrige lo que falte.",
            ],
          },
          {
            titulo: "El prompt",
            prompt: {
              id: "au1-proceso",
              texto: "Quiero escribir cómo hacemos TAREA. Entrevístame con una pregunta a la vez hasta saber qué la inicia, qué datos entran, qué pasos hay, quién decide, qué sale y qué casos raros aparecen. Después escríbelo en una página y marca qué pasos puede hacer una IA, cuáles puede proponer y cuáles se quedan con una persona.",
            },
          },
        ],
        ejemplo: "Todo empieza cuando alguien pregunta por las vacunas. La IA responde con los datos que Ana le entregue y las urgencias las contesta Ana.",
        comprobacion: "¿Qué pasa en tu proceso cuando falta un dato? Si no lo sabes, todavía no está listo para automatizar.",
      },
      {
        titulo: "Monta tu primer bot en Telegram",
        lograr: "Un bot que responde preguntas con los datos que tú le des.",
        secciones: [
          {
            titulo: "Cómo hacerlo",
            parrafos: ["La guía del asistente en Telegram tiene los pasos para crear el bot, conectarlo en Make y pegarle tus datos. Úsala con la tarea que escribiste en el paso 1."],
          },
          {
            titulo: "Antes de seguir, pruébalo tres veces",
            lista: ["Una pregunta normal.", "Una que no tenga nada que ver.", "Una cuyo dato no le diste."],
          },
        ],
        comprobacion: "En las dos últimas el bot reconoce que no sabe.",
        enlaces: [{ texto: "Abrir la guía del asistente en Telegram", url: "/recursos/asistente-telegram" }],
      },
      premium("Que recuerde lo último que hablaron", "Un bot que entiende una segunda pregunta sin que le repitan la primera.", [
        "Guardar la última pregunta y respuesta de cada chat.",
        "Hacer que la IA las tenga en cuenta.",
        "Probarlo con un chat nuevo y con uno que ya escribió.",
      ]),
      premium("Que no se quede callado cuando algo falla", "Un aviso para quien escribe y otro para ti cuando el bot no puede responder.", [
        "Poner una ruta de error en Make.",
        "Recibir en tu correo el mensaje que quedó sin responder.",
        "Reintentar cuando el fallo es pasajero.",
      ]),
      premium("Un formulario que te avisa por correo", "Quien necesita una persona deja sus datos y a ti te llega un correo ordenado.", [
        "Un formulario corto en Google Forms.",
        "Un escenario que resume cada respuesta y te la envía.",
        "El enlace del formulario dentro del bot.",
      ]),
    ],
  ),
  camino(
    {
      slug: "tus-cifras",
      titulo: "Tus cifras, comprobadas",
      trayecto: "De una hoja de movimientos a un informe que puedes defender",
      enfoque: "Haz que la IA lea tu hoja, comprueba sus totales con una tabla dinámica, busca lo que no cuadra y arma un informe de una página.",
      paraQuien: "Para quien lleva cuentas o reportes y tiene que mostrar cifras a otras personas.",
      necesitas: "Una hoja con un movimiento por fila, nombres de columna claros y sin datos personales. Sirve Excel o Google Sheets. Si no tienes una, usa el archivo de práctica.",
      ejemplo: "Una heladería inventada con tres sedes y 1.959 movimientos en un año.",
    },
    [
      {
        titulo: "Que la IA lea antes de calcular",
        lograr: "Saber qué entendió la IA de tu archivo antes de creerle un total.",
        porque: "La IA entrega un total en segundos y lo dice con mucha seguridad. Primero revisa qué leyó.",
        secciones: [
          {
            titulo: "Paso a paso",
            lista: [
              "Quita de la hoja los nombres, documentos y teléfonos de personas.",
              "Sube el archivo a un chat nuevo y pega el prompt.",
              "Compara las filas que dice con las que ves en tu hoja.",
            ],
          },
          {
            titulo: "El prompt",
            prompt: {
              id: "ci1-leer",
              texto: "Te subo los movimientos de MI NEGOCIO. Todavía no calcules nada. Dime cuántas filas y columnas tiene el archivo, qué significa cada columna según lo que ves, qué fechas cubre, qué celdas están vacías y qué valores se ven raros. Si no entiendes una columna, pregúntame.",
            },
          },
        ],
        comprobacion: "Las filas coinciden. Si no coinciden, para ahí y pregunta qué dejó por fuera.",
        enlaces: [{ texto: "Descargar el archivo de práctica de la heladería", url: "/practica/heladeria-movimientos.xlsx" }],
      },
      {
        titulo: "Las cifras base, comprobadas por ti",
        lograr: "Ingresos, egresos y resultado por mes, iguales en la IA y en tu hoja.",
        secciones: [
          {
            titulo: "Pide las cifras",
            prompt: {
              id: "ci2-cifras",
              texto: "Calcula ingresos, egresos y resultado por mes y por sede o línea de negocio. Usa código y muéstrame cómo agrupaste. Espera a que yo confirme los totales antes de seguir.",
            },
          },
          {
            titulo: "Compruébalas con una tabla dinámica",
            lista: [
              "Selecciona tus datos e inserta una tabla dinámica.",
              "Pon el mes en las filas y el tipo de movimiento en las columnas.",
              "Pon la suma del valor en los datos.",
              "Compara los totales con los de la IA, mes por mes.",
            ],
          },
          {
            parrafos: ["Si tu hoja tiene fechas y no meses, agrupa la fecha por mes dentro de la tabla o agrega una columna de mes."],
          },
        ],
        comprobacion: "Los totales son iguales. Una diferencia pequeña también cuenta.",
      },
      premium("Lo que no cuadra", "Una lista de filas exactas que hay que revisar antes de sacar conclusiones.", [
        "Buscar pagos repetidos y gastos que aparecen de más.",
        "Encontrar conceptos que no van con el proveedor o la sede.",
        "Revisar cada hallazgo en tu hoja antes de creerlo.",
      ]),
      premium("El informe de una página", "Un informe donde cada afirmación dice si está comprobada, supuesta o pendiente.", [
        "Escribir el informe en una página.",
        "Separar lo que sale de las filas de lo que estás interpretando.",
        "Sacar las preguntas para quien lleva la contabilidad.",
      ]),
    ],
  ),
  camino(
    {
      slug: "ia-con-cuidado",
      titulo: "Usa la IA sin meter la pata",
      trayecto: "De preguntar sin pensar a saber qué pegar y qué comprobar",
      enfoque: "Qué datos no pegar, cuándo conectar una fuente, cómo comprobar una respuesta y por qué se te acaba el plan. Todo gratis.",
      paraQuien: "Para quien está empezando a usar la IA en su trabajo.",
      necesitas: "La IA que ya usas. Sirve el plan gratis.",
      ejemplo: "Camilo trabaja en una oficina y quiere que la IA le ayude a responder correos sin exponer datos de nadie. Es un caso inventado.",
    },
    [
      {
        titulo: "Antes de pegar datos de tu trabajo",
        lograr: "Decidir en un minuto si algo se puede pegar, se limpia primero o no se pega.",
        secciones: [
          {
            titulo: "Cuatro preguntas, en este orden",
            lista: [
              "¿La información es pública?",
              "¿Tengo permiso para usarla en esta herramienta?",
              "¿Puedo quitar nombres y números y aun así recibir la ayuda?",
              "¿Qué pasaría si mañana la viera cualquiera?",
            ],
          },
          {
            titulo: "Qué tienes entre manos",
            tabla: {
              cabeceras: ["Tipo", "Qué es", "Ejemplo"],
              filas: [
                ["Dato personal", "Permite saber de quién se habla", "Nombre, teléfono, documento"],
                ["Dato sensible", "Toca la intimidad", "Salud, creencias, huella"],
                ["Confidencial", "Tu empresa no lo ha hecho público", "Contratos, precios, planes"],
              ],
            },
          },
          {
            titulo: "Cómo limpiar",
            parrafos: ["Cambia los nombres por Persona 1 o Cliente A y borra documentos, teléfonos, correos y direcciones. Si la cifra exacta no importa, redondéala. Si tu empresa tiene reglas sobre esto, van primero."],
          },
        ],
        ejemplo: "Camilo cambia el nombre del cliente por Cliente A y quita el número del contrato antes de pedir el borrador.",
      },
      {
        titulo: "Subir un archivo o conectar la fuente",
        lograr: "Saber qué le abres a la IA en cada caso.",
        secciones: [
          {
            titulo: "La diferencia",
            parrafos: [
              "Al subir un archivo entregas una copia de ese día.",
              "Al conectar una fuente, la IA la lee en vivo. Se mantiene al día y también le abre más cosas.",
            ],
          },
          {
            titulo: "Si vas a conectar",
            lista: [
              "Empieza con permiso de solo lectura, si la herramienta lo ofrece.",
              "Dale solo la carpeta que necesita.",
              "Deja que una persona apruebe todo lo que envíe, borre o pague.",
              "Desconecta lo que ya no uses.",
              "Mira en la configuración si tus conversaciones se usan para entrenar modelos.",
            ],
          },
        ],
        comprobacion: "Puedes decir de memoria qué puede leer hoy tu IA y qué puede cambiar.",
      },
      {
        titulo: "Cómo saber si la respuesta acertó",
        lograr: "Separar lo que está respaldado de lo que la IA está suponiendo.",
        secciones: [
          {
            titulo: "Pide las fuentes",
            prompt: {
              id: "cu3-fuentes",
              texto: "Revisa tu respuesta anterior. Haz una lista de cada dato, cifra, nombre y cita que diste. Para cada uno dime si salió de algo que te pasé, de una página que puedes enlazar o si lo estás suponiendo. Lo que no puedas respaldar márcalo como por confirmar.",
            },
          },
          {
            titulo: "Y compruébalo tú",
            lista: [
              "Abre los enlaces y busca la frase o la cifra. A veces el enlace existe y no dice eso.",
              "Rehaz una cuenta con calculadora.",
              "Si la decisión pesa, pregunta a una persona que sepa.",
            ],
          },
        ],
      },
      {
        titulo: "Por qué se te acaba el plan",
        lograr: "Gastar menos del límite sin dejar de usar la IA.",
        porque: "Tu pregunta puede ser corta y gastar mucho, porque la IA carga con todo lo que ya hay en la conversación.",
        secciones: [
          {
            titulo: "También pesan",
            parrafos: ["Los archivos grandes, las búsquedas en internet, los modelos más potentes, el nivel de esfuerzo alto y las tareas de muchos pasos."],
          },
          {
            titulo: "Qué puedes cambiar desde hoy",
            lista: [
              "Abre un chat por tema.",
              "Junta en un mensaje las preguntas que van juntas.",
              "Guarda en un proyecto los documentos que usas siempre.",
              "Si solo necesitas el texto de un PDF, pega el texto.",
              "Usa un modelo ligero para lo sencillo.",
              "Revisa tu consumo en la sección de uso de la configuración.",
            ],
          },
          {
            titulo: "Cuando un chat se alargue",
            prompt: {
              id: "cu4-resumen",
              texto: "Resume lo que decidimos, lo que falta y los datos que necesito para continuar en otra conversación. Máximo quince líneas.",
            },
          },
        ],
        comprobacion: "Lee el resumen antes de pegarlo en el chat nuevo. Si falta una decisión, agrégala tú.",
      },
    ],
  ),
];

export const caminoNuevoPorSlug = (slug?: string) => CAMINOS_NUEVOS.find((c) => c.slug === slug);
export const urlPasoNuevo = (slug: string, n: number) => `/camino/${slug}/paso-${n}`;
export const publicadoNuevo = (slug: string) => CAMINOS_NUEVOS_PUBLICADOS.includes(slug);
export const nuevoVisible = (slug: string) => enVistaPrevia() || publicadoNuevo(slug);
export const nuevosVisibles = () => CAMINOS_NUEVOS.filter((c) => nuevoVisible(c.slug));
