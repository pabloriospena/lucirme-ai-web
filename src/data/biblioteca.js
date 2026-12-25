// Biblioteca de IA aplicada de LuciRMe AI.
//
// Cómo se publica un artículo:
// 1. Pablo lo revisa y lo aprueba.
// 2. Se pone borrador en false y se escriben publicado y actualizado con la fecha real (AAAA-MM-DD).
// 3. Se ejecuta npm run sitemap y se despliega.
// Los borradores solo se ven en desarrollo. En producción responden 404 y no entran al sitemap.
//
// Reglas de redacción (Reglas LuciRMe en Notion): voz de Pablo en primera persona, tuteando.
// Solo puntos, comas, signos de admiración e interrogación. Sin comillas, dos puntos, paréntesis ni guiones largos.
// Nada de casos, cifras ni resultados inventados. Si es un ejemplo, se dice que es ilustrativo.

// Los mismos seis temas de la web (src/data/temas.ts), aprobados por Pablo el 7 dic 2026.
export const TEMAS = {
  producto: "Producto y decisiones con evidencia",
  estudiar: "Estudiar e investigar con tus documentos",
  carrera: "Carrera y empleo",
  presentar: "Presentar y comunicar",
  imagenes: "Imágenes y contenido visual",
  prompts: "Prompts para el día a día",
};

