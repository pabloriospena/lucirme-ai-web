// Caminos según demanda, los otros veintiuno (growth, 23 dic 2026). Mismas reglas que caminos-demanda.ts.
import { camino, premium, type CaminoNuevo, type PasoNuevo } from "./caminos-nuevos-base.ts";

const BUSCAN = "Las IA que la gente está buscando";
const CREAR = "Crear";
const PLATA = "Trabajo y dinero";
const CONSTRUIR = "Construir y entender";
const CUIDARTE = "Cuidarte";
const VIDA = "Estudio, vida diaria y que te encuentren";

type Libre = Omit<PasoNuevo, "numero" | "slug">;

/** Paso gratis: un prompt para copiar y, si hace falta, lo que hay que revisar. */
const conPrompt = (id: string, titulo: string, lograr: string, texto: string, comprobacion: string, lista?: string[]): Libre => ({
  titulo,
  lograr,
  secciones: [{ titulo: "El prompt", prompt: { id, texto } }, ...(lista ? [{ titulo: "Revisa", lista }] : [])],
  comprobacion,
});

/** Paso gratis: una lista de acciones. */
const conLista = (titulo: string, lograr: string, lista: string[], comprobacion: string): Libre => ({
  titulo,
  lograr,
  secciones: [{ titulo: "Paso a paso", lista }],
  comprobacion,
});

