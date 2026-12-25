// Camino Información y síntesis, 6 pasos. Fuente: Notion, Camino completo. Información y síntesis, 6 pasos (9 dic 2026) y
// Camino Información y síntesis. Laboratorio, guía y recursos. Los Pasos 1 y 2 existen y no se reescriben. El Paso 3 es la
// herramienta De la reunión a decisiones claras. Aquí van los Pasos 4 a 6. Ejemplo inventado y marcado.
import type { PasoGuiadoDatos } from "./paso-guiado.ts";

export const INFORMACION_PORTADA = {
  promesa: "De mucha información a una síntesis útil, con la fuente de cada dato.",
};

export const urlPasoInformacion = (n: number) =>
  ({ 1: "/recursos/guia-notebooklm", 2: "/recursos/guia-deepresearch", 3: "/recursos/reunion-claridad" } as Record<number, string>)[n] ??
  `/camino/informacion-y-sintesis/paso-${n}`;

export const PASOS_INFORMACION: PasoGuiadoDatos[] = [
  {
    numero: 4,
    slug: "informacion-paso-4",
    titulo: "Laboratorio Síntesis de fuentes",
    lograr: "Una síntesis de máximo 250 palabras con lo nuevo, lo que todavía no está claro y lo que toca hacer, con la fuente de cada punto.",
    laboratorio: "Síntesis de fuentes",
    secciones: [
      {
        titulo: "Qué te pide",
        lista: [
          "Tu tema en una línea.",
          "Para quién es la síntesis. Para ti, para tu equipo o para tu jefe.",
          "Tus fuentes, cada una con nombre y el texto pegado.",
        ],
      },
    ],
    comprobacion: "Cada punto termina con el nombre de su fuente.",
  },
  {
    numero: 5,
    slug: "informacion-paso-5",
    titulo: "Compara fuentes y encuentra contradicciones",
    lograr: "Saber en diez minutos si una fuente merece tu confianza.",
    secciones: [
      {
        titulo: "Cuatro preguntas para cada fuente",
        lista: [
          "Quién lo dice y qué gana si le crees.",
          "De dónde sale el dato, de un estudio propio o de otra noticia.",
          "De cuándo es.",
          "Otra fuente independiente dice lo mismo.",
        ],
      },
      {
        titulo: "Prompt para comparar dos fuentes",
        prompt: {
          id: "n5-comparar",
          texto:
            "Compara estas dos fuentes sobre TEMA. Dime en qué coinciden, en qué se contradicen y cuál cita el dato original. No me digas cuál es mejor, muéstrame la evidencia.",
        },
      },
      {
        titulo: "Ficha de fuente",
        prompt: {
          id: "n5-ficha",
          texto:
            "Fuente\nAutor o medio\nFecha\nDato principal\nDe dónde sale el dato\nOtra fuente que lo confirma\nLo uso o no lo uso",
        },
      },
    ],
  },
  {
    numero: 6,
    slug: "informacion-paso-6",
    titulo: "Tu radar semanal de información",
    lograr:
      "Un cuaderno de Gemini Notebook con tus fuentes de la semana y una síntesis con lo nuevo, lo que se contradice y lo que te toca hacer.",
    porque:
      "Juntas en un solo lugar lo que lees de tu tema cada semana y sales con una síntesis de una página, con fuentes, que puedes compartir con tu equipo. Toma 50 minutos la primera vez y 15 las siguientes. Necesitas una cuenta de Google, Gemini Notebook y, si quieres la versión con correo, Claude con el conector de Gmail.",
    secciones: [
      {
        titulo: "Misión 1. Elige tu tema y tus fuentes",
        parrafos: [
          "Escribe tu tema en una línea. Elige de 5 a 10 fuentes de esta semana. Artículos, informes en PDF, videos de YouTube o boletines que te llegan al correo.",
        ],
      },
      {
        titulo: "Misión 2. Arma el cuaderno",
        parrafos: ["Crea un cuaderno en Gemini Notebook con el nombre del tema y la fecha. Sube las fuentes. Pega este prompt."],
        prompt: {
          id: "n6-m2",
          texto:
            "Con estas fuentes, dime qué es nuevo esta semana sobre TEMA. Separa lo que dicen varias fuentes de lo que dice solo una. Cita la fuente de cada punto.",
        },
      },
      {
        titulo: "Misión 3. Busca las contradicciones",
        prompt: {
          id: "n6-m3",
          texto:
            "Dónde se contradicen estas fuentes. Para cada contradicción muestra qué dice cada una y cuál tiene más respaldo. Si no hay contradicciones, dilo.",
        },
      },
      {
        titulo: "Misión 4. Versión con correo, opcional",
        parrafos: ["Si recibes boletines, conecta Gmail en Claude y pega este prompt. Después pega esa lista como una fuente más en tu cuaderno."],
        prompt: {
          id: "n6-m4",
          texto:
            "Busca en mi correo los boletines de los últimos 7 días sobre TEMA. Dame una lista con el título de cada uno, la idea principal en una línea y el enlace. No respondas ni archives nada.",
        },
      },
      {
        titulo: "Misión 5. La síntesis de una página",
        prompt: {
          id: "n6-m5",
          texto:
            "Escribe una síntesis de una página para mi equipo con tres partes. Lo nuevo, lo que todavía no está claro y lo que nos toca hacer. Máximo 250 palabras y con la fuente de cada punto.",
        },
      },
      {
        titulo: "Antes de confiar",
        parrafos: [
          "Gemini Notebook responde con lo que subiste. Si una fuente es mala, la síntesis también. Prefiere la fuente original a la noticia que la cita.",
        ],
      },
      {
        titulo: "Entrega",
        parrafos: ["Marca el paso como hecho cuando tengas tu primera síntesis."],
      },
    ],
    ejemplo:
      "Santiago trabaja en una cooperativa y sigue las noticias de pagos digitales. Sube siete fuentes. Gemini Notebook le muestra que dos artículos dan cifras distintas del mismo informe. Santiago abre el informe y usa la cifra original.",
    comprobacion: "Abre dos citas y revisa que digan lo mismo que el resumen.",
  },
];

export const pasoInformacion = (n: number) => PASOS_INFORMACION.find((p) => p.numero === n);
