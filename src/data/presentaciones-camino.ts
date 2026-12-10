// Camino Presentaciones, 7 pasos. Fuente: Notion, Camino completo. Presentaciones, 7 pasos (9 dic 2026, para Web v2).
// El Paso 1 ya está publicado en /recursos/presentaciones-con-ia y no se reescribe. Aquí van los Pasos 2 a 7.
// Los ejemplos son inventados y están marcados. Los precios no se escriben aquí, se leen de precios.ts en la página.
// Textos en tú y solo con puntos, comas y signos de admiración e interrogación.

export interface Prompt {
  id: string;
  texto: string;
}

export interface Tabla {
  cabeceras: string[];
  filas: string[][];
}

export interface Seccion {
  titulo?: string;
  parrafos?: string[];
  lista?: string[];
  prompt?: Prompt;
  tabla?: Tabla;
}

export type Pedido = "bot" | "curso";

export interface PasoPresentaciones {
  numero: number;
  slug: string;
  titulo: string;
  lograr: string;
  porque?: string;
  secciones: Seccion[];
  ejemplo?: string;
  comprobacion: string;
  /** Dónde se pide algo de pago al final del paso. */
  pedido?: Pedido;
  /** El laboratorio de este paso se construye en la tarea de laboratorios. Mientras tanto se avisa que abre pronto. */
  laboratorio?: string;
}

const base = "/camino/presentaciones";
export const urlPasoPresentaciones = (n: number) => (n === 1 ? "/recursos/presentaciones-con-ia" : `${base}/paso-${n}`);
export const slugPasoPresentaciones = (n: number) => (n === 1 ? "presentaciones-con-ia" : `presentaciones-paso-${n}`);

export const PRESENTACIONES_PORTADA = {
  promesa: "De ideas sueltas a una presentación clara que puedes defender.",
  ejemplo:
    "Laura coordina un equipo de servicio al cliente y tiene que pedirle a su jefe una persona más. En cada paso su presentación mejora. Es un caso inventado.",
};

