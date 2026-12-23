// Camino Imágenes y videos, 8 pasos. Fuente: Notion, Camino completo. Imágenes y videos, 8 pasos (9 dic 2026).
// Los Pasos 1 y 2 ya estaban publicados (crear-imagenes-ia y videos-con-ia). Aquí van los Pasos 3 a 8.
// Herramientas con plan gratis y límites que cambian: revisar antes de publicar. Ejemplo inventado y marcado.
import type { PasoGuiadoDatos } from "./paso-guiado.ts";

export const IMAGENES_PORTADA = {
  promesa: "De cero a publicar imágenes y videos de tu negocio hechos con IA, sin saber de diseño.",
  ejemplo:
    "Valentina vende arepas congeladas por Instagram y hoy toma las fotos con el celular sobre la mesa. En cada paso suma una pieza. Es un caso inventado.",
};

export const urlPasoImagenes = (n: number) =>
  ({ 1: "/recursos/crear-imagenes-ia", 2: "/recursos/videos-con-ia" } as Record<number, string>)[n] ?? `/camino/imagenes-y-videos/paso-${n}`;

export const PASOS_IMAGENES: PasoGuiadoDatos[] = [
  {
    numero: 3,
    slug: "imagenes-paso-3",
    titulo: "Fotos de producto que venden",
    lograr: "Tres fotos de tu producto en escenas distintas, a partir de una foto tomada con el celular.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Toma una foto de tu producto con luz de ventana, sobre una superficie lisa y sin objetos alrededor.",
          "Abre ChatGPT o la app de Gemini y adjunta la foto.",
          "Pega el prompt de escena. Cambia lo que está en mayúsculas.",
          "Pide dos escenas más cambiando solo el lugar.",
          "Compara las tres con tu producto real.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "i3-escena",
          texto:
            "Usa esta foto de mi PRODUCTO. Mantén el producto exactamente igual, con su forma, colores y etiqueta. Cambia solo el fondo por ESCENA, con luz natural de la mañana y un encuadre vertical para Instagram. Sin texto en la imagen.",
        },
      },
      {
        titulo: "Ideas de escena",
        parrafos: ["Una cocina de casa en la mañana, una mesa de desayuno familiar, una nevera abierta, un mostrador de tienda de barrio."],
      },
    ],
    ejemplo: "Valentina pasa su paquete de arepas de la mesa del comedor a una cocina con desayuno servido.",
    comprobacion:
      "La etiqueta, el color y el tamaño del producto son los reales. Si la IA cambió el producto, no uses esa imagen, porque vender algo que no es igual te trae reclamos.",
  },
  {
    numero: 4,
    slug: "imagenes-paso-4",
    titulo: "Tu estilo siempre igual",
    lograr: "Una ficha de estilo que pegas en todos tus prompts para que tus imágenes se vean de la misma marca.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Elige tres imágenes que ya te gusten, tuyas o de referencia.",
          "Pídele a la IA que describa su estilo en una ficha.",
          "Guarda la ficha en una nota.",
          "Pégala al final de cada prompt de imagen desde hoy.",
          "Si usas un personaje o una persona, adjunta siempre la misma imagen de referencia.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "i4-ficha",
          texto:
            "Describe el estilo común de estas imágenes en una ficha para reutilizar en prompts. Colores principales, tipo de luz, encuadre, fondo, textura y ambiente. Máximo 60 palabras, sin nombres de marcas ni de artistas.",
        },
      },
    ],
    comprobacion: "Genera dos imágenes distintas con la ficha. Si parecen de dos marcas, ajusta la ficha.",
  },
  {
    numero: 5,
    slug: "imagenes-paso-5",
    titulo: "Un carrusel para redes en Canva",
    lograr: "Un carrusel de 5 imágenes con un mensaje que se puede guardar.",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Pídele a la IA el texto del carrusel con el prompt.",
          "En Canva crea un diseño Publicación de Instagram tamaño vertical.",
          "Agrega 5 páginas. Una frase por página, en letra grande.",
          "Usa de fondo tus imágenes del Paso 3 con tu ficha del Paso 4.",
          "Descarga como PNG. Canva baja una imagen por página.",
        ],
      },
      {
        titulo: "El prompt",
        prompt: {
          id: "i5-carrusel",
          texto:
            "Escribe el texto de un carrusel de 5 imágenes para PÚBLICO sobre TEMA. Imagen 1 un problema que reconocen. Imágenes 2 a 4 un consejo concreto por imagen. Imagen 5 una sola acción, guardar o compartir. Máximo 15 palabras por imagen.",
        },
      },
    ],
    comprobacion: "Cada imagen se entiende sola en el celular.",
  },
  {
    numero: 6,
    slug: "imagenes-paso-6",
    titulo: "Laboratorio Guion y prompts para tu video",
    lograr: "El guion de 30 segundos en 4 bloques, el texto en pantalla y el prompt de imagen o video para cada bloque.",
    laboratorio: "Guion y prompts para tu video",
    secciones: [
      {
        titulo: "Paso a paso",
        lista: [
          "Abre el laboratorio.",
          "Escribe qué vendes, para quién, la acción final y el estilo. Pega tu ficha del Paso 4 en el estilo.",
          "Lee el guion en voz alta con cronómetro. Si pasa de 30 segundos, toca Acortar.",
          "Descarga el guion.",
        ],
      },
    ],
  },
  {
    numero: 7,
    slug: "imagenes-paso-7",
    titulo: "Tu primer video con voz",
    lograr: "Un video vertical de 20 a 30 segundos con voz, imágenes y texto en pantalla, listo para subir.",
    secciones: [
      {
        titulo: "Paso a paso, la voz",
        // TTSMaker, sección 6 de sus condiciones: uso comercial sin costo (comprobado el 23 dic 2026).
        // El plan gratis de ElevenLabs no da licencia comercial.
        parrafos: ["TTSMaker es gratis y sus condiciones permiten usar el audio en videos de tu negocio."],
        lista: [
          "Entra a ttsmaker.com/es.",
          "En Elige un idioma, deja Español.",
          "Elige una voz que suene a alguien de tu público, por ejemplo de Colombia o México. Usa siempre la misma.",
          "Pega el guion. Escribe los números como se dicen.",
          "Escribe el código de la imagen y toca Iniciar la conversión.",
          "Escucha y descarga el audio enseguida, porque se borra a los 30 minutos.",
        ],
      },
      {
        titulo: "Otras formas de poner la voz",
        parrafos: [
          "También puedes grabar tu propia voz con el celular. Si usas otra herramienta, revisa que su plan permita vender. El plan gratis de ElevenLabs no lo permite.",
        ],
      },
      {
        titulo: "Paso a paso, el montaje en CapCut o Canva",
        lista: [
          "Crea un proyecto vertical 9 por 16.",
          "Pon el audio en la línea de tiempo.",
          "Pon encima una imagen o clip por bloque del guion, en orden.",
          "Agrega el texto en pantalla de cada bloque, en letra grande y centrada.",
          "Agrega subtítulos automáticos si la herramienta los tiene y corrígelos.",
          "Exporta en 1080 por 1920.",
        ],
      },
      {
        titulo: "Antes de publicar",
        parrafos: ["Márcalo como contenido hecho con IA donde la red lo pida. No uses la voz de otra persona sin su permiso."],
      },
    ],
    comprobacion: "Míralo sin sonido y se entiende. Míralo con sonido y la voz no va más rápido que las imágenes.",
  },
  {
    numero: 8,
    slug: "imagenes-paso-8",
    titulo: "Tu mes de contenido visual",
    lograr: "Un calendario de 4 semanas con 3 piezas por semana que puedes producir con lo que aprendiste.",
    secciones: [
      {
        titulo: "El prompt",
        prompt: {
          id: "i8-calendario",
          texto:
            "Arma un calendario de 4 semanas para el Instagram de NEGOCIO, que le vende a PÚBLICO. Tres piezas por semana. Para cada una dime el formato, foto de producto, carrusel o video corto, el tema y una frase de gancho de máximo 10 palabras. Alterna formatos y no repitas temas.",
        },
      },
      {
        titulo: "Paso a paso",
        lista: [
          "Pega el prompt con tu negocio.",
          "Copia el calendario a una hoja o a tu agenda.",
          "Produce las piezas de la semana 1 con los Pasos 3, 5 y 7.",
        ],
      },
    ],
  },
];

export const pasoImagenes = (n: number) => PASOS_IMAGENES.find((p) => p.numero === n);
