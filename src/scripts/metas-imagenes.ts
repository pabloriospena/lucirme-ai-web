// Las imágenes que se comparten en Metas y propósitos: diploma, historia con las metas y tarjeta de regalo.
import { HASTA_TEXTO, PLANES, TIPOS, type ClavePlan, type ClaveTipo } from "../lib/metas/catalogo.ts";
import { cantidad, esProposito, etapa, diasDeSemana, lunes, razon, textoAvance, veces, total, type Hito, type Item } from "../lib/metas/estado.ts";

const F = (peso: number, px: number) => `${peso} ${px}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;
const logo = new Image();
logo.src = "/logo-lucirme-ai.svg";
/** Para volver a dibujar cuando ya cargaron la tipografía y el logo. */
export const listas = () => Promise.all([document.fonts?.ready, logo.decode?.().catch(() => {})]);

function lineas(x: CanvasRenderingContext2D, texto: string, cx: number, y: number, max: number, alto: number) {
  let linea = "";
  for (const palabra of texto.split(" ")) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (x.measureText(prueba).width > max && linea) {
      x.fillText(linea, cx, y, max);
      y += alto;
      linea = palabra;
    } else linea = prueba;
  }
  x.fillText(linea, cx, y, max);
  return y + alto;
}
function lienzo(w: number, h: number, fondo: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = fondo;
  x.fillRect(0, 0, w, h);
  x.textAlign = "center";
  return [c, x];
}
function caja(x: CanvasRenderingContext2D, izq: number, arriba: number, w: number, h: number, color: string, r = 36) {
  x.fillStyle = color;
  x.beginPath();
  x.roundRect(izq, arriba, w, h, r);
  x.fill();
}
function ponerLogo(x: CanvasRenderingContext2D, cx: number, arriba: number, ancho: number) {
  if (logo.complete && logo.naturalWidth !== 0) x.drawImage(logo, cx - ancho / 2, arriba, ancho, (ancho * 464) / 1714);
}
function anillo(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, valor: number, color: string, pista: string) {
  x.lineWidth = r * 0.22;
  x.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    x.strokeStyle = i < Math.round(valor * 12) ? color : pista;
    x.beginPath();
    x.arc(cx, cy, r, ((i * 30 - 90 + 4) * Math.PI) / 180, ((i * 30 - 90 + 26) * Math.PI) / 180);
    x.stroke();
  }
}
const fechaLarga = () => new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

export function diploma(item: Item, hito: Hito, nombre: string, hoy: string) {
  const [c, x] = lienzo(1080, 1350, "#0F3D3A");
  caja(x, 60, 60, 960, 1230, "#FFFFFF");
  x.strokeStyle = "#0F766E";
  x.lineWidth = 3;
  x.beginPath();
  x.roundRect(90, 90, 900, 1170, 24);
  x.stroke();
  ponerLogo(x, 540, 140, 360);
  x.fillStyle = "#0F3D3A";
  x.font = F(800, 112);
  x.fillText("Diploma", 540, 420);
  x.fillStyle = "#EA580C";
  x.fillRect(480, 452, 120, 8);
  x.fillStyle = "#5B677A";
  x.font = F(600, 38);
  x.fillText("Se entrega a", 540, 540);
  x.fillStyle = "#0F172A";
  x.font = F(800, 80);
  let y = lineas(x, nombre || "Una persona constante", 540, 640, 820, 92);
  x.fillStyle = "#3F4B5F";
  x.font = F(600, 42);
  y = lineas(x, `porque ${hito.texto}`, 540, y + 16, 780, 56);
  x.fillStyle = "#0F766E";
  x.font = F(700, 56);
  lineas(x, item.titulo, 540, y + 30, 780, 68);
  anillo(x, 540, 1050, 62, razon(item, hoy), "#EA580C", "#E2E8F0");
  x.fillStyle = "#5B677A";
  x.font = F(600, 32);
  x.fillText(fechaLarga(), 540, 1175);
  x.fillStyle = "#0F766E";
  x.font = F(700, 34);
  x.fillText("lucirme.com", 540, 1228);
  return c;
}

/** Sin cifras por defecto: solo el estado. */
const estadoCorto = (i: Item, hoy: string, cifras: boolean) =>
  cifras ? textoAvance(i, hoy) : esProposito(i) ? veces(i.porSemana) : razon(i, hoy) >= 1 ? "Cumplida" : total(i) > 0 ? "En camino" : "Recién empieza";

/** Lo anotado de lunes a hoy, para el resumen de la semana. */
function enLaSemana(i: Item, hoy: string, cifras: boolean) {
  if (esProposito(i)) return `${diasDeSemana(i, hoy)} de ${i.porSemana} esta semana`;
  const desde = lunes(hoy);
  const n = Math.round(i.avances.filter((a) => a.dia >= desde && a.dia <= hoy).reduce((t, a) => t + a.cantidad, 0) * 100) / 100;
  if (!n) return "Esta semana arranco";
  return cifras ? `${cantidad(i, n)} esta semana` : "Avancé esta semana";
}

export function historia(items: Item[], uno: Item | undefined, nombre: string, cifras: boolean, hoy: string, semana = false) {
  const [c, x] = lienzo(1080, 1920, "#0F3D3A");
  x.fillStyle = "#FFFFFF";
  x.font = F(800, 84);
  lineas(x, semana ? "Mi semana" : uno ? (esProposito(uno) ? "Mi propósito" : "Mi meta") : "Mis metas y propósitos", 540, 180, 900, 96);
  x.fillStyle = "#99F6E4";
  x.font = F(600, 40);
  x.fillText(nombre || "Voy paso a paso", 540, 340);
  if (uno) {
    anillo(x, 540, 760, 290, razon(uno, hoy), "#FB923C", "rgba(255,255,255,.16)");
    x.fillStyle = "#FFFFFF";
    x.font = F(800, 72);
    x.fillText(esProposito(uno) ? (cifras ? `${diasDeSemana(uno, hoy)} de ${uno.porSemana}` : "En camino") : etapa(uno, hoy), 540, 795);
    x.font = F(800, 76);
    const y = lineas(x, uno.titulo, 540, 1210, 900, 90);
    x.fillStyle = "#D9F4EF";
    x.font = F(600, 44);
    lineas(x, estadoCorto(uno, hoy, cifras), 540, y + 20, 860, 58);
  } else {
    let y = 420;
    for (const i of items.slice(0, 5)) {
      caja(x, 80, y, 920, 210, "#FFFFFF", 30);
      anillo(x, 190, y + 105, 66, razon(i, hoy), TIPOS[i.tipo].color, "#E2E8F0");
      x.textAlign = "left";
      x.fillStyle = "#0F172A";
      x.font = F(700, 48);
      x.fillText(i.titulo, 300, y + 96, 660);
      x.fillStyle = "#5B677A";
      x.font = F(600, 36);
      x.fillText(semana ? enLaSemana(i, hoy, cifras) : estadoCorto(i, hoy, cifras), 300, y + 150, 660);
      x.textAlign = "center";
      y += 232;
    }
  }
  caja(x, 80, 1650, 920, 210, "#FFFFFF", 30);
  ponerLogo(x, 540, 1668, 420);
  x.fillStyle = "#0F766E";
  x.font = F(700, 40);
  x.fillText("lucirme.com", 540, 1832);
  return c;
}

/** Historia con el plan recién armado, sin cifras. Quien la comparte elige qué muestra. */
export function historiaPlan(lista: { titulo: string; tipo: ClaveTipo }[]) {
  const [c, x] = lienzo(1080, 1920, "#0F3D3A");
  x.fillStyle = "#FFFFFF";
  x.font = F(800, 92);
  lineas(x, "Mis retos para 2027", 540, 200, 900, 104);
  x.fillStyle = "#99F6E4";
  x.font = F(600, 44);
  x.fillText("Este año las voy a cumplir", 540, 410);
  const filas = lista.slice(0, lista.length > 7 ? 6 : 7);
  let y = 480;
  for (const i of filas) {
    caja(x, 80, y, 920, 140, "#FFFFFF", 30);
    caja(x, 120, y + 36, 18, 68, TIPOS[i.tipo].color, 9);
    x.textAlign = "left";
    x.fillStyle = "#0F172A";
    x.font = F(700, 48);
    x.fillText(i.titulo, 176, y + 87, 790);
    x.textAlign = "center";
    y += 160;
  }
  if (lista.length > filas.length) {
    x.fillStyle = "#D9F4EF";
    x.font = F(600, 44);
    x.fillText(`Y ${lista.length - filas.length} más`, 540, y + 40);
  }
  caja(x, 80, 1650, 920, 210, "#FFFFFF", 30);
  ponerLogo(x, 540, 1668, 420);
  x.fillStyle = "#0F766E";
  x.font = F(700, 44);
  x.fillText("lucirme.com/metas", 540, 1834);
  return c;
}

export function regalo(codigo: string, plan: ClavePlan, para: string, mensaje: string) {
  const [c, x] = lienzo(1080, 1350, "#0F3D3A");
  caja(x, 60, 60, 960, 1230, "#FFFFFF");
  ponerLogo(x, 540, 130, 360);
  x.fillStyle = "#0F3D3A";
  x.font = F(800, 88);
  let y = lineas(x, "Un regalo para tu año", 540, 400, 820, 100);
  x.fillStyle = "#EA580C";
  x.fillRect(480, y - 50, 120, 8);
  x.fillStyle = "#0F766E";
  x.font = F(700, 60);
  y = lineas(x, para ? `Para ${para}` : "Para ti", 540, y + 50, 800, 70);
  x.fillStyle = "#3F4B5F";
  x.font = F(600, 44);
  lineas(x, mensaje || "Que este año se te cumpla lo que te propongas.", 540, y + 20, 780, 60);
  x.fillStyle = "#5B677A";
  x.font = F(600, 34);
  lineas(x, `Plan ${PLANES[plan].nombre} con acceso hasta ${HASTA_TEXTO}`, 540, 990, 860, 44);
  x.fillText("Tu código es", 540, 1070);
  x.fillStyle = "#0F172A";
  x.font = "700 64px ui-monospace, Menlo, monospace";
  x.fillText(codigo, 540, 1155);
  x.fillStyle = "#0F766E";
  x.font = F(700, 36);
  x.fillText("lucirme.com/metas", 540, 1235);
  return c;
}

/** Historia para el estado de WhatsApp con los rituales y los que ya se hicieron. */
export function historiaRituales(lista: { nombre: string; hecho: boolean; para?: string }[]) {
  const [c, x] = lienzo(1080, 1920, "#0F3D3A");
  x.fillStyle = "#FFFFFF";
  x.font = F(800, 84);
  lineas(x, "Mis rituales de fin de año", 540, 170, 900, 96);
  const n = lista.filter((r) => r.hecho).length;
  x.fillStyle = "#FBBF24";
  x.font = F(700, 44);
  x.fillText(n ? `Hechos ${n} de ${lista.length}` : "Para recibir el 2027", 540, 370);
  const filas = [...lista.filter((r) => r.hecho), ...lista.filter((r) => !r.hecho)].slice(0, 14);
  const alto = Math.min(128, 1110 / filas.length);
  const letra = Math.min(40, Math.round(alto * 0.4));
  const radio = Math.min(28, alto * 0.34);
  caja(x, 80, 430, 920, alto * filas.length + 40, "#FFFFFF", 30);
  filas.forEach((r, i) => {
    const y = 450 + alto * i + alto / 2;
    x.beginPath();
    x.arc(160, y, radio, 0, Math.PI * 2);
    if (r.hecho) {
      x.fillStyle = "#0F766E";
      x.fill();
      x.strokeStyle = "#FFFFFF";
      x.lineWidth = radio * 0.24;
      x.lineCap = "round";
      x.lineJoin = "round";
      x.beginPath();
      x.moveTo(160 - radio * 0.45, y);
      x.lineTo(160 - radio * 0.1, y + radio * 0.35);
      x.lineTo(160 + radio * 0.48, y - radio * 0.32);
      x.stroke();
    } else {
      x.strokeStyle = "#94A3B8";
      x.lineWidth = 4;
      x.stroke();
    }
    // Con para qué van dos renglones, el nombre arriba.
    const sub = Math.round(letra * 0.8);
    x.textAlign = "left";
    x.fillStyle = "#0F172A";
    x.font = F(700, letra);
    x.fillText(r.nombre, 215, r.para ? y - letra * 0.12 : y + letra * 0.35, 740);
    if (r.para) {
      x.fillStyle = "#0F766E";
      x.font = F(700, sub);
      x.fillText(r.para, 215, y + sub * 1.05, 740);
    }
    x.textAlign = "center";
  });
  if (lista.length > filas.length) {
    x.fillStyle = "#D9F4EF";
    x.font = F(600, 36);
    x.fillText(`Y ${lista.length - filas.length} más`, 540, 1620);
  }
  caja(x, 80, 1650, 920, 210, "#FFFFFF", 30);
  ponerLogo(x, 540, 1668, 420);
  x.fillStyle = "#0F766E";
  x.font = F(700, 40);
  x.fillText("lucirme.com/metas", 540, 1832);
  return c;
}
