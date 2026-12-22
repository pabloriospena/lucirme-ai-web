// Camino Carrera profesional, 8 pasos. Fuente: Notion, Camino completo. Carrera profesional, 8 pasos corregido (9 dic 2026).
// Los Pasos 2 y 4 son las herramientas CV con IA y Prompt para buscar vacantes, que ya existen y se conservan.
// Aquí van los Pasos 1, 3, 5, 6 y 7. El Paso 8 es de pago y vive en la guía de NotebookLM. El precio sale de precios.ts.
import { entregable } from "./en-venta.ts";
import type { PasoGuiadoDatos } from "./paso-guiado.ts";

export const CARRERA_PORTADA = {
  promesa: "De tu CV actual a una búsqueda con objetivo, vacantes que encajan y entrevistas preparadas.",
  ejemplo: "Julián es contador y quiere pasar a análisis financiero. Es un caso inventado.",
};

export const urlPasoCarrera = (n: number) =>
  ({ 2: "/recursos/cv-con-ia", 4: "/recursos/job-prompt-ai", 8: entregable(SLUG_PLAN_CARRERA) ? "/camino/carrera-profesional#camino-completo" : "/recursos/guia-notebooklm#carrera" } as Record<number, string>)[n] ??
  `/camino/carrera-profesional/paso-${n}`;

export const SLUG_PLAN_CARRERA = "plan-carrera-8-semanas";

export const PASOS_CARRERA: PasoGuiadoDatos[] = [
  {
    numero: 1,
    slug: "carrera-paso-1",
    titulo: "Tu objetivo en una frase",
    lograr: "Una frase con el cargo, el tipo de empresa y la ciudad o modalidad que buscas.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Escribe qué haces hoy y qué te gustaría hacer.",
          "Pega el prompt en Claude, ChatGPT o Gemini.",
          "Elige una de las tres opciones.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "c1-objetivo",
          texto:
            "Hoy trabajo como CARGO ACTUAL y me gustaría pasar a algo relacionado con INTERÉS. Tengo AÑOS años de experiencia y vivo en CIUDAD. Propón tres objetivos de búsqueda en una frase cada uno, con cargo, tipo de empresa y modalidad, del más cercano a lo que hago hoy al más lejano. Para cada uno dime qué tan difícil es el salto, en una frase.",
        },
      },
    ],
    ejemplo: "Analista financiero junior en empresas medianas de servicios, híbrido en Medellín.",
    comprobacion: "Si tu objetivo cabe en más de un cargo muy distinto, todavía es muy amplio.",
  },
  {
    numero: 3,
    slug: "carrera-paso-3",
    titulo: "Tu perfil de LinkedIn",
    lograr: "Un titular y una sección Acerca de que dicen lo mismo que tu objetivo.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Pega tu CV nuevo y tu objetivo.",
          "Copia el titular en LinkedIn, en tu perfil, botón de editar junto a tu nombre.",
          "Copia el Acerca de en la sección del mismo nombre.",
          "En Preferencias de empleo, agrega el cargo del objetivo.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "c3-linkedin",
          texto:
            "Con mi CV y mi objetivo, escribe un titular de LinkedIn de máximo 120 caracteres con el cargo que busco y lo que mejor sé hacer, y una sección Acerca de de máximo 120 palabras en primera persona, sin frases de plantilla. Usa solo lo que está en mi CV.",
        },
      },
    ],
    comprobacion: "Un reclutador que lea solo el titular sabe qué cargo buscas.",
  },
  {
    numero: 5,
    slug: "carrera-paso-5",
    titulo: "Laboratorio Encaje con la vacante",
    lograr:
      "Para cada vacante, tu encaje de 1 a 5, lo que te falta, el mensaje para quien contrata y preguntas de entrevista, guardados en tu hoja de búsqueda.",
    laboratorio: "Encaje con la vacante",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Abre el laboratorio.",
          "Pega tu CV y el aviso de una vacante.",
          "Revisa el encaje y lo que falta.",
          "Guarda la ficha. Repite con tus 5 vacantes.",
          "Descarga tu hoja en .csv si la quieres en Google Sheets o Excel.",
        ],
      },
    ],
    ejemplo: "En 4 de las 6 vacantes de Julián piden Power BI.",
  },
  {
    numero: 6,
    slug: "carrera-paso-6",
    titulo: "El mensaje y tu red",
    lograr: "Un mensaje enviado a quien contrata o a alguien que trabaja en la empresa, para las tres vacantes con mejor encaje.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Busca en LinkedIn la empresa y mira quién trabaja en el área.",
          "Usa el mensaje del laboratorio y ajústalo con algo real de la empresa.",
          "Envíalo tú. Nunca dejes que una IA lo envíe por ti.",
          "Anota en tu hoja la fecha y cuándo vuelves a escribir, en 7 días.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "c6-mensaje",
          texto:
            "Ajusta este mensaje para PERSONA, que trabaja como CARGO en EMPRESA. Máximo tres frases, una pregunta al final y nada que suene a plantilla. No exageres mi experiencia.\n\nMENSAJE",
        },
      },
    ],
  },
  {
    numero: 7,
    slug: "carrera-paso-7",
    titulo: "Prepara la entrevista",
    lograr: "Tres historias listas y un ensayo con la IA haciendo de entrevistador.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Escribe tres historias. Un problema que resolviste, un error y qué aprendiste, y una vez que trabajaste con alguien difícil.",
          "Pega el prompt de ensayo y responde una pregunta a la vez.",
          "Lee el aviso otra vez y prepara una pregunta para ellos sobre cómo se mide el éxito en el cargo.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "c7-entrevista",
          texto:
            "Eres la persona que me va a entrevistar para CARGO en EMPRESA. Hazme una pregunta a la vez y espera mi respuesta. Después de cada una dime qué parte sonó clara y qué parte sonó genérica. Al final hazme la pregunta más difícil que harías.",
        },
      },
    ],
  },
];

export const pasoCarrera = (n: number) => PASOS_CARRERA.find((p) => p.numero === n);
