// Rituales de fin de año, pedido por Pablo el 26 dic 2026. La persona elige los que va a hacer, suma los suyos y
// va marcando. Hay dos grupos, de siempre y espirituales. Es gratis siempre, sin cuenta, y se guarda solo en el navegador (30 dic 2026).
import { limpiar } from "./estado.ts";

/** El 31 del que se habla hoy. Los primeros cinco días de enero todavía es el que acaba de pasar. */
export const el31 = (hoy: string) => `${Number(hoy.slice(0, 4)) - (hoy.slice(5) <= "01-05" ? 1 : 0)}-12-31`;
export const MAX_RITUALES = 40;

/** `para` dice de una para qué es, corto, porque se ve en la lista y viaja en lo que se comparte. */
export interface Ritual { id: string; nombre: string; para: string; cuidado?: string; espiritual?: true }
/** Cómo se hace cada uno del catálogo. Los que añade la persona no tienen receta. */
export interface Receta { necesitas: string[]; pasos: string[] }
export interface MiRitual { id: string; nombre: string; hecho: boolean }

// La lista de product, en el prototipo y en Notion (26 dic 2026). Para cambiarla basta editar estas líneas. El id no se
// cambia, con él se reconoce lo ya elegido.
export const RITUALES: Ritual[] = [
  { id: "uvas", nombre: "Comer las doce uvas", para: "Para la suerte", cuidado: "Sin afán. A los niños se les dan cortadas a lo largo." },
  { id: "amarillos", nombre: "Ropa interior amarilla", para: "Para la prosperidad" },
  { id: "rojos", nombre: "Ropa interior roja", para: "Para el amor" },
  { id: "lentejas", nombre: "Lentejas en el bolsillo", para: "Para la abundancia", cuidado: "Las lentejas crudas, lejos de niños pequeños." },
  { id: "maleta", nombre: "Dar la vuelta con la maleta", para: "Para viajar", cuidado: "Sal en compañía y lejos de la pólvora." },
  { id: "mesa", nombre: "Meterte debajo de la mesa", para: "Para la pareja" },
  { id: "viejo", nombre: "Quemar el año viejo", para: "Para cerrar ciclos", cuidado: "Solo donde esté permitido, sin pólvora y lejos de casas y cables." },
  { id: "papas", nombre: "Las tres papas bajo la cama", para: "Para jugar a adivinar tu año", cuidado: "Usa el cuchillo con calma y no comas las que estuvieron bajo la cama." },
  { id: "billete", nombre: "Un billete en el zapato", para: "Para el dinero" },
  { id: "abrazo", nombre: "Abrazar a los tuyos a medianoche", para: "Para la unión" },
  { id: "estrenar", nombre: "Estrenar una prenda", para: "Para un nuevo comienzo" },
  { id: "casa", nombre: "Limpiar y ordenar la casa", para: "Para hacer espacio a lo nuevo" },
  { id: "sahumerio", nombre: "Sahumar la casa", para: "Para limpiar la energía", cuidado: "Ventana abierta, un plato que no se queme y sin dejarlo solo. Con bebés, mascotas o asma, mejor sin humo.", espiritual: true },
  { id: "incienso", nombre: "Encender incienso o palo santo", para: "Para armonizar tu espacio", cuidado: "Con aire circulando, lejos de cortinas y apagado al salir. El humo puede hacerles daño a las mascotas.", espiritual: true },
  { id: "vela", nombre: "Encender una vela con tu intención", para: "Para la calma o la abundancia", cuidado: "En un lugar firme y apagada antes de salir o dormir.", espiritual: true },
  { id: "bano", nombre: "Darte un baño de hierbas", para: "Para renovar tu energía", cuidado: "Con agua tibia. Es solo para la piel, no se toma.", espiritual: true },
  { id: "sal", nombre: "Poner sal en las esquinas", para: "Para proteger la casa", cuidado: "Lejos de niños y mascotas.", espiritual: true },
  { id: "laurel", nombre: "Escribir un deseo en una hoja de laurel", para: "Para la abundancia", espiritual: true },
  { id: "ventanas", nombre: "Abrir puertas y ventanas a medianoche", para: "Para que entre lo nuevo", cuidado: "Con niños y mascotas a la vista.", espiritual: true },
  { id: "meditar", nombre: "Meditar u orar antes de medianoche", para: "Para cerrar en calma", espiritual: true },
  { id: "intencion", nombre: "Decir en voz alta tu intención", para: "Para darle rumbo al año", espiritual: true },
  { id: "soltar", nombre: "Escribir lo que quieres soltar", para: "Para quitarte un peso", espiritual: true },
  { id: "gracias", nombre: "Dar las gracias por el año", para: "Para cerrar con gratitud", espiritual: true },
  { id: "carta", nombre: "Escribirte una carta para el próximo diciembre", para: "Para no olvidar tus sueños", espiritual: true },
  { id: "mapa", nombre: "Hacer tu mapa de sueños", para: "Para visualizar lo que quieres", espiritual: true },
];