export const CAMINOS_DEMANDA_2: CaminoNuevo[] = [
  camino(
    {
      slug: "chatgpt-bien-usado",
      grupo: BUSCAN,
      titulo: "ChatGPT bien usado",
      trayecto: "De repetir lo mismo en cada chat a un espacio que ya conoce tu trabajo",
      enfoque: "Escribe tus instrucciones, arma un proyecto con tus archivos y decide qué quieres que recuerde.",
      paraQuien: "Para quien usa ChatGPT seguido y siente que empieza de cero cada vez.",
      necesitas: "Una cuenta de ChatGPT. Los proyectos y la memoria también están en el plan gratis, con límites. No subas datos de clientes ni documentos reservados.",
      ejemplo: "Diego lleva la comunicación de una fundación y cada semana explica otra vez a quién le escriben. Es un caso inventado.",
    },
    [
      conPrompt(
        "cg1-instrucciones",
        "Escribe tus instrucciones",
        "Un texto corto que dice quién eres, para quién trabajas y cómo quieres las respuestas.",
        "Quiero escribir mis instrucciones para ti. Entrevístame con una pregunta a la vez sobre mi trabajo, a quién le escribo, qué formato me sirve y qué no quiero ver. Al final resúmelo en menos de doscientas palabras.",
        "Abres un chat nuevo, pides algo de siempre y ya no tienes que explicar el contexto.",
        ["Quita datos que no quieras que queden guardados.", "Pégalo en la personalización de ChatGPT o en las instrucciones de un proyecto."],
      ),
      conLista(
        "Arma un proyecto con tus archivos",
        "Un proyecto para un tema que se repite, con sus documentos e instrucciones.",
        [
          "Crea un proyecto y ponle el nombre del tema.",
          "Sube dos o tres documentos que sí puedas compartir.",
          "Pregunta algo cuya respuesta esté en uno de ellos y pide la frase que lo respalda.",
        ],
        "La frase citada existe en el documento.",
      ),
      premium("Decide qué recuerda", "Una memoria corta y al día, sin cosas que no debería guardar.", [
        "Revisar lo que ya recuerda.",
        "Corregir y borrar.",
        "Cuándo usar un chat temporal.",
      ]),
      premium("Tu flujo de la semana", "Un proyecto que produce tu entregable repetido con una lista de revisión.", [
        "El pedido fijo del entregable.",
        "La lista de control antes de enviar.",
        "Cómo actualizar el proyecto.",
      ]),
    ],
  ),
  camino(
    {
      slug: "claude-duet",
      grupo: BUSCAN,
      titulo: "Claude Duet, tu asistente que trabaja solo",
      trayecto: "De pedir cosas sueltas a encargos con reglas",
      enfoque: "Entiende qué puede hacer, escribe tus reglas antes de conectar nada y delega primero lo que se puede deshacer.",
      paraQuien: "Para emprendedores e independientes que hacen de todo en su negocio.",
      necesitas: "Un plan Claude Pro, Max, Ultra o Team. Según su página está en más de 150 países y todavía no en Europa. Lo que hace cuenta en los límites de tu plan.",
      ejemplo: "Paula tiene un estudio de pilates y responde mensajes a las once de la noche. Es un caso inventado.",
    },
    [
      {
        titulo: "Escribe tus reglas antes de conectar",
        lograr: "Una lista de lo que puede hacer solo, lo que propone y lo que nunca toca.",
        porque: "Es más fácil dar un permiso después que deshacer algo que ya se envió.",
        secciones: [
          {
            titulo: "Las tres columnas",
            tabla: {
              cabeceras: ["Puede hacer solo", "Propone y yo apruebo", "Nunca"],
              filas: [
                ["Leer y resumir", "Responder a un cliente", "Pagar o mover dinero sin mi sí"],
                ["Buscar información", "Cambiar mi agenda", "Borrar archivos"],
                ["Preparar borradores", "Publicar algo", "Usar mis claves"],
              ],
            },
          },
          {
            titulo: "El mensaje",
            prompt: {
              id: "cd1-reglas",
              texto: "Estas son mis reglas de trabajo. Puedes hacer solo LISTA. Propón y espera mi sí para LISTA. Nunca hagas LISTA. Dime si alguna regla se contradice o deja algo sin cubrir.",
            },
          },
        ],
        comprobacion: "Para cada tarea de ayer sabes en qué columna cae.",
        enlaces: [{ texto: "Página de Claude Duet", url: "https://claude.com/resources/articles/claude-duet-waitlist-lifted" }],
      },
      premium("Conecta solo lo necesario", "Correo o calendario conectados con un primer encargo de solo lectura.", [
        "Qué conectar primero.",
        "El encargo de prueba.",
        "Cómo desconectar.",
      ]),
      premium("Delega una tarea de la semana", "Un encargo completo con su forma de revisarlo.", [
        "Escribir el resultado que esperas.",
        "Revisar el borrador antes de que salga.",
        "Convertirlo en algo que se repite.",
      ]),
      premium("Revisa y ajusta", "Una revisión semanal de lo que hizo, lo que recuerda y lo que gastó.", [
        "Historial y memoria.",
        "Reglas que conviene agregar.",
        "Cuándo quitarle un permiso.",
      ]),
    ],
  ),
  camino(
    {
      slug: "que-ia-usar",
      grupo: BUSCAN,
      titulo: "Qué IA usar para cada cosa",
      trayecto: "De probar la que suena a elegir con tus propias pruebas",
      enfoque: "Haz la lista de tus tareas, prueba la misma en varias y arma tu tabla.",
      paraQuien: "Para quien tiene varias IA abiertas y no sabe cuál conviene.",
      necesitas: "Dos o tres chats de IA, en plan gratis si quieres, y una hora.",
      ejemplo: "Felipe vende seguros de viaje y quiere dejar de pagar lo que no usa. Es un caso inventado.",
    },
    [
      conLista(
        "Lista tus tareas reales",
        "Cinco tareas que hiciste este mes, con lo que sería un buen resultado.",
        [
          "Escribe qué entra y qué debe salir en cada una.",
          "Marca cuáles necesitan datos recientes, cuáles archivos y cuáles imágenes.",
          "Prepara un ejemplo inventado de cada una.",
        ],
        "Alguien más podría hacer la prueba con tu lista.",
      ),
      conPrompt(
        "qi2-prueba",
        "La misma prueba en tres chats",
        "Una comparación justa, con el mismo pedido y el mismo criterio.",
        "Haz esta tarea TAREA con estos datos DATOS. Entrega solo el resultado y al final di de qué no estás seguro.",
        "Puedes decir cuál ganó y por qué, con algo que viste en el resultado.",
        ["Mira si inventó algo.", "Cuenta cuánto tuviste que corregir.", "Repite la que más te importa otro día."],
      ),
      premium("Tu tabla de decisión", "Una página que dice qué usar para cada tarea y qué plan sí vale la pena.", [
        "Cómo puntuar.",
        "Cuándo pagar y cuándo no.",
        "Qué datos no van en ninguna.",
      ]),
      premium("Vuelve a probar sin perder una tarde", "Una prueba corta para cuando sale un modelo nuevo.", [
        "Tus tres casos fijos.",
        "Qué cambio justifica moverte.",
        "Cómo pasar tus instrucciones a otra.",
      ]),
    ],
  ),
  camino(
    {
      slug: "videos-capcut",
      grupo: CREAR,
      titulo: "Videos cortos que venden con CapCut",
      trayecto: "De una idea de producto a un video publicado",
      enfoque: "Escribe un guion corto, graba pocas tomas, corta, pon subtítulos y revisa que puedas usar la música.",
      paraQuien: "Para quien vende productos o servicios y quiere mostrarlos en video.",
      necesitas: "CapCut y el celular. Según su licencia, la música de la biblioteca común es para uso personal. Algunas funciones piden plan pago.",
      ejemplo: "Yolanda hace arepas rellenas y quiere mostrar cómo se arman. Es un caso inventado.",
    },
    [
      conPrompt(
        "vc1-guion",
        "Un guion de veinte segundos",
        "Tres tomas, con lo que se ve y lo que se lee en cada una.",
        "Vendo PRODUCTO a QUIÉN. Escribe un guion de veinte segundos en tres tomas. Para cada una di qué se ve, qué texto aparece y cuántos segundos dura. Empieza mostrando el producto, sin saludo. No inventes precios ni beneficios.",
        "Puedes grabar las tres tomas hoy con lo que tienes.",
      ),
      conLista(
        "Graba, corta y pon subtítulos",
        "Un video vertical corto que se entiende sin sonido.",
        [
          "Graba en vertical, con luz de ventana y el celular quieto.",
          "Importa a CapCut y quita los segundos donde no pasa nada.",
          "Pon subtítulos y corrige cada palabra.",
        ],
        "Alguien lo ve sin sonido y sabe qué vendes.",
      ),
      premium("Música y materiales que sí puedes usar", "Un video de negocio sin problemas de derechos.", [
        "Qué dice la licencia sobre música y plantillas.",
        "La marca de uso comercial.",
        "Qué hacer si lo publicas en otra red.",
      ]),
      premium("Publica y aprende de los números", "Dos versiones del mismo video y una decisión con lo que viste.", [
        "Cambiar una sola cosa.",
        "Qué mirar la primera semana.",
        "Cuándo no sacar conclusiones.",
      ]),
    ],
  ),
  camino(
    {
      slug: "voz-musica-avatar",
      grupo: CREAR,
      titulo: "Voz, música y avatar con IA, sin problemas",
      trayecto: "De curiosidad a piezas que puedes publicar",
      enfoque: "Antes de generar, revisa qué permite tu plan. Después crea la voz, la música o el avatar y di que es IA.",
      paraQuien: "Para creadores y negocios que quieren audio o video sin estudio.",
      necesitas: "Una herramienta de voz o música. En los planes gratis de ElevenLabs y Suno no hay uso comercial, según sus páginas en diciembre de 2026.",
      ejemplo: "Sergio quiere una cuña para su taller de bicicletas. Es un caso inventado.",
    },
    [
      {
        titulo: "Revisa el permiso antes de crear",
        lograr: "Saber si lo que generes hoy se puede usar en tu negocio.",
        secciones: [
          {
            titulo: "Lo que dicen dos herramientas conocidas",
            tabla: {
              cabeceras: ["Herramienta", "Plan gratis", "Plan pago"],
              filas: [
                ["ElevenLabs", "Sin uso comercial y debes nombrarlos al publicar", "Incluye licencia comercial con excepciones"],
                ["Suno", "Solo uso personal, sin monetizar", "Lee sus términos antes de vender"],
              ],
            },
          },
          {
            titulo: "Tres preguntas",
            lista: ["Puedo usarlo para vender.", "Qué pasa con lo que ya creé si dejo de pagar.", "De quién es la voz o la cara."],
          },
        ],
        comprobacion: "Guardaste el enlace de los términos y la fecha en que los leíste.",
        enlaces: [
          { texto: "Publicar contenido de ElevenLabs", url: "https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform" },
          { texto: "Plan gratis de Suno", url: "https://help.suno.com/en/articles/9601601" },
        ],
      },
      conPrompt(
        "vm2-locucion",
        "Escribe para que se oiga bien",
        "Un texto de locución corto y natural.",
        "Escribe una locución de quince segundos para NEGOCIO dirigida a QUIÉN. Frases cortas, como se habla. Una sola invitación al final. No inventes promociones ni cifras. Dame dos versiones distintas.",
        "La lees en voz alta sin trabarte y dura lo que pediste.",
      ),
      premium("Genera la voz o la música", "Una pista lista, revisada de principio a fin.", [
        "Cómo pedir tono y ritmo.",
        "Corregir nombres mal pronunciados.",
        "Volumen de voz y música.",
      ]),
      premium("Avatar y voz clonada con permiso", "Saber cuándo sí, con qué permiso y cómo avisar.", [
        "Solo tu voz y tu cara, o con permiso escrito.",
        "Qué decirle a quien lo ve.",
        "Cómo borrar el modelo.",
      ]),
    ],
  ),
  camino(
    {
      slug: "disenos-canva",
      grupo: CREAR,
      titulo: "Diseños de tu negocio con Canva",
      trayecto: "De piezas sueltas a una sola imagen",
      enfoque: "Define colores y letras, arma tu menú o catálogo y repite la misma base en lo demás.",
      paraQuien: "Para negocios que hacen sus propios diseños.",
      necesitas: "Una cuenta de Canva. El plan gratis trae un kit de marca de tres colores. Cambiar tamaños y quitar fondos aparece en el plan pago.",
      ejemplo: "Nubia tiene una cafetería y cada aviso se ve de una marca distinta. Es un caso inventado.",
    },
    [
      conPrompt(
        "dc1-marca",
        "Define tu base",
        "Tres colores, dos letras y una forma de escribir.",
        "Tengo un NEGOCIO para QUIÉNES. Quiero que se sienta COMO. Propón tres colores con su código, dos tipos de letra que estén en Canva y tres reglas simples de uso. Dime qué combinación se lee mal.",
        "El texto se lee sobre cada fondo que elegiste, también en el celular.",
      ),
      conLista(
        "Tu menú o catálogo",
        "Una página clara que se puede enviar por mensaje.",
        [
          "Parte de una plantilla sencilla.",
          "Pon nombre, precio y una línea por producto.",
          "Usa solo tus colores y letras.",
          "Revisa cada precio contra tu lista.",
        ],
        "Alguien encuentra un precio en menos de diez segundos.",
      ),
      premium("La misma imagen en redes", "Tres plantillas que rellenas en minutos.", [
        "Aviso, promoción e historia.",
        "Qué se queda fijo.",
        "Cómo pedir textos a la IA sin inventos.",
      ]),
      premium("Impreso y por mensaje", "Archivos correctos para imprimir y para enviar.", [
        "Formatos y tamaños.",
        "Márgenes y color al imprimir.",
        "Permisos de fotos e imágenes.",
      ]),
    ],
  ),
  camino(
    {
      slug: "portafolio-ia",
      grupo: PLATA,
      titulo: "Tu portafolio de IA",
      trayecto: "De decir que usas IA a mostrar tres pruebas",
      enfoque: "Elige tres problemas, resuélvelos con datos inventados y cuenta qué revisaste.",
      paraQuien: "Para quien busca trabajo, ascenso o clientes.",
      necesitas: "Un chat de IA y un documento. Nada de datos de tu empresa ni de clientes.",
      ejemplo: "Valeria es analista y quiere mostrar cómo trabaja sin revelar nada de su empleo. Es un caso inventado.",
    },
    [
      conPrompt(
        "po1-casos",
        "Elige tres problemas",
        "Tres casos pequeños que se parecen al trabajo que quieres.",
        "Quiero trabajar como CARGO. Propón tres problemas pequeños y comunes de ese cargo que pueda resolver con IA usando datos inventados. Para cada uno dime qué entrego y qué demostraría.",
        "Cada caso se puede terminar en una tarde.",
      ),
      conLista(
        "Resuelve el primero y muéstralo",
        "Una página con problema, lo que hiciste, resultado y lo que corregiste.",
        [
          "Inventa los datos.",
          "Haz el trabajo y guarda tus pedidos.",
          "Anota un error de la IA y cómo lo viste.",
          "Di claramente que es un caso inventado.",
        ],
        "Alguien de fuera entiende el caso en dos minutos.",
      ),
      premium("Los otros dos casos", "Tres pruebas distintas entre sí.", [
        "Uno con cifras.",
        "Uno de comunicación.",
        "Cómo no repetir la misma historia.",
      ]),
      premium("Publícalo y explícalo", "Un enlace para tu hoja de vida y una explicación de un minuto.", [
        "Dónde ponerlo.",
        "Qué quitar antes de compartir.",
        "Preguntas que te van a hacer.",
      ]),
    ],
  ),
  camino(
    {
      slug: "ia-y-tu-cargo",
      grupo: PLATA,
      titulo: "La IA y tu cargo",
      trayecto: "Del miedo al reemplazo a un plan para tus tareas",
      enfoque: "Separa tu cargo en tareas y decide cuáles hace la IA, cuáles propone y cuáles se quedan contigo.",
      paraQuien: "Para empleados que quieren saber dónde están parados.",
      necesitas: "Una hora y la lista de lo que haces en una semana. Sin datos reservados.",
      ejemplo: "Héctor trabaja en compras y oye que su puesto va a desaparecer. Es un caso inventado.",
    },
    [
      conPrompt(
        "ic1-tareas",
        "Parte tu cargo en tareas",
        "Una lista de tareas con el tiempo que te toman.",
        "Trabajo como CARGO. Entrevístame con una pregunta a la vez sobre lo que hago en una semana. Al final arma una tabla con tarea, horas, qué datos usa y qué pasa si sale mal.",
        "La suma de horas se parece a tu semana real.",
      ),
      conLista(
        "Hace, propone o se queda contigo",
        "Cada tarea en una de tres columnas, con su razón.",
        [
          "Hace, si es repetida y el error se ve fácil.",
          "Propone, si hay criterio y tú puedes revisar.",
          "Se queda contigo, si hay una persona afectada, una firma o una decisión delicada.",
          "Pregunta a tu jefe qué datos se pueden usar.",
        ],
        "Puedes defender cada columna ante alguien de tu equipo.",
      ),
      premium("Prueba una tarea", "Una tarea con antes y después medido por ti.", [
        "Medir cuánto tardas hoy.",
        "Probar con datos permitidos.",
        "Comparar calidad y tiempo.",
      ]),
      premium("Tu plan y la conversación", "Qué aprender en tres meses y cómo contarlo.", [
        "Las habilidades que suben de valor.",
        "Cómo presentar tu prueba.",
        "Qué no prometer.",
      ]),
    ],
  ),
  camino(
    {
      slug: "excel-con-ia",
      grupo: PLATA,
      titulo: "Excel con IA, de la hoja sucia al tablero",
      trayecto: "De datos desordenados a un tablero que se entiende",
      enfoque: "Limpia con la IA al lado, comprueba cada cambio y arma pocas gráficas que respondan preguntas.",
      paraQuien: "Para quien vive en hojas de cálculo.",
      necesitas: "Excel o Google Sheets y un chat de IA. Hay un archivo de práctica inventado de una heladería.",
      ejemplo: "Una heladería inventada con tres sedes y un año de movimientos.",
    },
    [
      {
        titulo: "Mira antes de limpiar",
        lograr: "Una lista de problemas de tu hoja sin haber cambiado nada.",
        secciones: [
          {
            titulo: "El prompt",
            prompt: {
              id: "ex1-revisar",
              texto: "Te paso las columnas y algunas filas de mi hoja. Sin cambiar nada, lista los problemas que ves, como fechas en texto, nombres escritos de varias formas, vacíos y repetidos. Para cada uno dime cómo encontrarlo en toda la hoja. DATOS",
            },
          },
        ],
        comprobacion: "Encontraste en la hoja al menos un ejemplo de cada problema.",
        enlaces: [{ texto: "Descargar el archivo de práctica", url: "/practica/heladeria-movimientos.xlsx" }],
      },
      conLista(
        "Limpia en una copia",
        "Datos parejos, con un registro de lo que cambiaste.",
        [
          "Duplica la hoja y trabaja en la copia.",
          "Anota filas y total antes de empezar.",
          "Arregla un problema a la vez.",
          "Después de cada uno compara filas y total.",
        ],
        "Sabes explicar cualquier diferencia contra el original.",
      ),
      premium("Las preguntas y sus tablas", "Tres preguntas del negocio respondidas con tablas dinámicas.", [
        "Elegir preguntas útiles.",
        "Armar la tabla dinámica.",
        "Cuadrar contra el total.",
      ]),
      premium("El tablero", "Una pantalla con pocas cifras y gráficas que se leen solas.", [
        "Qué gráfica para qué pregunta.",
        "Títulos que dicen la conclusión.",
        "Cómo actualizarlo el mes siguiente.",
      ]),
    ],
  ),
  camino(
    {
      slug: "correo-y-agenda",
      grupo: PLATA,
      titulo: "Tu correo y tu agenda al día",
      trayecto: "De una bandeja llena a una rutina de quince minutos",
      enfoque: "Conecta tu correo y tu calendario a Claude, empieza leyendo y aprueba cada envío.",
      paraQuien: "Para quien pierde la mañana en la bandeja.",
      necesitas: "Una cuenta de Claude y una de Google. Los conectores de Gmail y Calendar están en todos los planes. En equipos puede activarlos un administrador. Si es del trabajo, pide permiso.",
      ejemplo: "Lina coordina proyectos y tiene correos de tres semanas sin contestar. Es un caso inventado.",
    },
    [
      {
        titulo: "Conecta y empieza leyendo",
        lograr: "Un resumen de lo que espera respuesta tuya, sin que nada cambie.",
        secciones: [
          {
            titulo: "Conectar",
            lista: ["En el chat abre el botón más, entra a conectores y activa Gmail y Calendar.", "Revisa en la pantalla de Google qué permisos das.", "Para desconectar entra a tus conectores y a las conexiones de tu cuenta de Google."],
          },
          {
            titulo: "El prompt",
            prompt: {
              id: "co1-pendientes",
              texto: "Revisa mis correos de los últimos siete días y mi calendario de esta semana. Lista lo que espera una respuesta mía, con quién, desde cuándo y qué piden. No envíes, no archives y no cambies nada. Dime qué no pudiste revisar.",
            },
          },
        ],
        comprobacion: "Abriste tres correos de la lista y decían lo que el resumen dice.",
        enlaces: [{ texto: "Conectores de Google en Claude", url: "https://support.claude.com/en/articles/10166901-use-google-workspace-connectors" }],
      },
      conPrompt(
        "co2-borrador",
        "Responde con borradores",
        "Borradores que revisas antes de enviar.",
        "Para el correo de PERSONA sobre TEMA escribe un borrador corto que diga MI DECISIÓN. Guárdalo como borrador y muéstramelo. No lo envíes.",
        "El borrador está en tu correo y no en la carpeta de enviados.",
      ),
      premium("Ordena la agenda", "Una semana sin cruces y con tiempo para trabajar.", [
        "Encontrar cruces.",
        "Bloquear tiempo.",
        "Proponer horas a otros.",
      ]),
      premium("Tu rutina diaria", "Quince minutos al empezar el día con un mismo pedido.", [
        "El pedido de la mañana.",
        "Qué decides tú.",
        "Revisar permisos cada mes.",
      ]),
    ],
  ),
  camino(
    {
      slug: "escribir-sin-sonar-a-ia",
      grupo: PLATA,
      titulo: "Escribe mejor con IA sin sonar a IA",
      trayecto: "De textos inflados a mensajes que suenan a ti",
      enfoque: "Dale ejemplos tuyos, pide menos adornos y edita con una lista corta.",
      paraQuien: "Para quien escribe correos difíciles, cobros y propuestas.",
      necesitas: "Un chat de IA y tres textos que hayas escrito tú.",
      ejemplo: "Óscar es contratista y le cuesta cobrar sin sonar agresivo. Es un caso inventado.",
    },
    [
      conPrompt(
        "es1-voz",
        "Enséñale tu voz",
        "Una descripción de cómo escribes para reutilizar.",
        "Estos son tres textos míos. Describe cómo escribo, con el largo de mis frases, cómo saludo, cómo pido algo y qué nunca digo. Sé concreto y cita ejemplos. TEXTOS",
        "Te reconoces en la descripción.",
      ),
      conPrompt(
        "es2-cobro",
        "Un cobro claro y amable",
        "Un mensaje corto con el dato, la fecha y lo que pides.",
        "Con mi forma de escribir redacta un cobro a NOMBRE por CONCEPTO, que venció el FECHA. Di el valor VALOR, cómo pagar y pide una fecha. Sin amenazas, sin disculpas de más y sin frases de relleno.",
        "Se entiende en una lectura qué pasa y qué debe hacer la persona.",
        ["Quita saludos repetidos.", "Borra adjetivos que no cambian nada.", "Cambia palabras que tú no dirías."],
      ),
      premium("Propuestas que se leen", "Una propuesta de una página con alcance y precio.", [
        "El problema en palabras del cliente.",
        "Qué incluye y qué no.",
        "El siguiente paso.",
      ]),
      premium("Tu lista de edición", "Una revisión de dos minutos para cualquier texto.", [
        "Señales de texto automático.",
        "Datos que hay que comprobar.",
        "Cuándo escribirlo tú sin IA.",
      ]),
    ],
  ),
  camino(
    {
      slug: "claude-code",
      grupo: CONSTRUIR,
      titulo: "Claude Code sin ser programador",
      trayecto: "De una carpeta de archivos a una pequeña herramienta propia",
      enfoque: "Trabaja en una carpeta de práctica, pide un plan antes de cambiar y aprende a volver atrás.",
      paraQuien: "Para quien quiere construir sin saber programar y está dispuesto a leer lo que la IA propone.",
      necesitas: "Un plan de Claude que incluya Claude Code, como Pro o Max, y un computador. Trabaja con copias y sin claves ni datos personales.",
      ejemplo: "Gloria quiere juntar veinte hojas de asistencia en una sola. Es un caso inventado.",
    },
    [
      conPrompt(
        "cc1-plan",
        "Antes de tocar nada, el plan",
        "Una carpeta de práctica y un plan que entiendes.",
        "No sé programar. En esta carpeta hay copias de ARCHIVOS. Quiero RESULTADO. Antes de cambiar algo explícame en palabras simples qué vas a hacer, qué archivos tocarás y cómo lo compruebo. Espera mi sí.",
        "Puedes contar el plan a otra persona. Si no, pide que lo explique de nuevo.",
        ["La carpeta solo tiene copias.", "Ningún archivo trae claves ni datos de personas."],
      ),
      premium("Tu primera herramienta", "Un programa pequeño que hace una cosa y se puede probar.", [
        "Pedir una cosa a la vez.",
        "Probar con un caso conocido.",
        "Leer los permisos que te pide.",
      ]),
      premium("Cuando algo falla", "Saber volver atrás y describir un error.", [
        "Guardar versiones.",
        "Copiar el mensaje de error completo.",
        "Cuándo parar y empezar de nuevo.",
      ]),
      premium("Úsala la semana que viene", "Instrucciones guardadas para repetirla sin adivinar.", [
        "Una nota de cómo se usa.",
        "Revisar el resultado cada vez.",
        "Qué no automatizar.",
      ]),
    ],
  ),
  camino(
    {
      slug: "antigravity",
      grupo: CONSTRUIR,
      titulo: "Antigravity para crear apps y videos",
      trayecto: "De una idea a una primera versión que se puede ver",
      enfoque: "Describe la idea en una página, pide una versión mínima y pruébala antes de agregar cosas.",
      paraQuien: "Para quien quiere probar una idea de app o una animación sencilla.",
      necesitas: "Antigravity y una cuenta de Google. Tiene un plan individual sin costo con cupo semanal. Los videos aquí son animaciones hechas con código, no escenas generadas.",
      ejemplo: "Iván quiere una página para reservar turnos en su barbería. Es un caso inventado.",
    },
    [
      {
        titulo: "La idea en una página",
        lograr: "Qué hace, para quién y qué no hará todavía.",
        secciones: [
          {
            titulo: "El prompt",
            prompt: {
              id: "ag1-idea",
              texto: "Quiero crear IDEA para QUIÉNES. Hazme preguntas de una en una hasta tener claro qué ve la persona, qué puede hacer y qué datos se guardan. Después escribe la versión más pequeña que sirva y lo que dejamos para después.",
            },
          },
        ],
        comprobacion: "La primera versión tiene una sola acción principal.",
        enlaces: [{ texto: "Página de Antigravity", url: "https://antigravity.google/" }],
      },
      conLista(
        "La primera versión",
        "Algo que abre en tu computador y puedes tocar.",
        [
          "Instala Antigravity desde su página oficial.",
          "Crea una carpeta nueva y vacía.",
          "Pega la página del paso anterior y pide un plan antes de construir.",
          "Lee cada permiso antes de aprobarlo.",
        ],
        "Probaste la acción principal con un caso normal y uno raro.",
      ),
      premium("Mejora sin romper", "Cambios pequeños con una forma de volver atrás.", [
        "Un cambio por pedido.",
        "Repetir las pruebas.",
        "Guardar versiones.",
      ]),
      premium("Un video corto hecho con código", "Una animación de texto e imágenes para mostrar tu idea.", [
        "El guion primero.",
        "Pedir duración y formato.",
        "Exportar y revisar.",
      ]),
    ],
  ),
  camino(
    {
      slug: "skills",
      grupo: CONSTRUIR,
      titulo: "Skills, enséñale tu forma de trabajar",
      trayecto: "De repetir instrucciones a una skill probada con tres casos",
      enfoque: "Escribe cómo haces una tarea, conviértelo en una skill y pruébala antes de confiar.",
      paraQuien: "Para quien repite el mismo tipo de entrega.",
      necesitas: "Claude, en cualquier plan, con la ejecución de código y creación de archivos activada en los ajustes. En equipos la activa un administrador.",
      ejemplo: "Teresa arma informes de visita y cada uno le sale distinto. Es un caso inventado.",
    },
    [
      conPrompt(
        "sk1-escribir",
        "Escribe tu forma de hacerlo",
        "Pasos, reglas y un ejemplo bueno.",
        "Quiero enseñarte a hacer TAREA como la hago yo. Entrevístame con una pregunta a la vez sobre qué recibo, qué entrego, qué reviso y qué errores son comunes. Después escríbelo como instrucciones con un ejemplo de resultado.",
        "Otra persona podría hacer la tarea leyendo esas instrucciones.",
      ),
      {
        titulo: "Conviértelo en skill",
        lograr: "Una skill guardada que aparece en tu lista.",
        secciones: [
          {
            titulo: "Paso a paso",
            lista: [
              "Activa la ejecución de código y la creación de archivos en los ajustes.",
              "Pide a Claude que arme la skill con tus instrucciones y te entregue el archivo comprimido.",
              "Súbela en la sección de skills.",
              "Revisa que el texto no tenga datos de personas ni claves.",
            ],
          },
        ],
        comprobacion: "La skill aparece en tu lista y la puedes encender y apagar.",
        enlaces: [{ texto: "Cómo usar skills en Claude", url: "https://support.claude.com/en/articles/12512180-use-skills-in-claude" }],
      },
      premium("Pruébala con tres casos", "Un caso normal, uno incompleto y uno raro, con correcciones.", [
        "Escribir los tres casos.",
        "Comparar contra tu ejemplo.",
        "Corregir la regla y no el resultado.",
      ]),
      premium("Compártela y mantenla", "Una skill que otra persona puede usar y que no se vuelve vieja.", [
        "Qué quitar antes de compartir.",
        "Cuándo actualizarla.",
        "Cuándo borrarla.",
      ]),
    ],
  ),
  camino(
    {
      slug: "agentes-desde-cero",
      grupo: CONSTRUIR,
      titulo: "Agentes de IA desde cero",
      trayecto: "De entender qué es un agente a diseñar uno pequeño",
      enfoque: "Separa chat, automatización y agente, dibuja uno sencillo y ponle límites antes de construirlo.",
      paraQuien: "Para quien quiere entender los agentes antes de comprar o construir.",
      necesitas: "Un chat de IA y papel. No hace falta programar.",
      ejemplo: "Ramiro quiere un agente para las preguntas de su inmobiliaria. Es un caso inventado.",
    },
    [
      {
        titulo: "Chat, automatización o agente",
        lograr: "Saber cuál de los tres necesita tu problema.",
        secciones: [
          {
            titulo: "La diferencia",
            tabla: {
              cabeceras: ["Tipo", "Qué hace", "Cuándo usarlo"],
              filas: [
                ["Chat", "Responde lo que le pides", "Tareas sueltas"],
                ["Automatización", "Sigue los mismos pasos cada vez", "Procesos que no cambian"],
                ["Agente", "Elige pasos y usa herramientas para llegar a un resultado", "Tareas con casos distintos"],
              ],
            },
          },
          {
            titulo: "El prompt",
            prompt: {
              id: "ad1-tipo",
              texto: "Este es mi problema PROBLEMA. Dime si basta un chat, si conviene una automatización o si hace falta un agente. Elige la opción más simple que funcione y explica qué se perdería con ella.",
            },
          },
        ],
        comprobacion: "Si una lista fija de pasos resuelve tu caso, no necesitas un agente.",
      },
      premium("Dibuja tu agente", "Objetivo, herramientas, datos y momentos en que pide permiso.", [
        "El objetivo en una frase.",
        "Las herramientas mínimas.",
        "Dónde se detiene.",
      ]),
      premium("Constrúyelo en pequeño", "Una primera versión que solo lee y propone.", [
        "Elegir dónde armarlo.",
        "Darle un solo trabajo.",
        "Probar con datos inventados.",
      ]),
      premium("Pruébalo como si fuera a fallar", "Diez casos difíciles y la decisión de usarlo o no.", [
        "Datos que faltan.",
        "Instrucciones escondidas en un texto.",
        "Cuánto cuesta por semana.",
      ]),
    ],
  ),
  camino(
    {
      slug: "como-funciona-la-ia",
      grupo: CONSTRUIR,
      titulo: "Cómo funciona la IA por dentro",
      trayecto: "De usarla a ciegas a saber por qué falla",
      enfoque: "Entiende cómo escribe, qué recuerda dentro de un chat y por qué inventa, con pruebas que haces tú.",
      paraQuien: "Para cualquier persona con curiosidad. Sin matemáticas.",
      necesitas: "Un chat de IA.",
      ejemplo: "Sofía no entiende por qué la IA acierta en lo difícil y falla contando letras. Es un caso inventado.",
    },
    [
      {
        titulo: "Escribe por pedazos",
        lograr: "Entender que predice texto en pedazos llamados tokens.",
        secciones: [
          {
            titulo: "La idea",
            parrafos: ["El modelo parte el texto en pedazos y va eligiendo el siguiente según lo que aprendió. Por eso suena seguro aun cuando se equivoca."],
          },
          {
            titulo: "Pruébalo",
            prompt: {
              id: "cf1-prueba",
              texto: "Cuenta cuántas veces aparece la letra a en esta frase y muestra cómo lo contaste. FRASE",
            },
          },
        ],
        comprobacion: "Cuentas tú y comparas. Haz la prueba con dos frases.",
      },
      conLista(
        "Qué recuerda en un chat",
        "Saber por qué un chat muy largo empieza a olvidar.",
        [
          "Dile una regla al comienzo.",
          "Pega después un texto largo que sí puedas compartir.",
          "Pregunta por la regla.",
          "Distingue entre lo que está en el chat y la memoria que guarda el producto.",
        ],
        "Puedes explicar cuándo conviene abrir un chat nuevo.",
      ),
      premium("Por qué inventa", "Reconocer las preguntas donde más se equivoca.", [
        "Datos raros o recientes.",
        "Pedir la fuente y abrirla.",
        "Darle el documento.",
      ]),
      premium("Qué cambia entre modelos", "Leer un anuncio de modelo nuevo sin dejarte llevar.", [
        "Rápido o que razona.",
        "Búsqueda en internet.",
        "Tu propia prueba.",
      ]),
    ],
  ),
  camino(
    {
      slug: "que-no-te-enganen",
      grupo: CUIDARTE,
      titulo: "Que no te engañen con IA",
      trayecto: "De confiar en lo que se ve a comprobar antes de actuar",
      enfoque: "Aprende las señales de una estafa con voz, video o mensaje falso y acuerda con tu familia cómo comprobar.",
      paraQuien: "Para todas las personas, sobre todo para cuidar a quienes tienes cerca.",
      necesitas: "Media hora y las personas de tu casa.",
      ejemplo: "A doña Elvira le llega un audio de su nieto pidiendo plata. Es un caso inventado.",
    },
    [
      conLista(
        "La regla de parar y llamar",
        "Una forma de actuar cuando alguien pide plata o datos con afán.",
        [
          "No respondas en el mismo mensaje o llamada.",
          "Llama al número que ya tenías guardado.",
          "No des códigos que te lleguen al celular.",
          "Que una voz suene igual ya no prueba quién es.",
        ],
        "Todos en casa saben qué hacer sin preguntar.",
      ),
      conPrompt(
        "en2-familia",
        "Un acuerdo en familia",
        "Una palabra clave y un aviso corto para compartir.",
        "Ayúdame a escribir un aviso corto y claro para mi familia sobre estafas con voces y videos falsos. Que diga qué hacer, sin asustar. No pongas cifras ni casos que no sean reales.",
        "Eligieron la palabra clave hablando en persona y no por chat.",
      ),
      premium("Revisa un mensaje sospechoso", "Una lista para mirar enlaces, remitentes y urgencias.", [
        "Señales en el texto y el enlace.",
        "Qué no abrir.",
        "Preguntarle a la IA sin pegar datos.",
      ]),
      premium("Si ya caíste", "Qué hacer en la primera hora.", [
        "A quién llamar.",
        "Qué cambiar y qué guardar.",
        "Dónde denunciar en tu país.",
      ]),
    ],
  ),
  camino(
    {
      slug: "que-sabe-la-ia-de-ti",
      grupo: CUIDARTE,
      titulo: "Qué sabe la IA de ti",
      trayecto: "De aceptar todo a decidir qué compartes",
      enfoque: "Revisa permisos, memoria y entrenamiento en las IA que usas.",
      paraQuien: "Para cualquier persona que ya conversa con una IA.",
      necesitas: "Las apps de IA que usas y veinte minutos.",
      ejemplo: "Mateo descubre que la IA recuerda algo que contó hace meses. Es un caso inventado.",
    },
    [
      conPrompt(
        "qs1-memoria",
        "Pregunta qué recuerda",
        "La lista de lo que guardó sobre ti.",
        "Dime qué recuerdas de mí y de dónde sale cada cosa. Separa lo que yo te dije de lo que dedujiste.",
        "Abriste además los ajustes de memoria, porque la respuesta del chat puede no estar completa.",
        ["Borra lo que no quieras que esté.", "Repite en cada IA que uses."],
      ),
      conLista(
        "Entrenamiento e historial",
        "Saber si tus chats se usan para mejorar modelos y cómo apagarlo.",
        [
          "Busca en ajustes la parte de privacidad o controles de datos.",
          "Lee qué dice sobre entrenar con tus conversaciones.",
          "Mira cómo borrar el historial y cuánto tarda.",
          "En cuentas del trabajo pregunta quién puede verlas.",
        ],
        "Anotaste la opción que dejaste en cada app.",
      ),
      premium("Permisos y conectores", "Solo las conexiones que usas.", [
        "Apps conectadas a tu correo y archivos.",
        "Permisos del celular.",
        "Revocar desde la cuenta de origen.",
      ]),
      premium("Tu regla personal", "Qué nunca pegas y cómo anonimizar.", [
        "Lista de datos prohibidos.",
        "Cambiar nombres y cifras.",
        "Qué hacer si ya lo pegaste.",
      ]),
    ],
  ),
  camino(
    {
      slug: "estudiar-para-un-examen",
      grupo: VIDA,
      titulo: "Estudia para un examen con IA",
      trayecto: "Del temario a un plan con preguntas y repaso",
      enfoque: "Haz que la IA te pregunte en vez de resumirte todo y repasa lo que fallas.",
      paraQuien: "Para quien estudia un examen, una certificación o un concurso.",
      necesitas: "El temario y tus apuntes, y revisar las reglas de tu institución sobre IA.",
      ejemplo: "Julián presenta un examen de inglés en un mes. Es un caso inventado.",
    },
    [
      conPrompt(
        "ee1-plan",
        "Un plan que sí cabe",
        "Temas repartidos en los días que tienes.",
        "Tengo un examen de MATERIA el FECHA y puedo estudiar HORAS a la semana. Este es el temario. Hazme primero cinco preguntas para saber qué ya sé y después arma el plan con repasos.",
        "El plan deja días libres y un repaso final.",
      ),
      conPrompt(
        "ee2-preguntas",
        "Que te pregunte",
        "Practicar recordando, no solo leyendo.",
        "Hazme preguntas sobre TEMA con base en estos apuntes, una a la vez. Espera mi respuesta antes de corregir. Si me equivoco, explica con una frase de los apuntes. Al final lista lo que debo repasar.",
        "Respondiste sin mirar y verificaste una corrección en tu material.",
      ),
      premium("Repasa lo que fallas", "Una lista viva de errores con su fecha de repaso.", [
        "Registrar cada falla.",
        "Volver a los pocos días.",
        "Explicarlo con tus palabras.",
      ]),
      premium("Simulacro", "Un examen de práctica con tiempo real.", [
        "Armarlo con el formato del examen.",
        "Revisar las preguntas de la IA.",
        "Qué hacer la víspera.",
      ]),
    ],
  ),
  camino(
    {
      slug: "decisiones-diarias",
      grupo: VIDA,
      titulo: "La IA para tus decisiones diarias",
      trayecto: "De darle vueltas a comparar con criterio",
      enfoque: "Di qué te importa, pide las opciones con sus costos y decide tú.",
      paraQuien: "Para decisiones como una compra, un plan del celular o la organización de la semana.",
      necesitas: "Un chat de IA. No reemplaza a un médico, un abogado ni un asesor financiero.",
      ejemplo: "Andrea no sabe si arreglar la lavadora o comprar otra. Es un caso inventado.",
    },
    [
      conPrompt(
        "de1-criterios",
        "Primero tus criterios",
        "Lo que te importa, en orden.",
        "Tengo que decidir DECISIÓN. Antes de opinar pregúntame de a una cosa qué me importa, cuánto puedo gastar y qué no acepto. Después ordénalo y confírmalo conmigo.",
        "Los criterios son tuyos y están en tu orden.",
      ),
      conPrompt(
        "de2-comparar",
        "Compara sin inventos",
        "Una tabla corta con opciones y dudas.",
        "Con mis criterios compara estas opciones OPCIONES en una tabla. Marca qué dato es seguro, cuál supones y cuál debo averiguar. No escojas por mí.",
        "Verificaste el precio y la condición que más pesan en la fuente.",
      ),
      premium("Pide el argumento contrario", "Ver lo que no querías ver antes de decidir.", [
        "Defender la otra opción.",
        "Qué pasa si sale mal.",
        "Si se puede deshacer.",
      ]),
      premium("Organiza tu semana", "Menú, pagos y pendientes en una sola vista.", [
        "El pedido semanal.",
        "Recordatorios.",
        "Qué no delegar.",
      ]),
    ],
  ),
  camino(
    {
      slug: "que-la-ia-te-recomiende",
      grupo: VIDA,
      titulo: "Que la IA recomiende tu negocio",
      trayecto: "De no aparecer a tener información clara en todas partes",
      enfoque: "Mira qué responden hoy las IA, ordena tu información pública y revisa de nuevo.",
      paraQuien: "Para negocios locales y servicios.",
      necesitas: "Los datos de tu negocio y un chat de IA con búsqueda. Nadie puede garantizar que te recomienden.",
      ejemplo: "La óptica de don Fabio no sale cuando preguntan por ópticas de su barrio. Es un caso inventado.",
    },
    [
      conPrompt(
        "rn1-hoy",
        "Mira qué dicen hoy",
        "Una foto de lo que responden sobre tu categoría y tu negocio.",
        "Busca en internet y recomiéndame CATEGORÍA en ZONA. Dime por qué elegiste cada uno y de qué página sacaste el dato.",
        "Anotaste quién sale, con qué fuentes y la fecha.",
        ["Pregunta también por el nombre de tu negocio.", "Repite en otra IA."],
      ),
      conLista(
        "Ordena tu información",
        "Los mismos datos correctos en tu perfil de Google, tu web y tus redes.",
        [
          "Crea o reclama tu perfil de empresa en Google, que es gratis.",
          "Pon nombre, dirección, horario y teléfono iguales en todas partes.",
          "Describe lo que vendes con las palabras que usa tu cliente.",
          "Corrige lo que las fuentes del paso 1 tengan mal.",
        ],
        "Alguien puede saber qué haces, dónde y a qué hora sin escribirte.",
      ),
      premium("Reseñas reales", "Pedir opiniones a clientes de verdad y responderlas.", [
        "El mensaje para pedirlas.",
        "Responder una mala.",
        "Nunca escribirlas tú.",
      ]),
      premium("Páginas que responden preguntas", "Tus preguntas frecuentes publicadas y claras.", [
        "Sacarlas de lo que ya te preguntan.",
        "Escribirlas sin adornos.",
        "Volver a medir en un mes.",
      ]),
    ],
  ),
];