export const PASOS_PRESENTACIONES: PasoPresentaciones[] = [
  {
    numero: 2,
    slug: slugPasoPresentaciones(2),
    titulo: "Tu mensaje en una frase",
    lograr: "Una frase de máximo 20 palabras que tu público debería recordar al salir.",
    porque: "Si no puedes decir tu presentación en una frase, tu público tampoco podrá.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Escribe a quién le presentas y qué quieres que haga después.",
          "Abre Claude, ChatGPT o Gemini en una conversación nueva.",
          "Pega el prompt con tus notas.",
          "Elige una de las tres frases o mezcla dos.",
          "Dila en voz alta. Si te toma más de 10 segundos, pídele que la acorte.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "p2-mensaje",
          texto:
            "Voy a presentar a PÚBLICO y quiero que después haga ACCIÓN. Estas son mis notas. Dame tres frases de máximo 20 palabras que resuman lo que mi público debería recordar. Cada frase debe decir qué gana el público, no qué hice yo.\n\nNOTAS",
        },
      },
    ],
    ejemplo: "Laura pasa de Necesitamos más gente a Con una persona más respondemos en un día lo que hoy toma cuatro.",
    comprobacion: "Cada dato de la frase está en tus notas.",
  },
  {
    numero: 3,
    slug: slugPasoPresentaciones(3),
    titulo: "La estructura y el laboratorio",
    lograr: "Una presentación de 6 a 8 diapositivas con un título que afirma algo en cada una, lista para descargar.",
    laboratorio: "Estructura de tu presentación",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Elige la estructura según tu objetivo. Pedir algo, Mostrar avance, Vender una idea, Enseñar, Dar malas noticias o Presentar resultados.",
          "Abre el laboratorio Estructura de tu presentación.",
          "Pega tus notas, tu público, tu objetivo y la estructura.",
          "Revisa las tres opciones de mensaje y elige una.",
          "Lee solo los títulos de corrido. Si cuentan la historia, sigue. Si no, edita en pantalla.",
          "Descarga el .pptx.",
        ],
      },
      {
        titulo: "Las seis estructuras",
        tabla: {
          cabeceras: ["Para", "Diapositivas en orden"],
          filas: [
            ["Pedir algo", "Situación, problema, propuesta, costo, qué necesito de ti"],
            ["Mostrar avance", "Meta, dónde vamos, qué funcionó, qué no, siguiente paso"],
            ["Vender una idea", "Para quién, su problema, cómo lo resuelve hoy, tu idea, prueba"],
            ["Enseñar", "Qué vas a poder hacer, ejemplo, pasos, error común, práctica"],
            ["Dar malas noticias", "Qué pasó, impacto, qué hicimos, qué sigue"],
            ["Presentar resultados", "Resultado, comparado con qué, por qué, qué decidimos"],
          ],
        },
      },
    ],
    comprobacion: "Ninguna diapositiva dice Falta dato. Si alguna lo dice, busca el dato o borra la diapositiva.",
    pedido: "bot",
  },
  {
    numero: 4,
    slug: slugPasoPresentaciones(4),
    titulo: "De texto a diapositivas con diseño",
    lograr: "Tu presentación con diseño en Canva o Google Slides, sin diseñar desde cero.",
    secciones: [
      {
        titulo: "Opción A, Canva",
        lista: [
          "Entra a canva.com con una cuenta gratis.",
          "Toca Subir y sube el .pptx del laboratorio. Canva lo convierte en un diseño editable.",
          "Abre el panel de Diseño y elige una plantilla de presentación. Aplícala a todas las páginas.",
          "Cambia colores y tipografía por los de tu marca o tu empresa.",
          "Reemplaza las imágenes de banco por fotos tuyas, de tu producto o de tu equipo.",
        ],
      },
      {
        titulo: "Opción B, Google Slides",
        lista: [
          "Entra a Google Drive, toca Nuevo y Subir archivo, y sube el .pptx.",
          "Ábrelo con Google Slides.",
          "En Diapositiva elige Cambiar tema y aplica uno sobrio.",
        ],
      },
      {
        titulo: "Opción C, con el conector de Canva en Claude",
        parrafos: ["Si usas Claude, conéctalo en Customize, pestaña Connectors, y pega este prompt."],
        prompt: {
          id: "p4-canva",
          texto:
            "Crea en mi Canva una presentación con esta estructura, una diapositiva por punto, título grande e ideas cortas. Diseño sobrio. Dame el enlace al terminar.\n\nESTRUCTURA",
        },
      },
      {
        titulo: "Regla de diseño",
        parrafos: ["Una idea por diapositiva, máximo 30 palabras en pantalla y el título se lee desde el fondo de la sala."],
      },
    ],
    comprobacion: "Pasa las diapositivas rápido. Si alguna no se entiende en 3 segundos, tiene demasiado texto.",
  },
  {
    numero: 5,
    slug: slugPasoPresentaciones(5),
    titulo: "Datos y gráficos sin errores",
    lograr: "Un gráfico claro por cada dato importante, verificado contra tu fuente.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Pega en la IA la tabla de datos tal como la tienes.",
          "Pide qué gráfico usar y por qué.",
          "Haz el gráfico en tu hoja de cálculo o en Canva con esos datos. No le pidas a la IA que dibuje el gráfico con números que no le diste.",
          "Escribe el título del gráfico como una conclusión.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "p5-datos",
          texto:
            "Estos son mis datos. Dime qué gráfico muestra mejor la comparación más importante, qué dato debería resaltar y un título de máximo 10 palabras que diga la conclusión. No cambies ningún número.\n\nDATOS",
        },
      },
    ],
    ejemplo:
      "Laura muestra dos barras, hoy cuatro días de respuesta y con una persona más un día. Título, Una persona más corta la espera de cuatro días a uno.",
    comprobacion: "Cada número del gráfico está en tu tabla original.",
  },
  {
    numero: 6,
    slug: slugPasoPresentaciones(6),
    titulo: "Ensaya y prepárate para las preguntas",
    lograr: "Notas para hablar en cada diapositiva y respuestas a las tres preguntas más difíciles.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Pega tu estructura final.",
          "Pide las notas del orador.",
          "Haz el ensayo con la IA haciendo de tu público.",
          "Cronómetro. Ensaya una vez completo en voz alta.",
        ],
      },
      {
        titulo: "Notas del orador",
        prompt: {
          id: "p6-notas",
          texto:
            "Para cada diapositiva escribe notas del orador de máximo 40 palabras, como se habla, no como se lee.\n\nESTRUCTURA",
        },
      },
      {
        titulo: "Ensayo con preguntas difíciles",
        prompt: {
          id: "p6-ensayo",
          texto:
            "Haz de cuenta que eres PÚBLICO y que no estás convencido. Te voy a contar mi presentación. Al final hazme las tres preguntas más difíciles, una por una, y después de cada respuesta dime si me creerías y por qué.",
        },
      },
    ],
    comprobacion: "Tienes una respuesta de dos frases para cada pregunta difícil.",
  },
  {
    numero: 7,
    slug: slugPasoPresentaciones(7),
    titulo: "Revisión final de 10 minutos",
    lograr: "Una presentación que no se nota hecha a la carrera.",
    secciones: [
      {
        titulo: "Las cinco revisiones",
        lista: [
          "Lee solo los títulos. Deben contar la historia.",
          "Busca cada cifra en tu fuente.",
          "Borra las palabras que no usarías hablando.",
          "Cambia las imágenes de banco por algo tuyo.",
          "La última diapositiva dice qué debe hacer tu público.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "p7-revision",
          texto:
            "Revisa esta presentación como alguien que no me conoce. Dime qué diapositiva sobra, qué afirmación no tiene respaldo y qué palabra suena a texto generado. No reescribas, solo señala.",
        },
      },
    ],
    comprobacion: "Tu presentación está lista.",
    pedido: "curso",
  },
];

export const pasoPresentaciones = (n: number) => PASOS_PRESENTACIONES.find((p) => p.numero === n);