// Las recetas, pedidas por Pablo el 27 dic 2026. Escritas para la app a partir de las costumbres de fin de año.
export const RECETAS: Record<string, Receta> = {
  uvas: {
    necesitas: ["12 uvas por persona, lavadas", "Un vaso o plato pequeño para cada quien"],
    pasos: ["Deja las uvas servidas antes de las 12.", "Piensa 12 deseos, uno para cada mes.", "Con cada campanada come una uva y pide un deseo.", "Si no alcanzas, termina con calma después de las campanadas."],
  },
  amarillos: {
    necesitas: ["Una prenda interior amarilla, ojalá nueva"],
    pasos: ["Lávala antes de usarla.", "Póntela el 31 antes de la medianoche.", "Al ponértela, piensa en qué quieres prosperar este año."],
  },
  rojos: {
    necesitas: ["Una prenda interior roja, ojalá nueva"],
    pasos: ["Lávala antes de usarla.", "Póntela el 31 antes de la medianoche.", "Piensa en el amor que quieres, propio o en pareja."],
  },
  lentejas: {
    necesitas: ["Un puñado de lentejas crudas", "Una bolsita de tela o un papel doblado"],
    pasos: ["Arma la bolsita la tarde del 31.", "Antes de la medianoche guárdala en un bolsillo.", "A las 12 tócala y pide que no falte la abundancia.", "Guárdala en la billetera o en la cocina durante el año."],
  },
  maleta: {
    necesitas: ["Una maleta, puede estar vacía", "Alguien que te acompañe"],
    pasos: ["Deja la maleta lista junto a la puerta.", "A las 12 sal con ella.", "Da la vuelta a la cuadra o al menos hasta la esquina.", "Mientras caminas, nombra los lugares que quieres conocer."],
  },
  mesa: {
    necesitas: ["Una mesa firme", "Unos minutos antes de las 12"],
    pasos: ["Despeja el espacio debajo de la mesa.", "Poco antes de la medianoche métete debajo.", "Quédate ahí mientras suenan las campanadas y pide tu deseo.", "Sal despacio, con cuidado de no golpearte la cabeza."],
  },
  viejo: {
    necesitas: ["Un muñeco hecho con ropa vieja y papel, o una hoja con lo que dejas atrás", "Un lugar abierto donde quemar esté permitido", "Agua o arena a la mano"],
    pasos: ["Arma el muñeco en la tarde, sin pólvora ni plásticos.", "Ponle un papel con lo que quieres dejar en este año.", "A las 12, un adulto lo enciende a distancia de todos.", "No lo dejes solo y apaga bien las brasas al final."],
  },
  papas: {
    necesitas: ["Tres papas", "Un cuchillo"],
    pasos: ["Pela una por completo, pela otra a la mitad y deja la tercera con cáscara.", "Ponlas debajo de la cama antes de las 12.", "Después de las campanadas saca una sin mirar.", "Sin cáscara anuncia un año apretado, a medias un año normal y entera un año con abundancia.", "Recógelas al otro día para que no se dañen."],
  },
  billete: {
    necesitas: ["Un billete limpio, del valor que quieras"],
    pasos: ["Dóblalo con las manos limpias.", "Antes de las 12 ponlo dentro de tu zapato.", "Recibe el año con él puesto.", "Luego guárdalo en la billetera como tu billete de la suerte."],
  },
  abrazo: {
    necesitas: ["Las personas que quieres, cerca o al teléfono"],
    pasos: ["Antes de las 12 deja a un lado lo que estés haciendo.", "A medianoche abraza a quienes estén contigo, uno por uno.", "Dile a cada quien algo que agradeces.", "Si alguien está lejos, llámalo o mándale un audio."],
  },
  estrenar: {
    necesitas: ["Una prenda que no hayas usado"],
    pasos: ["Elige la prenda antes del 31.", "Lávala si la tela lo pide.", "Póntela para recibir la medianoche."],
  },
  casa: {
    necesitas: ["Bolsas o cajas", "Trapo, escoba y lo de limpiar"],
    pasos: ["Separa lo que ya no usas en donar, reciclar y botar.", "Ordena un espacio a la vez, sin querer hacerlo todo de golpe.", "Barre desde adentro hacia la puerta.", "Saca las bolsas antes de la medianoche."],
  },
  sahumerio: {
    necesitas: ["Hierbas secas como romero, laurel o palo de canela", "Carbón para sahumerio", "Un recipiente de barro o metal resistente al calor"],
    pasos: ["Abre puertas y ventanas.", "Enciende el carbón dentro del recipiente y espera a que esté rojo.", "Pon encima un poco de hierbas.", "Recorre la casa despacio, desde el fondo hasta la puerta, con tu intención en mente.", "Deja apagar el carbón en un lugar seguro y échale agua o arena."],
  },
  incienso: {
    necesitas: ["Una varita de incienso o un trozo de palo santo", "Un portaincienso o un plato de cerámica"],
    pasos: ["Abre una ventana.", "Enciende la punta, deja la llama unos segundos y sóplala.", "Pasa el humo por los espacios que más usas, sin afán.", "Déjalo en el plato y apágalo antes de salir."],
  },
  vela: {
    necesitas: ["Una vela blanca para la calma o dorada para la abundancia", "Un plato firme", "Fósforos"],
    pasos: ["Pon la vela en el plato, lejos de papeles y cortinas.", "Piensa tu intención en una frase corta.", "Enciéndela y dila en voz alta o en silencio.", "Acompáñala unos minutos y apágala antes de salir o dormir."],
  },
  bano: {
    necesitas: ["Un manojo de romero o albahaca, o pétalos de flores", "Una olla con agua"],
    pasos: ["Pon a hervir el agua y añade las hierbas.", "Apaga, tapa y deja reposar unos 15 minutos.", "Cuela y espera a que quede tibia.", "Después de tu ducha, échatela despacio sobre el cuerpo.", "Si tienes piel sensible, prueba primero en el brazo."],
  },
  sal: {
    necesitas: ["Sal gruesa", "Cuatro platicos o tapas"],
    pasos: ["Pon un poco de sal en cada platico.", "Ubica uno en cada esquina de la casa.", "Al ponerlos, pide protección para quienes viven ahí.", "El 1 de enero recógela y bótala, sin volver a usarla."],
  },
  laurel: {
    necesitas: ["Una hoja de laurel seca y entera", "Un marcador o lapicero"],
    pasos: ["Piensa un solo deseo, corto y claro.", "Escríbelo en la hoja con cuidado para que no se rompa.", "Sostenla un momento mientras imaginas que ya pasó.", "Guárdala en la billetera."],
  },
  ventanas: {
    necesitas: ["Unos minutos a la medianoche"],
    pasos: ["Antes de las 12 revisa que no haya nada que el viento pueda tumbar.", "A medianoche abre puertas y ventanas.", "Déjalas así unos minutos mientras saludas el año nuevo.", "Ciérralas bien antes de dormir."],
  },
  meditar: {
    necesitas: ["Un lugar tranquilo", "De 5 a 10 minutos"],
    pasos: ["Deja el celular en silencio.", "Siéntate cómodo y respira lento unas cuantas veces.", "Repasa el año, lo bueno y lo difícil, sin juzgarte.", "Termina orando o pidiendo lo que necesitas para el año que empieza."],
  },
  intencion: {
    necesitas: ["Una frase corta"],
    pasos: ["Piensa qué quieres que guíe tu año.", "Escríbela en presente, como si ya la vivieras.", "A medianoche dila en voz alta, sola o con los tuyos.", "Anótala donde la veas en enero."],
  },
  soltar: {
    necesitas: ["Una hoja", "Un lapicero"],
    pasos: ["Escribe lo que quieres dejar en este año, sin filtrarte.", "Léelo una vez.", "Rómpelo en pedazos pequeños.", "Bótalo a la basura y respira hondo."],
  },
  gracias: {
    necesitas: ["Una hoja o las notas del celular"],
    pasos: ["Escribe tres cosas buenas que te dejó el año.", "Piensa quién estuvo ahí en cada una.", "Dale las gracias, en persona o con un mensaje."],
  },
  carta: {
    necesitas: ["Una hoja", "Un sobre"],
    pasos: ["Fecha la carta para diciembre de 2027.", "Cuenta lo que quieres haber vivido, como si ya hubiera pasado.", "Guárdala en el sobre y escribe afuera cuándo abrirla.", "Pon un recordatorio en tu calendario."],
  },
  mapa: {
    necesitas: ["Una cartulina u hoja grande", "Revistas o fotos impresas", "Tijeras y pegante"],
    pasos: ["Elige de 3 a 5 cosas que quieres este año.", "Busca una imagen para cada una.", "Pégalas y escribe una palabra junto a cada imagen.", "Ponlo donde lo veas seguido."],
  },
};

