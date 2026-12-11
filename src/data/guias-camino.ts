// Guías gratis nuevas de los caminos, sin correo. Fuente: Notion, Contenido completo de la web por camino (9 dic 2026),
// subpáginas Camino Claude, Camino Evidencia y Camino Imágenes y videos. Pablo pidió publicarlas el 11 dic 2026.
// Las guías de Presentaciones, Información y síntesis y Carrera profesional ya están dentro de sus caminos
// (Revisión final de 10 minutos, Compara fuentes y Prepara la entrevista), por eso no se repiten aquí.
// Prompts sin probar. Las plantillas duplicables de Notion y Google Sheets las crea Pablo, aquí va el texto para copiar.
import type { Seccion } from "./paso-guiado.ts";

export interface GuiaCamino {
  slug: string;
  url: string;
  titulo: string;
  descripcion: string;
  camino: { titulo: string; url: string };
  secciones: Seccion[];
}

export const GUIAS_CAMINO: GuiaCamino[] = [
  {
    slug: "primer-conector",
    url: "/recursos/primer-conector",
    titulo: "Qué conector conectar primero",
    descripcion: "Una página para elegir tu primer conector según dónde vive tu trabajo, sin conectar todo de una vez.",
    camino: { titulo: "Camino Claude", url: "/ruta-claude" },
    secciones: [
      {
        titulo: "La idea",
        parrafos: ["El mejor primer conector es el de la herramienta que abres todos los días. No el más famoso."],
      },
      {
        titulo: "Elige por tu trabajo",
        tabla: {
          cabeceras: ["Si tu trabajo vive en", "Conecta primero", "Primer pedido para probar"],
          filas: [
            ["Correo y reuniones", "Google Calendar", "Qué día de esta semana tengo más libre"],
            ["Documentos", "Google Drive o Notion", "Resume este documento en cinco líneas"],
            ["Tareas y proyectos", "Notion o tu gestor de tareas", "Qué tareas están vencidas"],
            ["Diseño y contenido", "Canva", "Propón tres portadas para este texto"],
            ["Clientes y ventas", "Tu CRM, si tiene conector", "Qué clientes no he contactado en 30 días"],
          ],
        },
      },
      {
        titulo: "Tres reglas",
        lista: [
          "Conecta una sola herramienta por semana.",
          "Empieza pidiendo solo lectura.",
          "Antes de dejar que Claude escriba, revisa tres respuestas suyas contra la herramienta.",
        ],
      },
      {
        titulo: "Cómo saber si funcionó",
        parrafos: [
          "Si en una semana usaste ese conector al menos tres veces sin tener que pegar información a mano, funcionó. Si no lo usaste, desconéctalo y prueba otro.",
        ],
      },
      {
        titulo: "Plantilla de página de contexto",
        parrafos: ["Para copiar en un documento de Drive o una página de Notion llamada Mi contexto."],
        prompt: {
          id: "g-contexto",
          texto:
            "Quién soy y a qué me dedico\nEscribe dos líneas.\n\nA quién le sirvo\nTus clientes, tu equipo o tu jefe.\n\nEn qué estoy esta temporada\nTres proyectos o metas, en una línea cada uno.\n\nCómo me gusta que me respondan\nLargo, tono, idioma y formato.\n\nLo que nunca debes hacer\nPor ejemplo enviar correos sin mi revisión o inventar cifras.\n\nFechas que importan este mes\nEntregas, viajes, ferias o cierres.",
        },
      },
    ],
  },
  {
    slug: "grabar-entrevistas",
    url: "/recursos/grabar-entrevistas",
    titulo: "Cómo grabar y transcribir entrevistas sin perder citas",
    descripcion: "Lo mínimo para que tus conversaciones terminen en un texto del que puedas sacar citas exactas.",
    camino: { titulo: "Camino Evidencia", url: "/ruta-evidencia" },
    secciones: [
      {
        titulo: "Antes",
        parrafos: [
          "Pide permiso para grabar al comienzo y que quede grabado. Avisa para qué usarás la conversación y que no compartirás su nombre.",
        ],
      },
      {
        titulo: "Durante",
        parrafos: [
          "Graba con la herramienta de tu videollamada o con un grabador de reuniones. Algunas opciones con plan gratis son la grabación de Google Meet según tu plan, Fathom o la grabadora de tu celular.",
          "Haz preguntas sobre la última vez que pasó algo, no sobre qué haría la persona.",
        ],
      },
      {
        titulo: "Después",
        parrafos: [
          "Descarga la transcripción en texto. Revisa los nombres propios y las cifras, que es donde más se equivoca la transcripción. Quita nombres, teléfonos y correos. Guarda el archivo con la fecha y un código, por ejemplo E1, E2 y E3.",
        ],
      },
      {
        titulo: "Errores comunes",
        lista: [
          "Resumir antes de transcribir.",
          "Mezclar tu opinión con lo que dijo la persona.",
          "Guardar solo tus notas y perder la frase exacta.",
        ],
      },
      {
        titulo: "Guion corto de entrevista",
        prompt: {
          id: "g-guion-entrevista",
          texto:
            "Cuéntame la última vez que te pasó TEMA.\nQué hiciste en ese momento.\nQué fue lo más difícil.\nQué usaste para resolverlo.\nQué te hubiera gustado que pasara.\nHay algo que no te pregunté y que debería saber.",
        },
      },
      {
        titulo: "Plantilla Hallazgos para Notion",
        parrafos: [
          "Una base con cuatro propiedades. Hallazgo como título, Cita como texto, Entrevista como selección con E1, E2 y E3, y Tema como selección múltiple.",
        ],
      },
    ],
  },
  {
    slug: "voz-con-ia",
    url: "/recursos/voz-con-ia",
    titulo: "Voz con IA para tus videos",
    descripcion: "Cómo darle voz a un video sin grabarte, sin que suene a robot.",
    camino: { titulo: "Camino Imágenes y videos", url: "/camino/imagenes-y-videos" },
    secciones: [
      {
        titulo: "Lo que hace que suene natural",
        lista: [
          "Frases de menos de 12 palabras.",
          "Números escritos como se dicen.",
          "Pausas con puntos, no con comas.",
          "Una sola idea por frase.",
        ],
      },
      {
        titulo: "Elige la voz",
        parrafos: [
          "Prueba tres voces con la misma frase y quédate con la que suena a alguien de tu público. Usa la misma voz en todos tus videos para que te reconozcan.",
        ],
      },
      {
        titulo: "Cuándo sí grabar tu voz",
        parrafos: [
          "Cuando cuentas algo tuyo o das la cara por una recomendación. La voz generada sirve para explicar, tu voz sirve para convencer.",
          "No uses la voz de otra persona sin su permiso.",
        ],
      },
      {
        titulo: "Guion de 30 segundos en 4 bloques",
        prompt: {
          id: "g-guion-30",
          texto:
            "Bloque 1, de 0 a 3 segundos. El problema que tu público reconoce.\nBloque 2, de 3 a 10 segundos. Qué pasa si sigue así.\nBloque 3, de 10 a 25 segundos. Cómo se resuelve, en un paso que se ve.\nBloque 4, de 25 a 30 segundos. Una sola acción.",
        },
      },
    ],
  },
];

export const guiaCamino = (slug: string) => GUIAS_CAMINO.find((g) => g.slug === slug);
