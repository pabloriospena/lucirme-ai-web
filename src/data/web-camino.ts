// Camino Web, 7 pasos. Fuente: Notion, Camino completo. Web, tu página publicada, 7 pasos (9 dic 2026).
// Pablo pidió publicar el contenido completo el 11 dic 2026. El Paso 2 es el laboratorio Textos de tu página, que se
// construye en la tarea de laboratorios: hasta entonces la página avisa que abre pronto.
// Fuera por ahora, porque todavía no existen: la Revisión asíncrona de 19 USD del Paso 5 y la suscripción del Paso 7.
// Los pasos de Google AI Studio salen de su documentación oficial leída el 9 dic 2026. Los nombres de botones cambian.
// Ejemplo inventado y marcado.
import type { PasoGuiadoDatos } from "./paso-guiado.ts";

export const WEB_PORTADA = {
  promesa: "De una idea a tu página publicada con tu propia dirección, sin saber programar.",
  necesitas:
    "Cuenta de Google, cuenta gratis de GitHub y cuenta gratis de Vercel. Un dominio propio es opcional y se paga aparte.",
  ejemplo: "María da clases de yoga a domicilio y hoy todo lo maneja por WhatsApp. Es un caso inventado.",
};

export const urlPasoWeb = (n: number) => `/ruta-web/paso-${n}`;

export const PASOS_WEB: PasoGuiadoDatos[] = [
  {
    numero: 1,
    slug: "web-paso-1",
    titulo: "Tu página en cinco líneas",
    lograr: "Lo que debe decir tu página antes de tocar ninguna herramienta.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Escribe una línea para cada punto. Quién eres, qué ofreces, para quién, una prueba real y qué debe hacer quien la visita.",
          "Si no tienes prueba real todavía, escribe cómo trabajas en vez de inventar un testimonio.",
          "Decide la única acción. Escribirte por WhatsApp, agendar o dejar el correo.",
        ],
      },
    ],
    ejemplo:
      "María, profesora de yoga. Clases a domicilio en Envigado. Para personas que trabajan sentadas todo el día. Doy clases desde 2019. Agenda tu primera clase por WhatsApp.",
    comprobacion: "Alguien que no te conoce entiende qué ofreces leyendo solo esas cinco líneas.",
  },
  {
    numero: 2,
    slug: "web-paso-2",
    titulo: "Laboratorio Textos de tu página",
    lograr: "Todos los textos de tu página listos, a partir de tus cinco líneas.",
    laboratorio: "Textos de tu página",
    secciones: [
      {
        titulo: "Cómo funciona",
        parrafos: [
          "Pegas tus cinco líneas y salen el título, el subtítulo, tres beneficios, cómo funciona en tres pasos, la sección sobre ti, preguntas frecuentes y el texto del botón.",
          "No inventa testimonios ni cifras. Descargas el resultado en un archivo .md.",
        ],
      },
    ],
  },
  {
    numero: 3,
    slug: "web-paso-3",
    titulo: "Crea la página con Google AI Studio",
    lograr: "Tu página funcionando en vista previa.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Entra a aistudio.google.com con tu cuenta de Google y abre Build.",
          "En el cuadro de texto pega el prompt con tus textos del Paso 2.",
          "Espera a que se genere. A la derecha ves la vista previa.",
          "Pide cambios en el chat, uno a la vez. Por ejemplo, haz el botón más grande.",
          "Revisa la vista previa en tamaño celular.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "w3-pagina",
          texto:
            "Crea una página web de una sola página, sin llamadas a Gemini ni a ninguna API, solo HTML, estilos y estos textos. Usa solo estos textos, sin agregar testimonios, cifras ni logos que no te di. Que se vea bien en celular, con un solo botón que lleve a ENLACE. Colores COLORES y una tipografía fácil de leer.\n\nTEXTOS",
        },
      },
      {
        titulo: "Por qué sin llamadas a Gemini",
        parrafos: [
          "Una página que solo muestra texto no necesita IA para funcionar, y así la puedes publicar gratis en Vercel sin configurar claves.",
        ],
      },
    ],
    comprobacion: "El botón abre el enlace correcto y no aparece nada que no escribiste.",
  },
  {
    numero: 4,
    slug: "web-paso-4",
    titulo: "Guárdala en GitHub",
    lograr: "El código de tu página guardado en un repositorio tuyo.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Crea una cuenta gratis en github.com si no tienes.",
          "En Google AI Studio abre Settings y la pestaña GitHub.",
          "Conecta tu cuenta y crea un repositorio nuevo con el nombre de tu página.",
          "Envía los cambios al repositorio.",
          "Abre github.com y comprueba que están los archivos.",
        ],
      },
      {
        titulo: "Otra opción",
        parrafos: ["Descarga el ZIP desde AI Studio y súbelo a un repositorio nuevo en GitHub con Add file y Upload files."],
      },
    ],
  },
  {
    numero: 5,
    slug: "web-paso-5",
    titulo: "Publícala en Vercel",
    lograr: "Tu página en internet con una dirección que puedes compartir.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Entra a vercel.com y crea una cuenta gratis con tu GitHub.",
          "Toca Add New y Project.",
          "Elige tu repositorio y toca Import.",
          "Deja la configuración como viene y toca Deploy.",
          "Al terminar, abre la dirección que termina en vercel.app.",
          "Ábrela en tu celular y en el de otra persona.",
        ],
      },
      {
        titulo: "Si falla",
        parrafos: [
          "Copia el error que muestra Vercel, pégalo en el chat de AI Studio con la frase Corrige este error para publicar en Vercel, envía los cambios a GitHub y Vercel vuelve a publicar solo.",
        ],
      },
      {
        titulo: "Logro",
        parrafos: ["Tu página está publicada."],
      },
    ],
  },
  {
    numero: 6,
    slug: "web-paso-6",
    titulo: "Tu propia dirección",
    lograr: "Tu página en tudominio.com.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Compra un dominio en el proveedor que prefieras. Tiene costo anual.",
          "En Vercel abre tu proyecto, Settings y Domains.",
          "Escribe tu dominio y toca Add.",
          "Copia los registros que Vercel te muestra en la configuración de DNS de tu proveedor.",
          "Espera a que Vercel marque el dominio como válido. Puede tardar unas horas.",
        ],
      },
    ],
  },
  {
    numero: 7,
    slug: "web-paso-7",
    titulo: "Que te lleguen los contactos y medir visitas",
    lograr: "Saber cuánta gente entra y recibir los contactos.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Si tu acción es WhatsApp, usa un enlace wa.me con un mensaje ya escrito, por ejemplo Hola María, quiero agendar mi primera clase.",
          "Si tu acción es dejar el correo, crea un formulario gratis en MailerLite o Google Forms y pídele a AI Studio que lo inserte.",
          "En Vercel abre tu proyecto, pestaña Analytics, y actívalo para ver visitas.",
          "Pon el enlace de tu página en tu bio con un UTM por red, por ejemplo tudominio.com?utm_source=instagram.",
          "Revisa las visitas una vez por semana.",
        ],
      },
      {
        titulo: "Lista de revisión antes de publicar",
        lista: [
          "Se ve bien en celular.",
          "El botón funciona.",
          "No hay datos inventados.",
          "Tiene tu contacto real.",
        ],
      },
    ],
  },
];

export const pasoWeb = (n: number) => PASOS_WEB.find((p) => p.numero === n);