/** Lo guardado en el navegador, en la forma de la app y sin repetidos. */
export const misRituales = (x: unknown): MiRitual[] => {
  const vistos = new Set<string>();
  const lista: MiRitual[] = [];
  for (const r of Array.isArray(x) ? x : []) {
    const nombre = limpiar(r?.nombre, 40);
    const id = String(r?.id ?? "");
    const llave = nombre.toLowerCase();
    if (!id || nombre.length < 2 || vistos.has(llave)) continue;
    vistos.add(llave);
    lista.push({ id, nombre, hecho: r.hecho === true });
    if (lista.length === MAX_RITUALES) break;
  }
  return lista;
};

export const hechos = (lista: MiRitual[]) => lista.filter((r) => r.hecho).length;

/** La lista con el para qué de cada uno. Los que añade la persona no lo tienen. */
export const conPara = (lista: MiRitual[]) => lista.map((r) => ({ ...r, para: RITUALES.find((c) => c.id === r.id)?.para }));

export const tituloRituales = (hoy: string) =>
  hoy > el31(hoy) ? "Así recibiste el año" : hoy === el31(hoy) ? "Hoy es 31. Marca los que vayas haciendo" : "Tus rituales para el 31";

/** Cuántos faltan. */
export const comoVanRituales = (lista: MiRitual[]) => {
  const faltan = lista.length - hechos(lista);
  if (faltan === lista.length) return "Marca cada uno cuando lo hagas";
  return !faltan ? "Lista completa" : faltan === 1 ? "Te falta uno" : `Te faltan ${faltan}`;
};