export const ARTICULOS = [
  {
    slug: "como-analizar-entrevistas-de-usuario-con-ia",
    titulo: "Cómo analizar entrevistas de usuario con IA sin que invente citas",
    descripcion:
      "Una regla para separar un resumen de un análisis cuando usas IA con tus entrevistas de usuario, y cómo comprobar que cada cita exista de verdad.",
    pregunta: "¿Cómo analizo entrevistas de usuario con IA sin que invente citas?",
    tema: "producto",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Pide una cita textual para cada tema y busca esa cita en tu nota original. Lo que no tenga cita comprobada es una hipótesis, todavía no es un hallazgo.",
    camino: "product-management",
    secciones: [
      {
        titulo: "Qué pasa cuando le pides a la IA que resuma tus entrevistas",
        parrafos: [
          "Le pasas la transcripción a Claude y te devuelve un resumen ordenado, con temas y conclusiones. Se lee bien.",
          "Un resumen te cuenta de qué se habló. Para decidir qué construir necesitas saber qué dijo la persona exactamente, y ahí el resumen se queda corto.",
        ],
      },
      {
        titulo: "La regla que uso para separar hallazgos de hipótesis",
        parrafos: [
          "Un hallazgo solo es hallazgo si tiene una cita textual de la persona entrevistada. Si no hay cita, lo llamo hipótesis.",
          "Con esa regla, cada afirmación de tu análisis cae en uno de dos grupos. Sabes cuáles puedes defender frente a tu equipo y cuáles todavía tienes que comprobar.",
        ],
      },
      {
        titulo: "Cómo pedírselo a Claude",
        parrafos: [
          "Dale la nota de la entrevista y pídele que, para cada tema, te devuelva la cita literal que lo respalda. Pídele también que marque como hipótesis todo lo que no tenga cita.",
          "Si tienes Notion conectado a Claude, puede leer la página de la entrevista directamente, sin que copies y pegues.",
        ],
      },
      {
        titulo: "Comprueba que cada cita exista de verdad",
        parrafos: [
          "Este paso no se salta. Busca cada cita en tu nota original. Si Claude inventó una, la regla no se cumplió y ese hallazgo vuelve a ser una hipótesis.",
          "Una cita que suena bien y no está en la transcripción te da una seguridad que no tienes.",
        ],
      },
      {
        titulo: "Cuántas entrevistas necesitas antes de decidir",
        parrafos: [
          "Ese número lo pones tú. Define antes de analizar cuántas personas, y de qué perfiles, tienen que respaldar una hipótesis con cita para que la des por confirmada.",
          "Una sola persona, por convincente que sea, no alcanza para decidir qué construir. Si hoy tienes una entrevista, entrevistar a más personas antes de construir es una decisión razonable. La decisión final también es tuya.",
        ],
      },
    ],
    recurso: {
      texto:
        "Mira el ejemplo resuelto con tres entrevistas y el prompt para usarlo con tu propia nota.",
      etiqueta: "Ver el ejemplo resuelto",
      href: "/ruta-product/paso-1/ejemplo-discovery",
    },
    relacionados: [
      { texto: "Camino Product Management con IA", href: "/ruta-product" },
      { texto: "Acompañamiento 1-1 para Product Managers", href: "/ruta-product" },
    ],
  },
  {
    slug: "como-estudiar-tus-documentos-con-ia",
    titulo: "Cómo estudiar tus documentos con IA y comprobar lo que responde",
    descripcion:
      "Cómo preparar un cuaderno de Gemini Notebook con tus fuentes, qué preguntarle y cómo revisar cada respuesta antes de usarla.",
    pregunta: "¿Cómo estudio mis documentos con IA sin creerle todo?",
    tema: "estudiar",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Sube solo las fuentes que vas a consultar, pregunta por una cosa a la vez y abre la referencia de cada dato antes de usarlo.",
    camino: "informacion-y-sintesis",
    secciones: [
      {
        titulo: "Empieza por las fuentes",
        parrafos: [
          "Entra a Gemini Notebook con tu cuenta de Google, crea un cuaderno y ponle el nombre de un solo tema. Un cuaderno para un proyecto o una materia responde mejor que uno donde cabe todo.",
          "Sube solo lo que de verdad vas a consultar. La herramienta responde a partir de lo que le das, así que un documento viejo o repetido también entra en la respuesta.",
        ],
      },
      {
        titulo: "Pregunta por una cosa a la vez",
        parrafos: [
          "Pedir un resumen de todo devuelve algo largo y general. Funciona mejor preguntar por una decisión, un concepto o una fecha concreta.",
          "Si son notas de una reunión, prueba con esto. Extrae solo acuerdos, responsables y fechas límite. Omite conversaciones laterales y ponlo en una tabla.",
        ],
      },
      {
        titulo: "Revisa la cita antes de usar la respuesta",
        parrafos: [
          "Gemini Notebook muestra de qué parte de tus fuentes sacó cada dato. Abre esa referencia y lee el párrafo completo, no solo la frase marcada.",
          "Puede resumir mal o juntar dos ideas distintas. Si una afirmación no aparece en tu documento, no la uses.",
        ],
      },
      {
        titulo: "Pregunta lo que no está",
        parrafos: [
          "Antes de cerrar, pídele que te diga qué temas de tu pregunta no cubren las fuentes. Así sabes qué te falta leer o a quién preguntarle.",
        ],
      },
    ],
    recurso: { texto: "La guía de Gemini Notebook tiene los pasos para crear el cuaderno y los prompts de trabajo.", etiqueta: "Ver la guía de Gemini Notebook", href: "/recursos/guia-notebooklm" },
    relacionados: [],
  },
  {
    slug: "como-pedir-una-investigacion-con-fuentes",
    titulo: "Cómo pedirle a la IA una investigación con fuentes que puedas revisar",
    descripcion:
      "Qué escribir antes de activar Deep Research y qué revisar en el informe antes de tomar una decisión con él.",
    pregunta: "¿Cómo pido una investigación con fuentes que pueda revisar?",
    tema: "estudiar",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Acota la pregunta antes de investigar, ejecuta en un chat limpio y abre la fuente de las cifras que cambiarían tu decisión.",
    camino: "informacion-y-sintesis",
    secciones: [
      {
        titulo: "Acota la pregunta antes de investigar",
        parrafos: [
          "Abre un chat normal y cuenta qué quieres saber, para qué decisión y en qué país o sector. Cuando esté claro, pídele que escriba un prompt para una investigación profunda sobre lo que están hablando.",
          "Lee ese prompt. Si falta el período, el lugar o el tipo de fuente que aceptas, agrégalo a mano.",
        ],
      },
      {
        titulo: "Ejecuta en un chat limpio",
        parrafos: [
          "Abre un chat nuevo, activa Deep Research en Gemini o la opción equivalente en ChatGPT y pega el prompt. Antes de empezar suele mostrarte un plan. Quita lo que no necesitas y agrega lo que falte.",
        ],
      },
      {
        titulo: "Abre las fuentes de lo que importa",
        parrafos: [
          "No tienes que revisar todo el informe. Escoge las cifras y afirmaciones que cambiarían tu decisión y abre la fuente de cada una.",
          "Mira quién la publicó, de qué año es y si dice lo mismo que el informe. Si no la puedes abrir o no dice eso, ese dato queda fuera.",
        ],
      },
      {
        titulo: "Separa lo comprobado de lo que falta",
        parrafos: [
          "Haz dos listas. En una van los datos que viste en la fuente. En la otra lo que todavía es una suposición. La segunda lista te dice qué validar con personas que conocen el terreno.",
        ],
      },
    ],
    recurso: { texto: "La guía de Deep Research tiene los cuatro pasos y un ejemplo de pregunta para conversar con el informe.", etiqueta: "Ver la guía de Deep Research", href: "/recursos/guia-deepresearch" },
    relacionados: [],
  },
  {
    slug: "como-adaptar-tu-hoja-de-vida-a-una-vacante",
    titulo: "Cómo adaptar tu hoja de vida a una vacante con IA sin inventar nada",
    descripcion:
      "Un orden para usar la IA con tu hoja de vida y una vacante real, cuidando que todo lo escrito lo puedas sostener en una entrevista.",
    pregunta: "¿Cómo adapto mi hoja de vida a una vacante sin inventar?",
    tema: "carrera",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Escribe primero tus hechos, compáralos con la vacante y pide que reescriba usando solo eso. Después revisa que puedas sostener cada línea en una entrevista.",
    camino: "carrera-profesional",
    secciones: [
      {
        titulo: "Reúne los hechos primero",
        parrafos: [
          "Antes de abrir la IA escribe tus cargos, fechas y lo que lograste en cada uno. Si no tienes la cifra de un logro, describe lo que cambió sin ponerle número.",
        ],
      },
      {
        titulo: "Compara con la vacante",
        parrafos: [
          "Pega la descripción de la vacante junto a tus hechos y pide una tabla con cada requisito, la experiencia tuya que lo respalda y los requisitos sin respaldo.",
          "Los requisitos sin respaldo se quedan así. Pueden servirte para decidir si aplicas o qué aprender después.",
        ],
      },
      {
        titulo: "Reescribe con una condición",
        parrafos: [
          "Pide que reordene y reescriba usando solo los hechos que entregaste. Agrega que no puede sumar cargos, herramientas, cifras ni certificados.",
        ],
      },
      {
        titulo: "Lee cada línea como si te la preguntaran",
        parrafos: [
          "Si una frase no la puedes explicar con un ejemplo, cámbiala o quítala. Revisa también las fechas y los nombres, que es fácil que se muevan al reescribir.",
          "Antes de enviar, quita datos que la vacante no necesita, como tu número de documento.",
        ],
      },
    ],
    recurso: { texto: "CV con IA te guía en cinco pasos y arma el prompt con tus datos.", etiqueta: "Abrir CV con IA", href: "/recursos/cv-con-ia" },
    relacionados: [],
  },
  {
    slug: "como-pasar-de-una-idea-a-una-presentacion-clara",
    titulo: "Cómo pasar de una idea a una presentación clara con ayuda de la IA",
    descripcion:
      "Decide la estructura antes de diseñar. Un orden de cuatro momentos para armar una presentación con IA.",
    pregunta: "¿Cómo paso de una idea a una presentación clara?",
    tema: "presentar",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Define quién te escucha y qué quieres que haga, pide la estructura, llena cada punto con tus datos y deja el diseño para el final.",
    camino: "presentaciones",
    secciones: [
      {
        titulo: "Escribe qué quieres que pase al final",
        parrafos: [
          "Antes de pensar en diapositivas, escribe quién te va a escuchar, cuánto tiempo tienes y qué quieres que hagan cuando termines. Esas tres respuestas son lo primero que le das a la IA.",
        ],
      },
      {
        titulo: "Pide la estructura",
        parrafos: [
          "Pide un arranque, máximo tres puntos y un cierre con una acción, con el tiempo de cada parte. Cambia el orden hasta que lo puedas contar en voz alta sin mirar.",
        ],
      },
      {
        titulo: "Llena cada punto con tus datos",
        parrafos: [
          "Pide máximo tres ideas por diapositiva. Los datos y ejemplos los pones tú. Si la IA propone una cifra, búscala en la fuente o quítala.",
        ],
      },
      {
        titulo: "Diseña al final y pide una revisión",
        parrafos: [
          "Define pocos colores y una imagen o gráfico por diapositiva. Después pide que te diga qué diapositiva sobra y qué frase no se entiende. Tú decides cuáles cambios aceptas.",
        ],
      },
    ],
    recurso: { texto: "La guía de presentaciones tiene los cuatro prompts listos para copiar.", etiqueta: "Ver la guía de presentaciones", href: "/recursos/presentaciones-con-ia" },
    relacionados: [],
  },
  {
    slug: "como-cambiar-una-foto-sin-que-cambie-tu-cara",
    titulo: "Cómo cambiar una foto con IA sin que cambie tu cara",
    descripcion:
      "Qué foto usar, cómo decir qué cambiar y qué conservar, y qué revisar antes de publicar el resultado.",
    pregunta: "¿Cómo cambio una foto con IA sin que cambie mi cara?",
    tema: "imagenes",
    borrador: false,
    publicado: "2026-12-07",
    actualizado: "2026-12-07",
    respuestaCorta:
      "Parte de una foto clara, escribe qué cambia y qué se queda, haz un cambio por intento y compara el resultado con la original.",
    camino: "imagenes-y-videos",
    secciones: [
      {
        titulo: "Parte de una buena foto",
        parrafos: [
          "Usa una con buena luz, el rostro claro y un fondo sencillo. Una foto borrosa obliga a la herramienta a completar lo que no ve, y ahí cambian los rasgos.",
        ],
      },
      {
        titulo: "Di qué cambia y qué se queda",
        parrafos: [
          "Escribe las dos cosas. Por ejemplo, cambia el fondo por una oficina con luz natural y conserva mi rostro, mi peinado, mi piel y mi expresión igual que en la foto.",
        ],
      },
      {
        titulo: "Un cambio por intento",
        parrafos: [
          "Primero el fondo, después la ropa, después la luz. Si algo sale mal sabes qué instrucción lo causó. Si la cara empieza a verse distinta, vuelve a la foto original en vez de seguir sobre la versión cambiada.",
        ],
      },
      {
        titulo: "Compara antes de usarla",
        parrafos: [
          "Pon la original al lado y mira ojos, boca, manos y accesorios. Ninguna instrucción garantiza el parecido, así que esa revisión la haces tú.",
          "Usa fotos tuyas o de personas que te dieron permiso.",
        ],
      },
    ],
    recurso: { texto: "Crea tu primera imagen con IA tiene tres comandos para probar con tu foto.", etiqueta: "Probar con mi foto", href: "/recursos/crear-imagenes-ia" },
    relacionados: [],
  },
];

// Minutos de lectura calculados con el texto del artículo, a 200 palabras por minuto.
export const minutosDeLectura = (a) =>
  Math.max(1, Math.ceil([a.respuestaCorta, ...a.secciones.flatMap((s) => [s.titulo, ...s.parrafos])].join(" ").split(/\s+/).length / 200));

export const publicados = () => ARTICULOS.filter((a) => !a.borrador && a.publicado);
