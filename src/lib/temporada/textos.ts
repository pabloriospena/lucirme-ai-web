// Lo que dice cada producto de regalo o tarjeta. La estructura de la portada es la misma.
export interface TextosRegalo {
  tema: string;
  titulo: string;
  descripcion: string;
  hero: [string, string];
  entrada: (precio: string) => string;
  boton: string;
  fecha: string;
  ejemplo: { titulo: string; sub: string; frase: string; pie: string };
  pasos: (precio: string) => [string, string][];
  armar: string;
  para: [string, string];
  de: [string, string];
  mensaje: [string, string];
  cancion: string;
  /** Pregunta de la fecha. Sin ella, el campo no sale. */
  desde?: string;
  preguntas: [string, string][];
  envio: string;
}

const comunes: [string, string][] = [
  ["¿Quién puede verlo?", "Quien tenga el enlace. No sale en buscadores y no se puede adivinar."],
  ["¿Cómo suena la canción?", "Desde Spotify, YouTube, Apple Music o Deezer. Quien la recibe toca reproducir. Según su cuenta del servicio, puede oír solo un adelanto."],
  ["¿Cuánto dura el enlace?", "Un año desde el pago."],
  ["¿Hay devoluciones?", "No. El enlace queda listo apenas pagas."],
];

const familia = (quien: "mamá" | "papá", tema: string, fecha: string, frase: string): TextosRegalo => ({
  tema,
  titulo: `Tarjeta para ${quien} entre todos | LuciRMe AI`,
  descripcion: `Armen entre hermanos una tarjeta para ${quien} con fotos, canción y mensajes, y mándensela como enlace.`,
  hero: [`Una tarjeta para ${quien}`, "con un mensaje de cada hijo."],
  entrada: (p) => `Tú la armas, mandas la invitación a tus hermanos y cada uno suma su mensaje y su foto. Paga una sola persona, ${p}, sin cuenta.`,
  boton: "Armar la tarjeta",
  fecha: `Para este ${fecha}.`,
  ejemplo: { titulo: quien === "mamá" ? "Para Mamá" : "Para Papá", sub: "De Ana, Luis y Mateo", frase, pie: "▶ La canción de la casa" },
  pasos: (p) => [["Ármala", `Tu mensaje, hasta 6 fotos y una canción para ${quien}.`], ["Invita", "Mandas un enlace a tus hermanos y cada uno escribe lo suyo."], ["Entrégala", `Pagas ${p} una vez y le mandas la tarjeta por WhatsApp.`]],
  armar: "Arma la tarjeta",
  para: [`¿Cómo le dices a tu ${quien}?`, quien === "mamá" ? "Mamá, Ma, su nombre" : "Papá, Pa, su nombre"],
  de: ["¿Cómo firmas?", "Tu nombre"],
  mensaje: ["Tu mensaje", `Lo que quieres que ${quien} lea`],
  cancion: `Enlace de una canción para ${quien} (opcional)`,
  preguntas: [
    ["¿Necesito cuenta?", "No. Ni tú ni tus hermanos."],
    ["¿Quién paga?", "Una sola persona, una sola vez. Los demás solo escriben."],
    ["¿Cuántos pueden sumar mensajes?", "Hasta 12, cada uno con una foto."],
    ["¿Puedo quitar un mensaje?", "Sí. Quien armó la tarjeta puede quitar cualquiera desde Mi tarjeta."],
    ["¿Y si cierro la página?", "Vuelve en el mismo celular y toca Mi tarjeta."],
    ...comunes,
  ],
  envio: "Te armamos algo entre todos. Ábrelo aquí:",
});

export const TEXTOS = {
  "san-valentin": {
    tema: "valentin",
    titulo: "Regalo de San Valentín | LuciRMe AI",
    descripcion: "Arma un regalo para tu pareja con fotos, canción y mensaje, y mándalo como enlace.",
    hero: ["Un regalo que se abre", "con sus fotos y su canción."],
    entrada: (p) => `Escribes el mensaje, subes las fotos, pegas la canción y mandas un enlace. Es un solo pago de ${p}, sin cuenta.`,
    boton: "Armar el regalo",
    fecha: "Para este 14 de febrero.",
    ejemplo: { titulo: "Para Sofi", sub: "812 días juntos", frase: "«Todavía me acuerdo del día que te reíste tanto que se nos quemó el arroz.»", pie: "▶ La canción de los dos" },
    pasos: (p) => [["Arma", "Un mensaje, hasta 6 fotos y el enlace de su canción."], ["Míralo", "Lo ves igual que lo verá tu pareja, antes de pagar."], ["Mándalo", `Pagas ${p} una vez y envías el enlace por WhatsApp.`]],
    armar: "Arma el regalo",
    para: ["¿Para quién es?", "Su nombre o apodo"],
    de: ["¿De parte de quién?", "Tu nombre o apodo"],
    mensaje: ["Tu mensaje", "Lo que quieres que lea"],
    cancion: "Enlace de su canción (opcional)",
    desde: "¿Desde cuándo están juntos? (opcional)",
    preguntas: [["¿Necesito cuenta?", "No. Armas el regalo, pagas una vez y recibes el enlace."], ["¿Y si pierdo el enlace?", "Vuelve a esta página en el mismo celular y toca Mi regalo."], ...comunes],
    envio: "Te armé un regalo. Ábrelo aquí:",
  },
  "dia-de-la-madre": familia("mamá", "madre", "9 de mayo", "«Nadie hace el arroz con leche como tú. Lo intentamos y no sale.»"),
  "dia-del-padre": familia("papá", "padre", "20 de junio", "«Todavía manejo despacio en las curvas porque tú me enseñaste.»"),
} satisfies Record<string, TextosRegalo>;

export type ClaveRegalo = keyof typeof TEXTOS;