/** El texto que acompaña la imagen, cada ritual con su para qué. */
export const textoRituales = (lista: MiRitual[]) => {
  const ya = lista.filter((r) => r.hecho);
  const dichos = conPara(ya.length ? ya : lista).map((r) => (r.para ? `${r.nombre}, ${r.para.toLowerCase()}` : r.nombre));
  return `${ya.length ? `Ya hice ${ya.length} de ${lista.length} rituales de fin de año` : "Estos son mis rituales de fin de año"}. ${dichos.join(". ")}. Arma los tuyos.`;
};

// El aviso del 31 a las 6 de la tarde, con la lista.
const AVISO = "Mis rituales de fin de año";
const cuerpo = (lista: MiRitual[]) => `${lista.map((r) => r.nombre).join(", ")}.`;
const dia31 = (hoy: string) => el31(hoy).replaceAll("-", "");
export const urlAvisoRituales = (lista: MiRitual[], hoy: string) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(AVISO)}&dates=${dia31(hoy)}T180000/${dia31(hoy)}T190000&ctz=America/Bogota&details=${encodeURIComponent(cuerpo(lista))}`;
export const archivoAvisoRituales = (lista: MiRitual[], sello: string, hoy: string) => {
  const e = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Metas y propositos//ES", "BEGIN:VEVENT",
    `UID:rituales-${el31(hoy).slice(0, 4)}@metas`, `DTSTAMP:${sello}`, `DTSTART:${dia31(hoy)}T180000`, "DURATION:PT1H", `SUMMARY:${e(AVISO)}`, `DESCRIPTION:${e(cuerpo(lista))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${e(AVISO)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
};
