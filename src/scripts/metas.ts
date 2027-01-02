// La app de Metas y propósitos en el navegador. Con cuenta, lo guardado vive en /api/metas; sin cuenta, en este
// navegador. En vista previa sin cuenta el pago se simula aquí mismo para poder recorrer los planes.
import { dentroDeApp, esIOS } from "../lib/en-app.ts";
import { ATAJOS_DIAS, CON_PUNTOS, DESCUENTO, DIAS, HASTA, HASTA_TEXTO, HORAS, INSTAGRAM, PLANES, PROPIOS, PUNTOS_INVITADO_PAGA, REGALO, SEMANAS, TIPOS, VECES, centavosConCodigo, esCodigoDescuento, esPlan, esTipo, faltaPara2027, hayDescuento, hayRegalo, precio, precioDescuento, precioUsd, tipoDe, type ClavePlan, type ClaveTipo, type Tipo } from "../lib/metas/catalogo.ts";
import { MENSAJE_METAS, TEXTO_METAS, invitaEnMetas } from "../lib/invitacion-resultado.ts";
import { compartirInvitacion, medirInvitacion } from "./invitar-resultado.ts";
import {
  archivoCalendario, asientos, cantidad, comoVa, diasDe, diaSemana, diplomas, esProposito, estadoVacio, etapa, hechoHoy,
  diasPropuestos, esSemanal, hitosDe, ideaDe, logrados, lunes, metaSemanal, numero, operar, racha, razon, razonBarra, razonDelAno, ritmo, sumarDias, textoAvance,
  textoDias, textoNivel, total, unidad, urlGoogleCalendar, validarDatos, validarDias, validarHora, veces, type Accion, type DatosItem, type Estado, type Hito, type Item,
} from "../lib/metas/estado.ts";
import { leerEscrita } from "../lib/metas/escrita.ts";
import { MAX_RITUALES, RECETAS, RITUALES, archivoAvisoRituales, comoVanRituales, conPara, el31, hechos, misRituales, textoRituales, tituloRituales, urlAvisoRituales, type MiRitual, type Ritual } from "../lib/metas/rituales.ts";
import { diploma, historia, historiaPlan, historiaRituales, listas, regalo as tarjetaRegalo } from "./metas-imagenes.ts";

const CLAVE = "lucirme-metas";
const CLAVE_REGALO = "lucirme-metas-regalo";
const CLAVE_VISITA = "lucirme-metas-visita";
const CLAVE_FOTO = "lucirme-metas-foto";
const CLAVE_RITUALES = "lucirme-metas-rituales";
const CLAVE_RECORRIDO = "lucirme-metas-recorrido";
/** Lo armado sin cuenta, mientras la persona la crea. */
const CLAVE_PENDIENTE = "lucirme-metas-pendiente";
/** El código de descuento que la persona ya puso en este navegador. */
const CLAVE_CODIGO = "lucirme-metas-codigo";
/** El código que ya salió al compartir, hasta que se active. */
const CLAVE_GRATIS = "lucirme-metas-gratis";
const CLAVE_PEDIDO = "lucirme-metas-gratis-pedido";
/** Marca de esta visita, para saber si lo armado viene de una anterior. */
const CLAVE_AQUI = "lucirme-metas-aqui";
const APP = "/metas/mi-ano";

type Vista = "cargando" | "importar" | "nueva" | "resumen" | "calendario" | "inicio" | "detalle" | "diplomas" | "compartir" | "planes" | "regalo" | "plan" | "canjear" | "foto" | "revisar" | "rituales" | "cuenta" | "guardar";
const VISTAS: Vista[] = ["nueva", "resumen", "calendario", "inicio", "detalle", "diplomas", "compartir", "planes", "regalo", "plan", "canjear", "foto", "revisar", "rituales", "cuenta", "guardar"];
interface Borrador { tipo: ClaveTipo; titulo: string; meta: number; porSemana: number }

const raiz = document.getElementById("metas-app")!;
const MODO = raiz.dataset.modo === "cuenta" ? "cuenta" : "local";
const PREVIA = raiz.dataset.previa === "1";
// En Colombia los precios salen en pesos y se paga con Wompi. Fuera salen en dólares y se paga con Polar.
let moneda: "COP" | "USD" = raiz.dataset.moneda === "USD" ? "USD" : "COP";

let S: Estado = estadoVacio();
let autorizado = false;
/** Lo aceptado antes de pagar, distinto para el plan propio y el regalo. */
let aceptaPago = false;
let aceptaRegalo = false;
let aceptaFoto = false;
let leyendo = false;
let guardandoFoto = false;
/** Lo que falló al leer la última foto. Queda en pantalla hasta intentar otra. */
let problemaFoto = "";
/** Los tipos marcados en el primer paso. */
let E: ClaveTipo[] = [];
/** Lo leído de la foto que todavía no se guarda. */
interface DeFoto { tipo: ClaveTipo; titulo: string; meta: number; porSemana: number; escrita: boolean; usar: boolean }
let F: DeFoto[] = [];
/** Los rituales elegidos, guardados en este navegador, y lo que se está marcando al elegirlos. */
let R: MiRitual[] = [];
let eligiendo: MiRitual[] | null = null;
let ocupado = false;
let demoToast = 0;
const U = {
  vista: "cargando" as Vista,
  clase: "meta" as "meta" | "proposito",
  borradores: [] as Borrador[],
  /** Lo recién creado, para ponerlo en el calendario. */
  nuevos: [] as string[],
  id: "",
  compartirId: "",
  cifras: false,
  plan: "personal" as ClavePlan,
  esRegalo: false,
  porque: "" as "" | "diploma",
  descuento: false,
  /** Ya no quedan códigos gratis. */
  sinCupos: false,
  /** Lo armado viene de una visita anterior y sigue sin guardarse. */
  sinGuardar: false,
  codigo: "",
  para: "",
  mensaje: "",
  salto: 0,
  nombre: "",
  aviso: "",
  /** El plan se acaba de activar, y por qué camino. */
  activado: "" as "" | "gratis" | "pago",
};

const hoy = () => new Intl.DateTimeFormat("en-CA").format(new Date());
const azar = () => Math.random().toString(36).slice(2, 10);
const medir = (evento: string, props: Record<string, unknown> = {}, opciones?: Record<string, unknown>) => {
  // La medición nunca frena un botón.
  try { (window as any).posthog?.capture(evento, props, opciones); } catch {}
};
/** Para lo que se toca justo antes de salir de la página. */
const AL_SALIR = { send_instantly: true, transport: "sendBeacon" };
/** Lo que le falló a la persona. Solo el aviso de la app, nunca lo que escribió. */
const falla = (donde: string, mensaje: string) => medir("metas_error", { donde, mensaje: mensaje.slice(0, 160) });
/** Suma la medición a un enlace sin cambiar lo que hace. */
const alTocar = <T extends HTMLElement>(el: T, fn: () => void) => { el.addEventListener("click", fn); return el; };

// ---------- DOM ----------
type Hijo = Node | string | number | false | null | undefined | Hijo[];
function h(tag: string, props?: Record<string, any> | null, ...hijos: Hijo[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of (hijos as any[]).flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
function svg(tag: string, attrs: Record<string, string>, ...hijos: Node[]) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...hijos);
  return el;
}
// Anillo del año, doce tramos como los meses.
function anillo(valor: number, tam: number, color: string, texto: Hijo, sub?: string | null, pista = "color-mix(in srgb, var(--ink) 12%, transparent)") {
  const partes: Node[] = [];
  for (let i = 0; i < 12; i++) {
    const a0 = ((i * 30 - 90 + 3) * Math.PI) / 180;
    const a1 = ((i * 30 - 90 + 27) * Math.PI) / 180;
    const p = (a: number) => `${(50 + 43 * Math.cos(a)).toFixed(2)} ${(50 + 43 * Math.sin(a)).toFixed(2)}`;
    partes.push(svg("path", { d: `M${p(a0)}A43 43 0 0 1 ${p(a1)}`, fill: "none", style: `stroke:${i < Math.round(valor * 12) ? color : pista}`, "stroke-width": "10", "stroke-linecap": "round" }));
  }
  return h("div", { class: "anillo", style: `width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.2)}px` },
    svg("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, ...partes), h("b", null, texto, sub ? h("small", null, sub) : null));
}
const chulo = () => svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "3.5", "stroke-linecap": "round", "stroke-linejoin": "round" }, svg("path", { d: "M4 13l5 5L20 6" }));
const btn = (texto: string, onclick: (e: Event) => void, clase = "", extra: Record<string, unknown> = {}) => h("button", { type: "button", class: `btn ${clase}`, onclick, ...extra }, texto);
const link = (texto: string, onclick: () => void) => h("button", { type: "button", class: "link", onclick }, texto);
const enlace = (texto: string, href: string, clase = "btn", nueva = false) => h("a", { class: clase, href, ...(nueva ? { target: "_blank", rel: "noopener" } : {}) }, texto);
const chip = (texto: string, on: boolean, onclick: () => void) => h("button", { type: "button", class: "chip", "aria-pressed": String(on), onclick }, texto);
const tarjeta = (clase: string, estilo: string | null, ...hijos: Hijo[]) => h("div", { class: `card${clase ? ` ${clase}` : ""}`, style: estilo }, ...hijos);
const tinte = (i: { tipo: ClaveTipo }) => `--c:${TIPOS[i.tipo].color}`;
const campoTexto = (id: string, etiqueta: string, props: Record<string, unknown>) => [h("label", { class: "campo", for: id }, etiqueta), h("input", { type: "text", id, ...props })];

const app = h("div", { class: "app" });
const barra = h("nav", { class: "tabbar", hidden: true });
const toasts = h("div", { role: "status" });
const capa = h("div", null);
const guia = h("div", null);
raiz.append(app, barra, guia, toasts, capa);

function cerrarToast() {
  clearTimeout(demoToast);
  toasts.replaceChildren();
}
function toast(texto: string) {
  cerrarToast();
  toasts.replaceChildren(h("div", { class: "toast" }, texto));
  demoToast = window.setTimeout(cerrarToast, 3200);
}
function hoja(...hijos: Hijo[]) {
  cerrarToast();
  capa.replaceChildren(h("div", { class: "sheet-bg", onclick: (e: Event) => { if (e.target === e.currentTarget) cerrarHoja(); } },
    h("div", { class: "sheet", role: "dialog", "aria-modal": "true" }, ...hijos)));
  capa.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  dibujarRecorrido();
}
function cerrarHoja() {
  capa.replaceChildren();
  pintar();
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && capa.firstChild) cerrarHoja(); });
function confeti(n = 30) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colores = ["#0F766E", "#0D9488", "#EA580C", "#FB923C", "#99F6E4", "#0F3D3A"];
  for (let i = 0; i < n; i++) {
    const c = h("i", { class: "confetti", style: `left:${Math.random() * 100}vw;animation-delay:${Math.random() * 300}ms;background:${colores[i % 6]}` });
    raiz.append(c);
    setTimeout(() => c.remove(), 1900);
  }
}

// ---------- guardar ----------
const leerLocal = (): Estado => {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    if (x && Array.isArray(x.items)) {
      return { ...estadoVacio(), ...x, items: x.items.filter((i: any) => validarDatos(i) && Array.isArray(i.avances)).map((i: any) => ({ ...i, ...validarDatos(i) })) };
    }
  } catch {}
  return estadoVacio();
};
const guardarLocal = (e: Estado) => {
  try { localStorage.setItem(CLAVE, JSON.stringify(e)); }
  catch { toast("Este navegador no deja guardar. Lo que anotes se pierde al cerrar."); }
};

/** Los puntos de LuciRMe y el enlace para invitar. En vista previa sin cuenta son de ejemplo. */
let P: { total: number; faltanMitad: number; faltanCompleto: number; enlace: string } | null =
  MODO === "local" && PREVIA ? { total: 500, faltanMitad: 0, faltanCompleto: 400, enlace: "https://lucirme.com/metas?ref=ejemplo" } : null;

/** Lo armado que el servidor acaba de guardar porque ya hay plan. */
let porEstrenar: string[] = [];
/** Lleva a poner los recordatorios y compartir. Devuelve false si no había nada nuevo. */
function estrenar() {
  const ids = porEstrenar.filter((id) => S.items.some((i) => i.id === id));
  porEstrenar = [];
  if (!ids.length) return false;
  guardarPendiente(null);
  U.borradores = []; E = [];
  confeti(36);
  ir("calendario", { id: ids[0], nuevos: ids });
  pedirIdeasDe(ids);
  return true;
}

async function api(cuerpo?: unknown) {
  const r = await fetch("/api/metas", cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : undefined);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof d.error === "string" && d.error.includes(" ") ? d.error : "No pudimos guardar. Intenta de nuevo.");
  S = d.estado;
  autorizado = Boolean(d.autorizado);
  if (d.puntos !== undefined) P = d.puntos;
  if (Array.isArray(d.activados) && d.activados.length) porEstrenar = d.activados;
  return d as { id?: string; destino?: string };
}

/** Hace un cambio en lo guardado. Devuelve false si no se pudo. */
async function hacer(a: Accion | Record<string, unknown>): Promise<false | { id?: string }> {
  if (ocupado) return false;
  ocupado = true;
  try {
    if (MODO === "cuenta") return await api(a);
    S = operar(S, a as Accion, azar);
    guardarLocal(S);
    return {};
  } catch (e) {
    const mensaje = e instanceof Error && !(e instanceof TypeError) ? e.message : "No pudimos guardar. Revisa tu conexión.";
    falla(`guardar-${(a as any).accion}`, mensaje);
    toast(mensaje);
    return false;
  } finally {
    ocupado = false;
  }
}

// ---------- navegación ----------
function direccion(vista: Vista) {
  const q = new URLSearchParams({ v: vista });
  if (vista === "detalle" && U.id) q.set("id", U.id);
  if (vista === "planes") { q.set("plan", U.plan); if (U.esRegalo) q.set("regalo", "1"); }
  return `${APP}?${q}`;
}
function ir(vista: Vista, mas: Partial<typeof U> = {}) {
  Object.assign(U, mas, { vista });
  history.pushState({ v: vista }, "", direccion(vista));
  cerrarToast();
  capa.replaceChildren();
  pintar();
  window.scrollTo(0, 0);
}
function leerDireccion() {
  const q = new URLSearchParams(location.search);
  const v = q.get("v") as Vista;
  U.vista = VISTAS.includes(v) ? v : "inicio";
  if (q.get("tipo") === "proposito") U.clase = "proposito";
  const plan = q.get("plan");
  if (esPlan(plan)) U.plan = plan;
  if (v === "planes") U.esRegalo = q.get("regalo") === "1";
  if (q.get("codigo")) U.codigo = q.get("codigo")!.slice(0, 20);
  if (v === "detalle" && q.get("id")) U.id = q.get("id")!;
  const pago = q.get("pago");
  if (pago === "codigo") ponerDescuento(false);
  U.aviso = pago === "no" ? "El pago no está disponible en este momento. Intenta más tarde."
    : pago === "codigo" ? "Ese código ya no está disponible. El precio es el normal."
    : pago === "pendiente" ? "Todavía no vemos la aprobación del pago. Recarga en un momento." : "";
  return pago;
}
window.addEventListener("popstate", () => { capa.replaceChildren(); leerDireccion(); pintar(); });

const actual = () => S.items.find((i) => i.id === U.id) ?? S.items[0];
const miNombre = () => S.nombre.trim() || "Yo";

// ---------- crear ----------
/** Una vez por visita, cuando alguien sin nada guardado empieza a armar su primera meta o propósito. */
function empezoPrimera(como: "lista" | "propia" | "foto", tipo?: ClaveTipo) {
  if (S.items.some((i) => i.mia)) return;
  try {
    if (sessionStorage.getItem("lucirme-metas-primera")) return;
    sessionStorage.setItem("lucirme-metas-primera", "1");
  } catch {}
  medir("metas_primera_iniciada", { como, ...(tipo && { clase: tipoDe(tipo).clase, tipo }) });
}

const puntos = (n: number) => h("div", { class: "dots", "aria-label": `Paso ${n} de 3`, role: "img" }, [1, 2, 3].map((i) => h("i", { class: i <= n ? "on" : "" })));

// Armar es libre. Guardar pide un plan (29 dic 2026, pedido por Pablo).
function marcar(k: ClaveTipo) {
  if (!E.includes(k)) empezoPrimera(PROPIOS.includes(k) ? "propia" : "lista", k);
  E = E.includes(k) ? E.filter((x) => x !== k) : [...E, k];
  pintar();
}

/** Los tipos de una lista armada, sin repetir. De una foto pueden venir varios del mismo. */
const tiposDe = (lista: { tipo: ClaveTipo }[]) => [...new Set(lista.map((d) => d.tipo))];
const comoBorradores = (items: DatosItem[]): Borrador[] => items.map(({ tipo, titulo, meta, porSemana }) => ({ tipo, titulo, meta, porSemana }));

function seguirCon() {
  ir("resumen", { borradores: E.flatMap((k) => {
    const t = tipoDe(k);
    const antes = U.borradores.filter((b) => b.tipo === k);
    return antes.length ? antes : [{ tipo: k, titulo: PROPIOS.includes(k) ? "" : t.nombre, meta: t.opciones?.[1][1] ?? 0, porSemana: t.semana ?? 0 }];
  }) });
}

/** Con qué días y hora queda cada uno. Se cambian después en Recordatorios. */
const conAviso = (d: Borrador): DatosItem => ({ ...d, dias: diasPropuestos(d.porSemana), hora: "070000" });

/** Sin cuenta, lo armado espera en este navegador para que no se pierda al recargar o al crear la cuenta. */
function recordarArmado(guardar = false) {
  if (MODO !== "local" || !U.borradores.length) return;
  // Lo que ya se pidió guardar no se reemplaza por algo que apenas se está mirando.
  if (!guardar && leerPendiente()?.guardar) return;
  guardarPendiente({ items: U.borradores.map(conAviso), nombre: U.nombre.trim(), autorizo: false, ms: Date.now(), guardar });
}

function nueva() {
  const seguir = btn(E.length > 1 ? `Crear ${E.length}` : "Crear", seguirCon, "main") as HTMLButtonElement;
  seguir.disabled = !E.length;
  const guiando = !S.plan;
  aqui(seguir, guiando && E.length > 0);
  return [
    link(S.items.length ? "Volver a mis metas" : "Volver al inicio", () => (S.items.length ? ir("inicio") : location.assign("/metas"))),
    guiando ? guiaPasos(1, E.length ? "Ya elegiste. Toca Crear, abajo." : "Primero crea tus metas, propósitos y rituales. Toca aquí lo que quieres.") : puntos(1),
    h("h1", null, "¿Qué quieres este año?"),
    h("button", { type: "button", class: "opt", style: "margin-bottom:12px", onclick: () => ir(F.length ? "revisar" : "foto") },
      h("span", { class: "swatch", style: "--c:#0F766E" }),
      h("span", null, h("b", null, F.length ? "Ver lo que leímos de tu foto" : "Cargar desde una foto"),
        h("small", null, F.length ? "Tienes cosas de tu lista por guardar" : "Escríbelos a mano, toma la foto y revisa"))),
    entradaRituales(),
    h("div", { class: "tabs" },
      chip("Una meta", U.clase === "meta", () => { U.clase = "meta"; pintar(); }),
      chip("Un propósito", U.clase === "proposito", () => { U.clase = "proposito"; pintar(); })),
    h("p", null, `${U.clase === "meta" ? "Algo con un número, para ver cuánto llevas." : "Algo que quieres vivir más seguido."} Puedes marcar varias, de las dos pestañas.`),
    aqui(h("div", { class: "stack" }, (Object.entries(TIPOS) as [ClaveTipo, Tipo][]).filter(([, t]) => t.clase === U.clase).map(([k, t]) =>
      h("button", { type: "button", class: "opt", "aria-pressed": String(E.includes(k)), onclick: () => marcar(k) },
        h("span", { class: "swatch", style: `--c:${t.color}` }), h("span", null, h("b", null, t.nombre), h("small", null, t.detalle))))), guiando && !E.length),
    h("div", { class: "seguir" }, seguir),
  ];
}

const listo = (d: Borrador) => (tipoDe(d.tipo).clase === "proposito" ? d.porSemana > 0 : d.meta > 0) && d.titulo.trim().length > 0;

/** La cantidad de una meta o las veces de un propósito. */
function ajustes(d: Borrador, n: number, alCambiar: () => void, conTitulo = true): Hijo[] {
  const t = tipoDe(d.tipo);
  const esProp = t.clase === "proposito";
  const titulo = (ejemplo: string) => campoTexto(`titulo-${n}`, esProp ? "Mi propósito" : "Mi meta es", {
    maxlength: "40", placeholder: ejemplo, value: d.titulo,
    oninput: (e: Event) => { d.titulo = (e.target as HTMLInputElement).value; alCambiar(); },
  });
  if (esProp) {
    return [
      conTitulo && PROPIOS.includes(d.tipo) ? titulo("Regar mis plantas") : null,
      h("label", { class: "campo" }, "Veces por semana"),
      h("div", { class: "row" }, VECES.map((v) => chip(v === 7 ? "Todos los días" : String(v), d.porSemana === v, () => { d.porSemana = v; pintar(); }))),
      h("p", { class: "muted", style: "margin:10px 0 0" }, `${veces(d.porSemana)}. ${ritmo(d)}`),
    ];
  }
  // En las metas semanales se escribe lo de una semana y se guarda lo del año.
  const factor = t.semanal ? SEMANAS : 1;
  const textoRitmo = () => (d.meta > 0 ? ritmo(d) : t.dinero ? "Elige o escribe cuánto." : "Escribe un número mayor que cero.");
  const paso = h("p", { class: "muted", style: "margin:10px 0 0" }, textoRitmo());
  const chips = t.opciones!.map(([etiqueta, v]) => chip(`${etiqueta} ${numero(v / factor)}`, d.meta === v, () => { d.meta = v; pintar(); }));
  const cifra = t.dinero ? "O escribe la cifra en pesos" : t.semanal ? `O escribe el número de ${t.unidad![1]} a la semana` : "O escribe el número";
  return [
    conTitulo && d.tipo === "propia" ? titulo("Visitar pueblos") : null,
    h("div", { class: "row", style: "margin:14px 0 0" }, chips),
    h("label", { class: "campo", for: `cifra-${n}` }, cifra),
    h("input", {
      type: "number", id: `cifra-${n}`, inputmode: "decimal", min: t.semanal ? "0.5" : "1", step: "any", value: d.meta ? Math.round((d.meta / factor) * 100) / 100 : "",
      oninput: (e: Event) => {
        d.meta = Math.max(0, Number((e.target as HTMLInputElement).value) || 0) * factor;
        paso.textContent = textoRitmo();
        chips.forEach((c, i) => c.setAttribute("aria-pressed", String(t.opciones![i][1] === d.meta)));
        alCambiar();
      },
    }),
    paso,
  ];
}

/** Cuánto es, en una línea. */
function enCorto(d: Borrador) {
  if (tipoDe(d.tipo).clase === "proposito") return veces(d.porSemana);
  if (!(d.meta > 0)) return tipoDe(d.tipo).dinero ? "¿Cuánto quieres ahorrar?" : "Escribe un número mayor que cero.";
  if (esSemanal(d)) return `${cantidad(d, metaSemanal(d))} a la semana.`;
  return `${cantidad(d, d.meta)} en el año. ${ritmo(d)}`;
}

/** Lo abierto con Ajustar. */
const abiertos = new Set<ClaveTipo>();

/** Lo recién armado, con valores ya puestos. Todo se puede ajustar, nada es obligatorio salvo el nombre de lo propio. */
function resumen() {
  const lista = U.borradores;
  const unaClase = lista.every((d) => tipoDe(d.tipo).clase === tipoDe(lista[0].tipo).clase) ? tipoDe(lista[0].tipo).clase : null;
  recordarArmado();
  return [
    link("Volver", () => ir("nueva")), S.plan ? puntos(2) : guiaPasos(2, "Ya quedó armado. Ahora toca Guardar mi plan, abajo."),
    avisoSinGuardar(),
    h("h1", null, lista.length > 1 ? "Así quedan" : unaClase === "proposito" ? "Así queda tu propósito" : "Así queda tu meta"),
    h("p", null, "Ya tiene todo para empezar. Si quieres, lo ajustas ahora o después."),
    lista.map((d, n) => {
      const linea = h("p", { style: "margin:0" }, enCorto(d));
      const cambiar = () => { linea.textContent = enCorto(d); recordarArmado(); };
      const abierto = abiertos.has(d.tipo);
      return tarjeta("tint", `--c:${TIPOS[d.tipo].color};margin-bottom:12px`,
        PROPIOS.includes(d.tipo) ? campoTexto(`titulo-${n}`, tipoDe(d.tipo).clase === "proposito" ? "¿Cuál es tu propósito?" : "¿Cuál es tu meta?", {
          maxlength: "40", placeholder: tipoDe(d.tipo).clase === "proposito" ? "Regar mis plantas" : "Visitar pueblos", value: d.titulo,
          oninput: (e: Event) => { d.titulo = (e.target as HTMLInputElement).value; recordarArmado(); },
          // Si lo que escribió es plata, pasa a ahorro en pesos.
          onchange: () => {
            if (d.tipo !== "propia" || leerEscrita(d.titulo).tipo !== "ahorro") return;
            Object.assign(d, comoEscrita(d.titulo));
            E = tiposDe(U.borradores);
            recordarArmado();
            pintar();
          },
        }) : h("h3", null, d.titulo),
        linea,
        abierto ? ajustes(d, n, cambiar, false) : null,
        link(abierto ? "Cerrar" : "Ajustar", () => { if (abierto) abiertos.delete(d.tipo); else abiertos.add(d.tipo); pintar(); }));
    }),
    MODO === "cuenta" && S.plan && !autorizado ? aviso() : null,
    h("div", { style: "margin-top:20px" }, aqui(btn(S.plan ? "Guardar" : "Guardar mi plan", crear, "main"), !S.plan)),
    // En celular la portada ya no lo dice arriba, así que se cuenta apenas la persona elige.
    ofreceGratis() ? h("p", { class: "muted", style: "margin-top:12px" }, `¡Gratis! Sígueme en Instagram, comparte y etiqueta a @lucirmeai. Primeras ${REGALO.cupos} personas, hasta ${REGALO.hastaTexto}.`) : null,
    !S.plan && lista.length === 1 ? tarjeta("", "margin-top:16px",
      h("h3", null, "¿Sumas otra?"),
      h("p", null, "Tu plan no tiene límite de metas ni propósitos, por el mismo precio."),
      btn(tipoDe(lista[0].tipo).clase === "meta" ? "Sumar un propósito" : "Sumar una meta", () => ir("nueva", { clase: tipoDe(lista[0].tipo).clase === "meta" ? "proposito" : "meta" }), "small")) : null,
  ];
}

function elegirRecordatorio(dias: number[], hora: string, cambiar: (dias: number[], hora: string) => void) {
  const elegidos = validarDias(dias);
  const alternar = (n: number) => {
    const otros = elegidos.includes(n) ? elegidos.filter((x) => x !== n) : [...elegidos, n];
    if (!otros.length) return toast("Deja al menos un día.");
    cambiar(validarDias(otros), hora);
  };
  return [
    h("label", { class: "campo" }, "Qué días"),
    h("div", { class: "dias" }, DIAS.map(([n, letra, nombre]) => h("button", {
      type: "button", class: "chip", "aria-label": nombre, "aria-pressed": String(elegidos.includes(n)), onclick: () => alternar(n),
    }, letra))),
    h("div", { class: "row" }, ATAJOS_DIAS.map(([texto, d]) => chip(texto, validarDias(d).join() === elegidos.join(), () => cambiar(validarDias(d), hora)))),
    h("label", { class: "campo" }, "A qué hora"),
    h("div", { class: "row" }, HORAS.map(([v, l]) => chip(l, hora === v, () => cambiar(elegidos, v)))),
    h("label", { class: "campo", for: "hora" }, "O escribe otra hora"),
    h("input", { type: "time", id: "hora", value: `${hora.slice(0, 2)}:${hora.slice(2, 4)}`, onchange: (e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      if (v) cambiar(elegidos, validarHora(`${v.slice(0, 2)}${v.slice(3, 5)}00`));
    } }),
  ];
}

// Sin casilla desde el 29 dic 2026 (pedido por Pablo). La línea va encima del botón y tocarlo es aceptar.
const aviso = () => h("p", { class: "legal" }, raiz.dataset.autorizacion!, " ", enlace("Política de privacidad", "/privacidad", "", true), ".");

let creando = false;
async function crear() {
  if (creando) return;
  creando = true;
  try { await crearBorradores(); } finally { creando = false; }
}
async function crearBorradores() {
  // Si ya se guardó, el botón no se queda sin respuesta.
  if (!U.borradores.length) return ir(S.items.length ? "inicio" : "nueva");
  const completo = U.borradores.every(listo);
  medir("metas_guardar_tocado", { cuantos: U.borradores.length, completo, con_cuenta: MODO === "cuenta", con_plan: Boolean(S.plan) });
  if (!completo) {
    return toast(U.borradores.some((b) => !b.titulo.trim()) ? "Ponle nombre a lo que escribes tú." : "Escribe un número mayor que cero.");
  }
  // Sin plan se pasa a la pantalla del precio. Sin cuenta, lo armado espera en el navegador mientras se crea.
  if (MODO === "local" && !S.plan) {
    recordarArmado(true);
    return ir("cuenta");
  }
  if (!S.plan) return ir("guardar");
  const nombre = U.nombre.trim();
  if (nombre !== S.nombre && !(await hacer({ accion: "nombre", nombre }))) return;
  const antes = new Set(S.items.map((i) => i.id));
  for (const d of [...U.borradores]) {
    const item = conAviso(d);
    const r = await hacer({ accion: "crear", item, autorizo: true });
    if (!r) break;
    U.borradores = U.borradores.filter((x) => x !== d);
    E = E.filter((x) => x !== d.tipo);
  }
  const nuevos = S.items.filter((i) => !antes.has(i.id));
  if (!nuevos.length) return toast("Revisa los datos.");
  guardarPendiente(null);
  ir("calendario", { id: nuevos[0].id, nuevos: nuevos.map((i) => i.id) });
  if (MODO === "cuenta") pedirIdeasDe(nuevos.map((i) => i.id));
}

/** Las ideas del año se escriben aparte para no hacer esperar. */
const pedirIdeasDe = (ids: string[]) => void (async () => { for (const id of ids) await api({ accion: "ideas", id }).catch(() => {}); })();

// ---------- crear la cuenta para guardar ----------
/** guardar: ya se tocó Guardar. Si no, apenas se está mirando cómo quedó. */
interface Pendiente { items: DatosItem[]; nombre: string; autorizo: boolean; ms: number; guardar: boolean; gratis?: boolean; pagar?: { plan: ClavePlan; usd: boolean; codigo?: boolean } }
const leerPendiente = (): Pendiente | null => {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_PENDIENTE) ?? "null");
    const items = Array.isArray(x?.items) ? (x.items.map((i: any) => {
      const v = validarDatos(i);
      if (v) return v;
      // Lo propio sin nombre y la plata sin cifra se conservan mientras se completan.
      const sinNombre = PROPIOS.includes(i?.tipo) && !String(i?.titulo ?? "").trim();
      const sinCifra = i?.meta === 0 && i?.tipo === "ahorro";
      const aMedias = x.guardar === false && (sinNombre || sinCifra) ? validarDatos({ ...i, ...(sinNombre && { titulo: "-" }), ...(sinCifra && { meta: 1 }) }) : null;
      return aMedias ? { ...aMedias, ...(sinNombre && { titulo: "" }), ...(sinCifra && { meta: 0 }) } : null;
    }).filter(Boolean) as DatosItem[]) : [];
    return items.length ? { items, nombre: String(x.nombre ?? "").slice(0, 30), autorizo: x.autorizo === true, ms: Number(x.ms) || 0, guardar: x.guardar !== false, ...(x.gratis === true && { gratis: true }),
      pagar: esPlan(x.pagar?.plan) ? { plan: x.pagar.plan, usd: x.pagar.usd === true, ...(x.pagar.codigo === true && { codigo: true }) } : undefined } : null;
  } catch { return null; }
};
const guardarPendiente = (p: Pendiente | null) => {
  try { if (p) sessionStorage.setItem(CLAVE_AQUI, "1"); } catch {}
  try { if (p) localStorage.setItem(CLAVE_PENDIENTE, JSON.stringify(p)); else localStorage.removeItem(CLAVE_PENDIENTE); }
  catch { toast("Este navegador no deja guardar. Lo que anotes se pierde al cerrar."); }
};
const descartarPendiente = () => {
  guardarPendiente(null); E = []; U.borradores = []; abiertos.clear();
  if (MODO === "cuenta" && S.borradores?.length) void hacer({ accion: "borrador", items: [] });
  ir("nueva");
};
const tarjetasPendientes = (p: Pendiente) => p.items.map((d) => tarjeta("tint", tinte(d), h("h3", null, d.titulo),
  h("p", { style: "margin:0" }, tipoDe(d.tipo).clase === "proposito" ? veces(d.porSemana) : ritmo(d))));
// ---------- guardar es de pago ----------
const urlPago = (plan: ClavePlan, usd: boolean, codigo = "") =>
  `/api/metas/pagar?plan=${plan}&acepta=1${usd ? "&moneda=usd" : ""}${codigo ? `&codigo=${encodeURIComponent(codigo)}` : ""}`;

// ---------- el código del 50% ----------
/** El descuento es solo del plan Personal para uno, en pesos. */
const conDescuento = (plan: ClavePlan, regalo = false) => U.descuento && hayDescuento() && plan === "personal" && !regalo;
/** Con el código de compartir, Pareja y Familia quedan a mitad de precio. */
const conMitad = (plan: ClavePlan, regalo = false) => plan !== "personal" && !regalo && !S.plan && hayRegalo() && Boolean(leerGratis());
const pesosDe = (plan: ClavePlan, regalo = false) => (conDescuento(plan, regalo) || conMitad(plan, regalo) ? centavosConCodigo(plan) : PLANES[plan].centavos) / 100;
const precioDe = (plan: ClavePlan, regalo = false) =>
  (conDescuento(plan, regalo) || conMitad(plan, regalo) ? `${pesosDe(plan, regalo).toLocaleString("es-CO")} COP` : precio(plan));
/** El precio en la moneda de quien mira. Los descuentos solo existen en pesos. */
const mostrado = (plan: ClavePlan, regalo = false) => (moneda === "USD" ? precioUsd(plan) : precioDe(plan, regalo));
const otraMoneda = () => link(moneda === "COP" ? "¿Pagas desde otro país? Ver en dólares" : "¿Estás en Colombia? Ver en pesos", () => { moneda = moneda === "COP" ? "USD" : "COP"; pintar(); });
/** El código que acompaña el pago en pesos, si lo hay. */
const codigoDePago = (plan: ClavePlan, regalo = false) => (conDescuento(plan, regalo) ? DESCUENTO.codigo : conMitad(plan, regalo) ? leerGratis() : "");
function ponerDescuento(si: boolean) {
  U.descuento = si;
  try { if (si) localStorage.setItem(CLAVE_CODIGO, DESCUENTO.codigo); else localStorage.removeItem(CLAVE_CODIGO); } catch {}
}
function aplicarDescuento(como: "escrito" | "enlace") {
  ponerDescuento(true);
  U.plan = "personal";
  medir("metas_codigo_aplicado", { codigo: DESCUENTO.codigo, como });
}

const avisoSinGuardar = () => (U.sinGuardar ? h("div", { class: "aviso", role: "status" }, "Tu plan sigue sin guardar.") : null);

/** Cada cosa armada con su barra en cero, para ver cómo se va a llevar antes de pagar. */
const filaPlan = (d: Borrador) => h("div", { class: "fila-plan", style: `--c:${TIPOS[d.tipo].color}` },
  h("b", null, d.titulo),
  h("div", { class: "barra", "aria-hidden": "true" }, h("i", { style: "width:0%" })),
  h("small", null, tipoDe(d.tipo).clase === "proposito" ? `0 de ${d.porSemana} esta semana`
    : esSemanal(d) ? `0 de ${cantidad(d, metaSemanal(d))} esta semana` : `0 de ${cantidad(d, d.meta)}`));

/** Lo que la persona no quiere que salga en su historia. */
const ocultas = new Set<number>();
function compartirPlan() {
  const visibles = U.borradores.filter((_, n) => !ocultas.has(n));
  const gratis = ofreceGratis() || pedidoAMedias();
  hoja(
    h("h2", { style: "margin-top:0" }, gratis ? "Comparte tu tarjeta" : "Comparte tus retos"),
    gratis ? h("div", { "data-gratis": "panel" }, bloquePanel()) : null,
    h("p", null, gratis
      ? "En tu historia etiqueta a @lucirmeai. Al volver aquí sale tu código. Las cifras no salen."
      : "Súbela a tu historia y etiqueta a @lucirmeai. Las cifras no salen."),
    gratis ? h("p", null, aqui(seguirEnInstagram("hoja"), !siguio)) : null,
    U.borradores.length > 1 ? h("div", { class: "row", style: "margin-bottom:12px" }, U.borradores.map((d, n) =>
      chip(d.titulo, !ocultas.has(n), () => { if (ocultas.has(n)) ocultas.delete(n); else ocultas.add(n); compartirPlan(); }))) : null,
    visibles.length ? panelHistoria(() => historiaPlan(visibles), !gratis, gratis && siguio)
      : h("p", { class: "aviso" }, "Deja al menos una para crear la imagen."),
    gratis ? h("p", { class: "muted", style: "font-size:13px" }, condicionesGratis()) : null,
    h("div", { class: "stack", style: "margin-top:10px" }, btn("Cerrar", cerrarHoja)));
}

/** Solo lo que sirve para una historia. Un botón grande y, donde el celular no deja compartir, guardar la imagen. */
function panelHistoria(dibujar: () => HTMLCanvasElement, conPremio = true, senalado = false) {
  const nombre = "mis-retos-2027.png";
  const imagen = bloqueImagen(dibujar, nombre, "Imagen de mis retos para 2027");
  imagen.img.classList.add("historia");
  const nota = h("p", { class: "muted", role: "status", style: "margin:10px 0 0" });
  const premio = conPremio ? h("div", { "data-gratis": "panel" }, bloquePanel()) : null;
  const enApp = dentroDeApp(navigator.userAgent);
  // En iPhone la descarga corta lo que la página esté pidiendo, y además deja la imagen en Archivos y no en Fotos.
  const enIPhone = esIOS(navigator.userAgent, navigator.maxTouchPoints);
  let conMenu = false;
  try { conMenu = Boolean(navigator.canShare?.({ files: [new File([], nombre, { type: "image/png" })] })); } catch {}
  const guardar = () => {
    const f = enApp || enIPhone ? null : imagen.archivo();
    nota.textContent = f ? "Imagen descargada. Súbela a tu historia y etiqueta a @lucirmeai."
      : "Mantén presionada la imagen para guardarla. Luego súbela a tu historia y etiqueta a @lucirmeai.";
    medir("metas_compartida", { que: "plan-armado", red: "descarga", ...(ofreceGratis() && { oferta: "gratis" }) });
    void pedirGratis("descarga");
    if (f) descargar(nombre, f);
  };
  const compartir = async () => {
    const f = imagen.archivo();
    if (!f) return;
    // Se copia la etiqueta antes de abrir el menú, para pegarla en la historia.
    navigator.clipboard?.writeText("@lucirmeai").then(() => { nota.textContent = "Copiamos @lucirmeai para que lo pegues en tu historia."; }, () => {});
    const oferta = ofreceGratis() ? { oferta: "gratis" } : {};
    try {
      const abierto = navigator.share({ files: [f] });
      // El código se pide de una vez. Algunas apps avisan que se canceló aunque la historia sí se haya subido.
      void pedirGratis("menu");
      await abierto;
      medir("metas_compartida", { que: "plan-armado", red: "menu", ...oferta });
    } catch (e) {
      const causa = (e as Error).name;
      medir("metas_compartir_fallo", { causa });
      if (causa === "AbortError") return;
      nota.textContent = "No se pudo abrir. Mantén presionada la imagen para guardarla y súbela a tu historia.";
      void pedirGratis("menu");
    }
  };
  const principal = conMenu ? btn("Compartir en mi historia", compartir, "main") : btn("Guardar la imagen", guardar, "main");
  principal.setAttribute("data-compartir", "");
  aqui(principal, senalado);
  return [
    premio,
    imagen.img,
    h("div", { class: "stack" },
      principal,
      conMenu ? btn("Guardar la imagen", guardar) : null),
    nota,
  ];
}

let miniatura = { clave: "", url: "" };
/** La historia en pequeño, para que se vea qué se va a compartir. */
function miniHistoria() {
  const visibles = U.borradores.filter((_, n) => !ocultas.has(n));
  const lista = visibles.length ? visibles : U.borradores;
  const clave = lista.map((d) => `${d.tipo} ${d.titulo}`).join("\n");
  const img = h("img", { alt: "Así se ve tu historia" }) as HTMLImageElement;
  const dibujar = () => { miniatura = { clave, url: historiaPlan(lista).toDataURL("image/png") }; img.src = miniatura.url; };
  if (miniatura.clave === clave) img.src = miniatura.url;
  else { dibujar(); listas().then(dibujar); }
  return h("button", { type: "button", class: "reto-historia", "aria-label": "Ver mi historia", onclick: () => { medir("metas_reto_abierto", { desde: "miniatura" }); compartirPlan(); } }, img);
}

// ---------- gratis por compartir ----------
/** Cada paso del recorrido gratis se mide una sola vez por visita. */
const pasosMedidos = new Set<string>();
function pasoGratis(paso: string, opciones?: Record<string, unknown>) {
  if (pasosMedidos.has(paso)) return;
  pasosMedidos.add(paso);
  medir("metas_gratis_paso", { paso, en_app: dentroDeApp(navigator.userAgent) }, opciones);
}
// Guía de todo el recorrido (31 dic 2026). En cada pantalla dice qué paso va, qué hacer y dónde tocar.
type Camino = "gratis" | "pago";
const PASOS: Record<Camino, string[]> = { gratis: ["Crea", "Guarda", "Tu código", "Entra"], pago: ["Crea", "Guarda", "Tu cuenta", "Paga"] };
/** Quien tiene el código gratis a la mano puede decidir pagar igual. */
let prefierePagar = false;
/** Tocó Seguir, así que lo que sigue es compartir. */
let siguio = false;
const caminoDe = (): Camino => (U.plan === "personal" && !prefierePagar && (ofreceGratis() || Boolean(leerGratis()) || pedidoAMedias()) ? "gratis" : "pago");
const guiaMedida = new Set<string>();
function guiaPasos(paso: number, dice: string, camino: Camino = caminoDe()) {
  const clave = `${U.vista}-${camino}-${paso}`;
  if (!guiaMedida.has(clave)) { guiaMedida.add(clave); medir("metas_guia_paso", { paso, camino, pantalla: U.vista }); }
  return h("div", { class: "guia" },
    h("ol", { class: "pasos-guia", "aria-label": "Tus pasos" }, PASOS[camino].map((t, i) =>
      h("li", { class: i + 1 < paso ? "hecho" : null, "aria-current": i + 1 === paso ? "step" : null }, h("b", null, String(i + 1)), h("span", null, t)))),
    h("p", { class: "guia-dice", "aria-live": "polite" }, dice));
}
/** Marca dónde hay que tocar ahora. */
const aqui = <T extends Element>(el: T, si = true) => { el.classList.toggle("aqui", si); return el; };

/** El código, con botón para copiarlo por si la persona vuelve desde otro navegador. */
function codigoCopiable(codigo: string) {
  const nota = h("p", { class: "muted", role: "status", style: "margin:6px 0 0" });
  return h("div", { style: "margin-bottom:12px" },
    h("div", { class: "code" }, codigo),
    btn("Copiar mi código", async () => {
      pasoGratis("2_copiar");
      try { await navigator.clipboard.writeText(codigo); nota.textContent = "Código copiado."; }
      catch { nota.textContent = "Mantén presionado el código para copiarlo."; }
    }, "small"),
    nota);
}

/** Antes de salir a crear la cuenta se dice qué va a pasar. */
function queVaAPasar() {
  if (MODO !== "local") return null;
  const pasos = dentroDeApp(navigator.userAgent)
    ? ["Escribes tu correo.", "Te llega un número. Si no lo ves, revisa spam.", "Vuelves aquí, lo escribes y tu plan queda activo."]
    : ["Entras con Google o con tu correo.", "Con el correo te llega un número. Si no lo ves, revisa spam.", "Tu plan queda activo solo."];
  return h("div", { class: "que-pasa" }, h("h3", null, "Qué pasa al tocar el botón"), h("ol", null, pasos.map((t) => h("li", null, t))));
}

const botonActivar = () => h("div", { class: "stack", style: "margin-bottom:14px" },
  aqui(btn(MODO === "local" ? "Crear mi cuenta y activar" : "Activar mi plan gratis", activarGratis, "main")));
const diceActivar = () => `Último paso. Toca ${MODO === "local" ? "Crear mi cuenta y activar" : "Activar mi plan gratis"}.`;

/** Con el código en la mano, la pantalla de guardar es solo este paso. */
function pantallaActivar(): Hijo[] {
  pasoGratis("2_codigo");
  return [
    link("Volver", () => ir("resumen")),
    guiaPasos(4, diceActivar(), "gratis"),
    U.aviso ? h("div", { class: "aviso", role: "status" }, U.aviso) : null,
    h("h1", null, "Tu código está listo"),
    h("p", null, "Con él tu plan Personal te sale gratis."),
    codigoCopiable(leerGratis()),
    queVaAPasar(),
    autorizado ? null : aviso(),
    botonActivar(),
    h("div", { class: "stack" }, link("Ver Pareja y Familia a mitad de precio", () => { U.plan = "pareja"; pintar(); })),
  ];
}

const leerGratis = () => { try { return localStorage.getItem(CLAVE_GRATIS) ?? ""; } catch { return ""; } };
const guardarGratis = (codigo: string) => { try { if (codigo) localStorage.setItem(CLAVE_GRATIS, codigo); else localStorage.removeItem(CLAVE_GRATIS); } catch {} };
const ofreceGratis = () => hayRegalo() && !U.sinCupos && !S.plan && !leerGratis();

const seguirEnInstagram = (desde: string) =>
  alTocar(enlace("Seguir a @lucirmeai en Instagram", INSTAGRAM, "btn small", true), () => {
    medir("metas_gratis_seguir_tocado", { desde });
    pasoGratis("1_seguir");
    siguio = true;
    const compartir = capa.querySelector("[data-compartir]");
    if (!compartir || leerGratis()) return;
    capa.querySelectorAll(".aqui").forEach((e) => e.classList.remove("aqui"));
    refrescarGratis();
    aqui(compartir);
  });

/** Identifica el pedido mientras el código no llegue. Repetirlo devuelve el mismo, sin gastar otro cupo. */
let pedidoEnMemoria = "";
const leerPedido = () => { try { return localStorage.getItem(CLAVE_PEDIDO) ?? pedidoEnMemoria; } catch { return pedidoEnMemoria; } };
const guardarPedido = (x: string) => { pedidoEnMemoria = x; try { if (x) localStorage.setItem(CLAVE_PEDIDO, x); else localStorage.removeItem(CLAVE_PEDIDO); } catch {} };
const nuevoPedido = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const pedidoAMedias = () => Boolean(leerPedido()) && !leerGratis() && !S.plan && hayRegalo();

let pidiendoGratis = false;
let avisoGratis = "";
const SIN_CODIGO = "No pudimos traer tu código. Toca Ver mi código.";

/** Muestra el código, o su espera, donde esté a la vista. */
function refrescarGratis() {
  pintar();
  document.querySelectorAll<HTMLElement>("[data-gratis]").forEach((el) => el.replaceChildren(...(el.dataset.gratis === "panel" ? bloquePanel() : bloqueGratis())));
  // Con el código en la mano ya no hay que seguir ni compartir.
  if (leerGratis()) capa.querySelectorAll("a.aqui, [data-compartir].aqui").forEach((e) => e.classList.remove("aqui"));
}

/** Se llama al compartir o guardar la tarjeta, y al reintentar. Cada navegador recibe un solo código. */
async function pedirGratis(red: "menu" | "descarga" | "reintento") {
  if (pidiendoGratis || !(ofreceGratis() || pedidoAMedias())) return;
  pidiendoGratis = true;
  pasoGratis("1_compartir");
  avisoGratis = "";
  const intento = leerPedido() || nuevoPedido();
  guardarPedido(intento);
  refrescarGratis();
  try {
    let r: Response | null = null;
    // En el celular el pedido se puede cortar al compartir o al pasar a otra app. Repetirlo es seguro.
    for (let n = 0; !r; n++) {
      try { r = await fetch("/api/metas/regalo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intento }) }); }
      catch (e) { if (n >= 2) throw e; await new Promise((ok) => setTimeout(ok, 700 * (n + 1))); }
    }
    const d = await r.json().catch(() => ({}));
    if (typeof d.codigo === "string") {
      guardarGratis(d.codigo);
      guardarPedido("");
      medir("metas_gratis_entregado", { red });
      confeti(36);
    } else if (d.cerrado) {
      guardarPedido("");
      U.sinCupos = true;
      avisoGratis = d.cerrado === "cupos" ? `Ya salieron los ${REGALO.cupos} códigos.` : "Los códigos ya cerraron.";
      medir("metas_gratis_cerrado", { motivo: d.cerrado });
    } else {
      avisoGratis = typeof d.error === "string" && d.error.includes(" ") ? d.error : SIN_CODIGO;
      falla("regalo", avisoGratis);
    }
  } catch (e) {
    avisoGratis = SIN_CODIGO;
    falla("regalo", `red ${(e as Error).message}`);
  } finally {
    pidiendoGratis = false;
    refrescarGratis();
    // El panel puede quedar arriba de lo que se estaba viendo.
    capa.querySelector("[data-gratis]")?.scrollIntoView?.({ block: "nearest" });
  }
}

/** Si un pedido quedó a medias, se intenta de nuevo al volver a la página. */
const retomarGratis = () => { if (document.visibilityState !== "hidden" && pedidoAMedias()) void pedirGratis("reintento"); };
document.addEventListener("visibilitychange", retomarGratis);
window.addEventListener("online", retomarGratis);
window.addEventListener("pageshow", (e) => { if ((e as PageTransitionEvent).persisted) retomarGratis(); });

/** Activa el código gratis. Sin cuenta, primero la crea y al volver se activa solo. */
async function activarGratis() {
  const codigo = leerGratis();
  if (!codigo) return;
  const items = U.borradores.map(conAviso);
  if (MODO === "local") {
    const pendiente: Pendiente = { items, nombre: U.nombre.trim(), autorizo: true, ms: Date.now(), guardar: true, gratis: true };
    guardarPendiente(pendiente);
    cerrarHoja();
    // En la vista previa no se puede iniciar sesión, así que se salta.
    if (PREVIA) { guardarGratis(""); U.activado = "gratis"; darPlanEnPrevia("personal"); return simularCuenta(pendiente); }
    medir("metas_cuenta_pedida", { cuantos: items.length, gratis: true }, AL_SALIR);
    pasoGratis("3_crear_tocado", AL_SALIR);
    location.assign(`${raiz.dataset.entrar}?crear=1&gratis=1&redirect_url=${encodeURIComponent(`${APP}?v=guardar`)}`);
    return;
  }
  cerrarHoja();
  if (items.length && !(await hacer({ accion: "borrador", items, autorizo: true }))) return;
  if (!(await usarGratis())) return;
  guardarPendiente(null);
  if (!estrenar()) { toast("Tu plan está activo."); ir("plan"); }
}

/** Canjea el código en la cuenta. */
async function usarGratis() {
  const codigo = leerGratis();
  if (!codigo || !(await hacer({ accion: "canjear", codigo, autorizo: true }))) return false;
  guardarGratis("");
  U.activado = "gratis";
  pasoGratis("4_activo");
  confeti(36);
  return true;
}

/** El código que ya salió, con el botón para activarlo. Si no ha llegado, el botón para pedirlo de nuevo. */
function bloqueGratis(): HTMLElement[] {
  const codigo = leerGratis();
  if (S.plan) return [];
  if (!codigo) {
    if (pedidoAMedias()) return [
      h("p", { class: "aviso", role: "status" }, pidiendoGratis ? "Estamos sacando tu código." : avisoGratis || "Tu código está pendiente. Toca Ver mi código."),
      h("div", { class: "stack", style: "margin-bottom:14px" }, aqui(btn("Ver mi código", () => pedirGratis("reintento"), "main"))),
    ];
    return avisoGratis && U.sinCupos ? [h("p", { class: "aviso", role: "status" }, avisoGratis)] : [];
  }
  pasoGratis("2_codigo");
  return [
    guiaPasos(4, diceActivar(), "gratis"),
    h("p", { class: "aviso", role: "status" }, "¡Listo! Tu código ya quedó guardado aquí. Con él el plan Personal te sale gratis."),
    codigoCopiable(codigo),
    queVaAPasar(),
    autorizado ? null : aviso(),
    botonActivar(),
  ].filter(Boolean) as HTMLElement[];
}

/** Lo que va arriba del panel de compartir: el paso uno, y apenas llega el código, el dos. */
const bloquePanel = () => (!leerGratis() && !pedidoAMedias() && ofreceGratis()
  ? [guiaPasos(3, siguio ? "Ahora toca compartir tu tarjeta, aquí abajo." : "Primero toca Seguir. Luego comparte tu tarjeta.", "gratis")]
  : bloqueGratis());

/** La invitación a seguir, compartir y etiquetar, debajo del pago. */
const condicionesGratis = () => `Al volver aquí sale tu código. Personal gratis, Pareja y Familia a mitad de precio. Primeras ${REGALO.cupos} personas, hasta ${REGALO.hastaTexto}. Instagram no patrocina esta promoción.`;

const tarjetaReto = () => (pasoGratis("1_ofrecido"), tarjeta("deep reto", null,
  h("h2", null, "¿Quieres tus metas 2027 ", h("em", null, "gratis"), "?"),
  h("p", { class: "reto-frase" }, "Primero sígueme en Instagram."),
  h("p", null, seguirEnInstagram("tarjeta")),
  h("div", { class: "reto-fila" },
    h("div", null,
      h("p", { class: "reto-frase" }, "Luego comparte tu tarjeta en tu historia y etiquétame."),
      h("p", { class: "reto-usuario" }, "@lucirmeai")),
    miniHistoria()),
  btn("Compartir mi tarjeta", () => { medir("metas_reto_abierto", { desde: "boton", oferta: "gratis" }); compartirPlan(); }, "main"),
  h("p", { class: "reto-nota" }, condicionesGratis())));

/** Para llevarse el plan sin guardarlo. Lo manda la persona desde su propio correo. */
const correoDelPlan = () => {
  const cuerpo = `Mi plan 2027\n\n${U.borradores.map((d) => `- ${d.titulo}. ${tipoDe(d.tipo).clase === "proposito" ? `${veces(d.porSemana)}.` : ritmo(d)}`).join("\n")}\n\nPara guardarlo, abre lucirme.com/metas en este mismo navegador.`;
  return `mailto:?subject=${encodeURIComponent("Mi plan 2027")}&body=${encodeURIComponent(cuerpo)}`;
};

/** El plan armado con su precio. Desde aquí se crea la cuenta y se paga, y lo armado queda guardado solo. */
function pantallaPagar(): Hijo[] {
  const local = MODO === "local";
  const p = U.plan;
  const rebaja = conDescuento(p) || conMitad(p);
  // Con el código en la mano, el Personal no se paga: queda solo el paso de activarlo.
  if (p === "personal" && leerGratis() && !S.plan) return pantallaActivar();
  let escrito = "";
  const usarCodigo = () => {
    if (!escrito.trim()) return toast("Escribe el código.");
    if (/^M27/i.test(escrito.trim())) return ir("canjear", { codigo: escrito.trim() });
    if (!esCodigoDescuento(escrito)) { medir("metas_codigo_rechazado", { motivo: "no-valido" }); return toast("Revisa el código."); }
    if (!hayDescuento()) { medir("metas_codigo_rechazado", { motivo: "vencido" }); return toast("Ese código ya venció."); }
    aplicarDescuento("escrito");
    pintar();
  };
  const armado = () => U.borradores.map(conAviso);
  const aEntrar = (crearCuenta: boolean, pagar?: Pendiente["pagar"]) => {
    const pendiente: Pendiente = { items: armado(), nombre: U.nombre.trim(), autorizo: true, ms: Date.now(), guardar: true, pagar };
    guardarPendiente(pendiente);
    // En la vista previa no se puede iniciar sesión ni cobrar, así que las dos cosas se saltan.
    if (PREVIA) { if (pagar) darPlanEnPrevia(pagar.plan); return simularCuenta(pendiente); }
    if (crearCuenta) medir("metas_cuenta_pedida", { cuantos: pendiente.items.length }, AL_SALIR);
    else medir("metas_entrar_tocado", { desde: "guardar" }, AL_SALIR);
    location.assign(`${raiz.dataset.entrar}?${crearCuenta ? "crear=1&" : ""}${pagar ? "pago=1&" : ""}redirect_url=${encodeURIComponent(`${APP}?v=guardar`)}`);
  };
  const pagar = async (usd: boolean) => {
    if (!aceptaPago) {
      medir("metas_falta", { que: "casilla", pantalla: U.vista });
      // El aviso sale junto a la casilla.
      falta.hidden = false;
      falta.scrollIntoView?.({ block: "center" });
      return;
    }
    if (!U.borradores.every(listo)) return ir("resumen");
    const codigo = usd ? "" : codigoDePago(p);
    medir("metas_pago_iniciado", { plan: p, regalo: false, moneda: usd ? "USD" : "COP", valor: usd ? PLANES[p].usd : pesosDe(p), con_cuenta: !local, ...(codigo && { con_codigo: true }) },
      { send_instantly: true, transport: "sendBeacon" });
    if (local) return aEntrar(true, { plan: p, usd, ...(codigo && { codigo: true }) });
    // Primero queda en la cuenta, así no se pierde si el pago se demora o se cierra la página.
    if (await hacer({ accion: "borrador", items: armado(), autorizo: true })) { guardarPendiente(null); location.assign(urlPago(p, usd, codigo)); }
  };
  const conMisPuntos = async () => {
    if (await hacer({ accion: "borrador", items: armado(), autorizo: true })) { guardarPendiente(null); ir("planes", { plan: "personal", esRegalo: false }); }
  };
  const falta = h("p", { class: "falta", role: "alert" }, "Marca la casilla para pagar.");
  falta.hidden = true;
  const camino = caminoDe();
  const botonPagar = btn(local ? `Crear mi cuenta y pagar ${mostrado(p)}` : `Pagar ${mostrado(p)}`, () => pagar(moneda === "USD"), "main");
  const casilla: HTMLElement = h("label", { class: "consent" },
    h("input", { type: "checkbox", id: "acepta", checked: aceptaPago, onchange: (e: Event) => {
      aceptaPago = (e.target as HTMLInputElement).checked;
      if (aceptaPago) falta.hidden = true;
      if (camino === "pago") { aqui(casilla, !aceptaPago); aqui(botonPagar, aceptaPago); }
    } }),
    h("span", null, raiz.dataset.acepta!, " ", enlace("Términos", "/terminos", "", true), "."));
  if (camino === "pago") { aqui(casilla, !aceptaPago); aqui(botonPagar, aceptaPago); }
  const paso = camino === "gratis" || local ? 3 : 4;
  const dice = pedidoAMedias() ? "Tu código está por salir. Toca Ver mi código."
    : camino === "gratis" ? "Elige cómo guardarlo. Con tu código te sale gratis."
    : local ? "Marca la casilla y toca Crear mi cuenta y pagar." : "Tu cuenta ya está. Marca la casilla y toca Pagar.";
  const elegir = camino === "gratis" && ofreceGratis() && !pedidoAMedias() ? h("div", { class: "stack", style: "margin-bottom:18px" },
    aqui(btn("Quiero mi código gratis", () => { medir("metas_guia_toque", { que: "gratis" }); medir("metas_reto_abierto", { desde: "guia", oferta: "gratis" }); compartirPlan(); }, "main")),
    btn("Prefiero pagar", () => {
      medir("metas_guia_toque", { que: "pagar" });
      prefierePagar = true;
      pintar();
      app.querySelector(".consent")?.scrollIntoView?.({ block: "center" });
    })) : null;
  return [
    link("Volver", () => ir("resumen")),
    hoy() > HASTA ? null : guiaPasos(paso, dice, camino),
    elegir,
    prefierePagar && ofreceGratis() ? h("p", null, link("Mejor quiero mi código gratis", () => { prefierePagar = false; pintar(); window.scrollTo(0, 0); })) : null,
    U.aviso ? h("div", { class: "aviso", role: "status" }, U.aviso) : null,
    avisoSinGuardar(),
    // Un código pedido que no llegó se puede volver a pedir desde arriba.
    pedidoAMedias() ? tarjeta("tint", "--c:#0F766E;margin-bottom:14px", h("div", { "data-gratis": "" }, bloqueGratis())) : null,
    h("h1", null, "Guarda tu plan"),
    h("p", null, `Un solo pago con acceso hasta ${HASTA_TEXTO}. No se renueva.`),
    h("p", { class: "muted" }, "Metas también viene en ", enlace("Premium Plus", "/premium#plus", "link"), "."),
    faltaPara2027(hoy()) ? h("p", { class: "cuenta-atras" }, faltaPara2027(hoy())) : null,
    h("div", { class: "planes-cortos" }, (Object.keys(PLANES) as ClavePlan[]).map((k) =>
      h("button", { type: "button", class: "opt", "aria-pressed": String(p === k), onclick: () => { if (k !== p) medir("metas_plan_elegido", { plan: k, regalo: false }); U.plan = k; pintar(); } },
        h("span", null, h("b", null, PLANES[k].nombre), h("small", null, k === "personal" && leerGratis() ? "Gratis" : mostrado(k)))))),
    h("p", { class: "muted", style: "margin:10px 0 0" }, `${PLANES[p].linea}${rebaja && moneda === "COP" ? ` Antes ${precio(p)}.` : ""}`),
    hoy() > HASTA ? h("p", { class: "aviso" }, "Los planes del año ya cerraron.") : [
      casilla,
      falta,
      autorizado ? null : aviso(),
      h("div", { class: "stack", style: "margin-top:10px" },
        botonPagar,
        otraMoneda()),
    ],
    h("p", { class: "muted", style: "margin-top:12px" }, moneda === "COP" ? "Se paga en pesos con Wompi." : "Se paga en dólares con Polar.", local ? (dentroDeApp(navigator.userAgent) ? " Primero creas tu cuenta, con un código que llega a tu correo." : " Primero creas tu cuenta, con Google o con un código al correo.") : ""),
    ofreceGratis() ? tarjetaReto() : null,
    conSoloCorreo(() => U.borradores.length),
    !hayDescuento() || moneda === "USD" ? null : U.descuento
      ? h("p", { class: "aviso", role: "status" }, `Con ${DESCUENTO.codigo} el plan Personal queda en ${precioDescuento}, pagando en pesos hasta el jueves 31 de diciembre.`)
      : [
        campoTexto("descuento", "¿Tienes un código de descuento?", { maxlength: "20", autocapitalize: "characters", autocomplete: "off", oninput: (e: Event) => { escrito = (e.target as HTMLInputElement).value; } }),
        h("div", { style: "margin:8px 0 4px" }, btn("Aplicar", usarCodigo, "small")),
      ],
    tarjeta("tint", "--c:#0F766E;margin:16px 0 12px", h("h3", null, "Así vas a ver tu avance"), U.borradores.map(filaPlan)),
    h("div", { class: "stack" },
      local && !PREVIA ? link("Ya tengo cuenta", () => aEntrar(false)) : null,
      !local && P?.total ? link("Tengo Luquitas", conMisPuntos) : null,
      link("Tengo un código", () => ir("canjear")),
      alTocar(enlace("Envíame el plan por correo", correoDelPlan(), "link"), () => medir("metas_compartida", { que: "plan-armado", red: "correo" })),
      link("Empezar de nuevo", descartarPendiente)),
  ];
}

/** Para quien todavía no paga: deja solo su correo y el plan sigue en este navegador. */
function conSoloCorreo(items: () => number) {
  if (MODO !== "local") return null;
  let ya = false;
  try { ya = Boolean(localStorage.getItem("lucirme-metas-correo")); } catch {}
  if (ya) return h("p", { class: "aviso", role: "status" }, "Tu correo ya quedó guardado. Tu plan te espera en este navegador.");
  const campo = h("input", { type: "email", id: "correo-plan", autocomplete: "email", placeholder: "tucorreo@ejemplo.com", maxlength: "120" }) as HTMLInputElement;
  const nota = h("p", { class: "muted", role: "alert", style: "margin:8px 0 0" });
  let enviando = false;
  const enviar = async () => {
    if (enviando) return;
    const email = campo.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { nota.textContent = "Revisa tu correo."; return; }
    enviando = true;
    try {
      const r = await fetch("/api/metas/correo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(typeof d.error === "string" ? d.error : "");
      try { localStorage.setItem("lucirme-metas-correo", "1"); } catch {}
      // El correo no va a la medición.
      medir("metas_correo_guardado", { cuantos: items() });
      recordarArmado(true);
      pintar();
    } catch (e) {
      const mensaje = e instanceof Error && e.message.includes(" ") ? e.message : "No pudimos guardar tu correo. Intenta de nuevo.";
      falla("correo", mensaje);
      nota.textContent = mensaje;
    } finally {
      enviando = false;
    }
  };
  return tarjeta("", "margin:16px 0",
    h("h3", null, "¿Todavía no?"),
    h("label", { class: "campo", for: "correo-plan" }, "Deja tu correo y vuelves a tu plan después"),
    campo,
    h("p", { class: "legal" }, raiz.dataset.correo ?? "", " ", enlace("Política de privacidad", "/privacidad", "", true), "."),
    h("div", { style: "margin-top:8px" }, btn("Guardar mi correo", enviar, "small")),
    nota);
}

/** Solo en vista previa sin cuenta: guarda aquí como si ya hubiera entrado. */
function simularCuenta(p: Pendiente) {
  const antes = new Set(S.items.map((i) => i.id));
  if (p.nombre) S = operar(S, { accion: "nombre", nombre: p.nombre }, azar);
  for (const item of p.items) S = operar(S, { accion: "crear", item, id: azar() }, azar);
  guardarLocal(S);
  guardarPendiente(null);
  U.borradores = []; E = [];
  const ids = S.items.filter((i) => !antes.has(i.id)).map((i) => i.id);
  ir(ids.length ? "calendario" : "inicio", { id: ids[0] ?? "", nuevos: ids });
}

let pasando = false;
/** Ya con cuenta, guarda lo armado antes. Lo que no quepa se queda esperando. */
/** Lo que ya estaba guardado en este navegador pasa a la cuenta. Devuelve false si falló. */
async function traerLocal() {
  const local = leerLocal();
  if (!local.items.length || S.items.some((i) => i.mia)) return true;
  if (!(await hacer({ accion: "importar", items: local.items, nombre: local.nombre, autorizo: true }))) return false;
  try { localStorage.removeItem(CLAVE); } catch {}
  return true;
}

async function pasarPendiente(p: Pendiente) {
  if (pasando) return;
  pasando = true;
  pintar();
  const ids: string[] = [];
  try {
    if (!(await traerLocal())) return;
    // El nombre escrito solo se cambia si algo de lo armado entra en la cuenta.
    if (p.nombre && p.nombre !== S.nombre && !(await hacer({ accion: "nombre", nombre: p.nombre }))) return;
    let quedan = p.items;
    for (const item of p.items) {
      const r = await hacer({ accion: "crear", item, autorizo: true });
      if (!r) break;
      if (r.id) ids.push(r.id);
      quedan = quedan.filter((x) => x !== item);
      guardarPendiente(quedan.length ? { ...p, items: quedan } : null);
    }
    U.borradores = []; E = [];
  } finally {
    pasando = false;
    if (ids.length) { ir("calendario", { id: ids[0], nuevos: ids }); pedirIdeasDe(ids); }
    else pintar();
  }
}

function pantallaGuardar() {
  if (pasando) return [h("p", { class: "aviso", role: "status" }, "Guardando en tu cuenta.")];
  if (!S.plan) return pantallaPagar();
  const p = leerPendiente() ?? { items: U.borradores.map(conAviso), nombre: "", autorizo: false, ms: 0, guardar: true };
  return [
    h("h1", null, "Guarda lo que creaste"),
    tarjetasPendientes(p),
    !autorizado ? aviso() : null,
    h("div", { class: "stack", style: "margin-top:20px" },
      btn("Guardar en mi cuenta", () => pasarPendiente(p), "main"),
      S.items.length ? link("Ir a mis metas", () => ir("inicio")) : null,
      link("No guardar esto", descartarPendiente)),
  ];
}

/** Recién creada una meta, invita a contarla con el enlace propio. */
/** Desde el 6 de enero, invitar a Metas con un botón que comparte el enlace propio. */
let invitacionVista = false;
function invitacionMetas() {
  const conCuenta = MODO === "cuenta";
  if (!invitacionVista) { invitacionVista = true; medirInvitacion("invitacion_vista", "metas", conCuenta); }
  const nota = h("p", { class: "muted", role: "status", style: "margin:8px 0 0;overflow-wrap:anywhere" });
  const codigo = P?.enlace ? new URL(P.enlace, location.origin).searchParams.get("ref") ?? undefined : undefined;
  return h("div", { style: "margin-top:14px" },
    h("p", null, TEXTO_METAS(PUNTOS_INVITADO_PAGA)),
    btn("Invitar", async () => {
      medirInvitacion("invitacion_tocada", "metas", conCuenta);
      const r = await compartirInvitacion({ ruta: "/metas", lugar: "metas", codigo, mensaje: MENSAJE_METAS });
      nota.textContent = r === "copiado" ? "Copiado. Pégalo en el chat de esa persona." : r === "compartido" || r === "cancelado" ? "" : r;
    }, "small teal"),
    nota,
    conCuenta ? null : h("p", { class: "muted", style: "margin:8px 0 0" }, enlace("Crea tu cuenta gratis para que te sume Luquitas.", "/v2/entrar?crear=1&redirect_url=%2Fmetas", "link")));
}

function tarjetaContar(nuevos: Item[]) {
  if (!nuevos.length) return null;
  const uno = nuevos.length === 1 ? nuevos[0] : undefined;
  const sitio = P?.enlace ?? "https://lucirme.com/metas";
  const texto = uno ? `${esProposito(uno) ? "Este es mi propósito." : "Esta es mi meta."} ${uno.titulo}. Arma las tuyas aquí ${sitio}`
    : `Estas son mis metas y propósitos. ${nuevos.map((i) => i.titulo).join(", ")}. Arma los tuyos aquí ${sitio}`;
  const whatsapp = enlace("Enviar por WhatsApp", `https://wa.me/?text=${encodeURIComponent(texto)}`, "btn small", true);
  whatsapp.addEventListener("click", () => medir("metas_compartida", { que: "nueva", red: "WhatsApp" }));
  return tarjeta("tint", "--c:#0F766E;margin:14px 0",
    h("h3", null, "Cuéntale a alguien"),
    h("p", null, "Si alguien lo sabe, es más fácil cumplirlo."),
    h("div", { class: "row" }, whatsapp,
      btn("Compartir en historia", () => ir("compartir", { compartirId: uno?.id ?? "" }), "small teal")),
    invitaEnMetas() ? invitacionMetas()
      : P ? h("p", { class: "muted", style: "margin:10px 0 0" }, `Ganas ${PUNTOS_INVITADO_PAGA} Luquitas cuando alguien que crea su cuenta con tu enlace paga un plan.`) : null);
}

// ---------- desde una foto ----------
const guardarBorradorFoto = () => {
  try { if (F.length) localStorage.setItem(CLAVE_FOTO, JSON.stringify(F)); else localStorage.removeItem(CLAVE_FOTO); } catch {}
};
const leerBorradorFoto = (): DeFoto[] => {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_FOTO) ?? "[]");
    return Array.isArray(x) ? x.filter((i) => esTipo(i?.tipo) && typeof i.titulo === "string").slice(0, 50) : [];
  } catch { return []; }
};


/** Una foto de celular pesa mucho. Se achica antes de enviarla, sin perder la letra. */
async function reducir(archivo: File): Promise<Blob> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.naturalWidth * k);
    lienzo.height = Math.round(img.naturalHeight * k);
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return await new Promise((bien, mal) => lienzo.toBlob((b) => (b ? bien(b) : mal(new Error("sin imagen"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function cargarFoto(archivo: File) {
  if (leyendo) return;
  empezoPrimera("foto");
  leyendo = true;
  problemaFoto = "";
  pintar();
  let problema = "";
  try {
    const foto = await reducir(archivo).catch(() => { throw new Error("No pudimos abrir esa imagen. Usa una foto JPG o PNG."); });
    const r = await fetch("/api/metas/foto", { method: "POST", headers: { "Content-Type": "image/jpeg", "x-metas-acepta": "1" }, body: foto });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(d.items)) throw new Error(typeof d.error === "string" ? d.error : "No pudimos leer la foto. Intenta de nuevo.");
    F = [];
    for (const x of d.items) {
      F.push({ ...x, usar: true });
    }
    guardarBorradorFoto();
    medir("metas_foto_leida", { cuantos: F.length });
  } catch (e) {
    problema = e instanceof Error && !(e instanceof TypeError) ? e.message : "No pudimos leer la foto. Revisa tu conexión.";
  }
  leyendo = false;
  problemaFoto = problema;
  if (problema) { falla("foto", problema); pintar(); toast(problema); }
  else if (U.vista === "foto") ir("revisar");
  else pintar();
}

function pantallaFoto() {
  const entrada = h("input", { type: "file", id: "foto", accept: "image/*", hidden: true, onchange: (e: Event) => {
    const archivo = (e.target as HTMLInputElement).files?.[0];
    if (archivo) cargarFoto(archivo);
  } }) as HTMLInputElement;
  const sinCuenta = MODO === "local" && !PREVIA;
  return [
    link("Volver", () => ir("nueva")),
    h("h1", null, "Carga tu lista desde una foto"),
    h("p", null, "Escribe en papel tus metas y propósitos, uno por línea, y tómale una foto. Antes de guardar revisas lo que leímos."),
    sinCuenta ? [
      h("p", null, "Para leer tu foto entra con tu cuenta. Es gratis."),
      btn("Entrar y cargar mi foto", () => (medir("metas_entrar_tocado", { desde: "foto" }, AL_SALIR), location.assign(`${raiz.dataset.entrar}?crear=1&redirect_url=${encodeURIComponent(`${APP}?v=foto`)}`)), "main"),
    ] : [
      h("label", { class: "consent" },
        h("input", { type: "checkbox", id: "acepta-foto", checked: aceptaFoto, onchange: (e: Event) => { aceptaFoto = (e.target as HTMLInputElement).checked; } }),
        h("span", null, raiz.dataset.foto!, " ", enlace("Política de privacidad", "/privacidad", "", true), ".")),
      entrada,
      problemaFoto && !leyendo ? h("p", { class: "aviso", role: "alert", style: "margin-top:16px" }, problemaFoto) : null,
      h("div", { style: "margin-top:20px" }, leyendo
        ? h("p", { class: "aviso", role: "status" }, "Leyendo tu foto. Puede tardar hasta un minuto, no cierres esta pantalla.")
        : btn("Tomar o elegir la foto", () => (aceptaFoto ? entrada.click() : toast("Marca la casilla para leer tu foto.")), "main")),
    ],
  ];
}

async function guardarFoto() {
  if (guardandoFoto) return;
  guardandoFoto = true;
  try { await guardarDeFoto(); } finally { guardandoFoto = false; }
}
async function guardarDeFoto() {
  const elegidos = F.filter((x) => x.usar);
  if (!elegidos.length) return toast("Marca al menos uno.");
  if (elegidos.some((x) => !x.titulo.trim() || (tipoDe(x.tipo).clase === "meta" && !(x.meta > 0)))) return toast("Completa el nombre y el número de lo marcado.");
  if (!S.plan) {
    medir("metas_guardar_tocado", { cuantos: elegidos.length, completo: true, con_cuenta: MODO === "cuenta", con_plan: false, desde: "foto" });
    U.borradores = elegidos.map((x) => ({ tipo: x.tipo, titulo: x.titulo.trim(), meta: x.meta, porSemana: x.porSemana }));
    E = tiposDe(U.borradores);
    F = [];
    guardarBorradorFoto();
    if (MODO === "local") recordarArmado(true);
    return ir(MODO === "local" ? "cuenta" : "guardar");
  }
  const nombre = U.nombre.trim();
  if (nombre && nombre !== S.nombre && !(await hacer({ accion: "nombre", nombre }))) return;
  const antes = new Set(S.items.map((i) => i.id));
  let guardados = 0;
  for (const x of elegidos) {
    const item: DatosItem = { tipo: x.tipo, titulo: x.titulo.trim(), meta: x.meta, porSemana: x.porSemana, dias: diasPropuestos(x.porSemana), hora: "070000" };
    const r = await hacer(MODO === "cuenta" ? { accion: "crear", item, autorizo: true } : { accion: "crear", item, id: azar() });
    if (!r) break;
    F = F.filter((y) => y !== x);
    guardados++;
    if (MODO === "local") medir("metas_creada", { clase: tipoDe(x.tipo).clase, tipo: x.tipo, con: "foto" });
  }
  guardarBorradorFoto();
  if (!guardados) return;
  const nuevos = S.items.filter((i) => !antes.has(i.id));
  ir("inicio");
  toast("Guardado. Abre cada uno para poner su recordatorio.");
  // Las ideas del año se escriben aparte, sin hacer esperar.
  if (MODO === "cuenta") void (async () => { for (const i of nuevos) await api({ accion: "ideas", id: i.id }).catch(() => {}); })();
}

function pantallaRevisar() {
  const cambiar = () => { guardarBorradorFoto(); pintar(); };
  const marcados = F.filter((x) => x.usar).length;
  return [
    link("Volver", () => ir("nueva")),
    h("h1", null, "Revisa lo que leímos"),
    h("p", null, "Corrige lo que haga falta. Solo se guarda lo marcado, y la foto no quedó guardada."),
    F.map((x, n) => {
      const t = tipoDe(x.tipo);
      const esMeta = t.clase === "meta";
      return tarjeta("tint", `--c:${t.color};margin-bottom:12px`,
        h("label", { class: "consent", style: "margin-top:0" },
          h("input", { type: "checkbox", class: "usar", checked: x.usar, onchange: (e: Event) => {
            x.usar = (e.target as HTMLInputElement).checked;
            cambiar();
          } }),
          h("span", null, `Guardar este ${esMeta ? "como meta" : "como propósito"}`)),
        campoTexto(`foto-${n}`, "Nombre", { maxlength: "40", value: x.titulo, oninput: (e: Event) => { x.titulo = (e.target as HTMLInputElement).value; guardarBorradorFoto(); } }),
        h("div", { class: "row", style: "margin:12px 0" },
          chip("Meta", esMeta, () => { if (!esMeta) { Object.assign(x, { tipo: "propia", meta: TIPOS.propia.opciones![1][1], porSemana: 0, escrita: false, usar: false }); cambiar(); } }),
          chip("Propósito", !esMeta, () => { if (esMeta) { Object.assign(x, { tipo: "mio", meta: 0, porSemana: 3, escrita: false, usar: false }); cambiar(); } })),
        esMeta ? [
          h("label", { class: "campo", for: `cifra-${n}` }, `${t.dinero ? "Pesos en el año" : t.semanal ? `Número de ${t.unidad![1]} a la semana` : `Número de ${t.unidad![1]} en el año`}${x.escrita ? "" : ", revísalo"}`),
          h("input", { type: "number", id: `cifra-${n}`, inputmode: "decimal", min: t.semanal ? "0.5" : "1", step: "any", value: x.meta ? Math.round((x.meta / (t.semanal ? SEMANAS : 1)) * 100) / 100 : "", oninput: (e: Event) => { x.meta = Math.max(0, Number((e.target as HTMLInputElement).value) || 0) * (t.semanal ? SEMANAS : 1); guardarBorradorFoto(); } }),
        ] : [
          h("label", { class: "campo" }, "Veces por semana"),
          h("div", { class: "row" }, VECES.map((v) => chip(v === 7 ? "Todos los días" : String(v), x.porSemana === v, () => { x.porSemana = v; cambiar(); }))),
        ]);
    }),
    campoTexto("nombre", "¿Cómo te llamas? Saldrá en tus diplomas", { maxlength: "30", autocomplete: "given-name", value: U.nombre, oninput: (e: Event) => { U.nombre = (e.target as HTMLInputElement).value; } }),
    MODO === "cuenta" && S.plan && !autorizado ? aviso() : null,
    h("div", { class: "stack", style: "margin-top:20px" },
      btn(marcados === 1 ? "Guardar 1" : `Guardar ${marcados}`, guardarFoto, "main"),
      link("Borrar lo leído y tomar otra foto", () => { F = []; guardarBorradorFoto(); ir("foto"); })),
  ];
}

// ---------- rituales de fin de año ----------
const leerRituales = () => {
  try { return misRituales(JSON.parse(localStorage.getItem(CLAVE_RITUALES) ?? "[]")); } catch { return []; }
};
const guardarRituales = () => {
  try { if (R.length) localStorage.setItem(CLAVE_RITUALES, JSON.stringify(R)); else localStorage.removeItem(CLAVE_RITUALES); } catch {}
};
const salirDeRituales = () => { eligiendo = null; if (S.items.length) ir("inicio"); else ir("nueva"); };

const enCatalogo = (id: string) => RITUALES.find((r) => r.id === id);
const textoDeRitual = (r: { nombre: string }, c: Ritual | undefined, hecho = false) =>
  h("span", null, h("b", null, r.nombre), c ? h("small", { class: "para-que" }, c.para) : null, c?.cuidado && !hecho ? h("small", { class: "cuidado" }, c.cuidado) : null);

// El paso a paso de un ritual del catálogo. Los propios no tienen.
function hojaReceta(c: Ritual) {
  const receta = RECETAS[c.id];
  const lista = (x: string[]) => h("ul", { class: "receta" }, x.map((t) => h("li", null, t)));
  hoja(
    h("h2", { style: "margin-top:0" }, c.nombre),
    h("p", { class: "para-que" }, c.para),
    h("h3", null, "Qué necesitas"), lista(receta.necesitas),
    h("h3", null, "Cómo se hace"), lista(receta.pasos),
    c.cuidado ? h("p", { class: "aviso" }, c.cuidado) : null,
    btn("Cerrar", cerrarHoja, "main"));
}
/** La tarjeta del ritual y, debajo, su paso a paso si lo tiene. */
const conReceta = (tarjeta: HTMLElement, c: Ritual | undefined) => (c && RECETAS[c.id]
  ? h("div", { class: "con-receta" }, tarjeta, h("button", { type: "button", class: "link", "aria-label": `Cómo se hace ${c.nombre}`, onclick: () => hojaReceta(c) }, "Cómo se hace"))
  : tarjeta);
function elegirRituales(): Hijo[] {
  const e = (eligiendo ??= R.map((r) => ({ ...r })));
  const alternar = (id: string, nombre: string) => {
    const n = e.findIndex((r) => r.id === id);
    if (n >= 0) e.splice(n, 1);
    else if (e.length >= MAX_RITUALES) return toast("Ya tienes muchos. Quita uno para sumar otro.");
    else {
      e.push({ id, nombre, hecho: false });
      // Los escritos a mano van como "propio", nunca con su texto.
      medir("metas_ritual_marcado", { lugar: "app", ritual: enCatalogo(id) ? id : "propio", cuantos: e.length });
    }
    pintar();
  };
  const opcion = (id: string, nombre: string) => conReceta(h("button", { type: "button", class: "opt", "aria-pressed": String(e.some((r) => r.id === id)), onclick: () => alternar(id, nombre) },
    h("span", { class: "swatch", style: "--c:#EA580C" }), textoDeRitual({ nombre }, enCatalogo(id))), enCatalogo(id));
  // Los propios no están en el catálogo, así que desmarcarlos era borrarlos. Tocarlos no hace nada y solo Quitar los borra.
  const propio = (r: MiRitual) => h("div", { class: "con-receta" },
    h("button", { type: "button", class: "opt", "aria-pressed": "true", onclick: () => toast("Sigue en tu lista. Para borrarlo toca Quitar.") },
      h("span", { class: "swatch", style: "--c:#EA580C" }), textoDeRitual(r, undefined)),
    h("button", { type: "button", class: "link", "aria-label": `Quitar ${r.nombre}`, onclick: () => alternar(r.id, r.nombre) }, "Quitar"));
  const otro = h("input", { type: "text", id: "otro-ritual", maxlength: "40", placeholder: "Escribe tu ritual" }) as HTMLInputElement;
  const agregar = () => {
    const nombre = otro.value.trim();
    if (nombre.length < 2) return otro.focus();
    if ([...e, ...RITUALES].some((r) => r.nombre.toLowerCase() === nombre.toLowerCase())) return toast("Ese ya está en la lista.");
    alternar(`mio-${azar()}`, nombre);
  };
  otro.addEventListener("keydown", (ev) => { if ((ev as KeyboardEvent).key === "Enter") agregar(); });
  const seguir = btn(e.length ? `Armar mi lista con ${e.length}` : "Elige al menos uno", () => {
    R = misRituales(e);
    eligiendo = null;
    guardarRituales();
    medir("metas_rituales_elegidos", { cuantos: R.length });
    pintar();
  }, "main") as HTMLButtonElement;
  seguir.disabled = !e.length;
  const propios = e.filter((r) => !enCatalogo(r.id));
  const irA = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  return [
    link("Volver", () => (R.length ? (eligiendo = null, pintar()) : salirDeRituales())),
    h("h1", null, "¿Qué rituales vas a hacer este fin de año?"),
    h("p", null, "Marca los que quieras y añade los tuyos. Es gratis siempre y sin cuenta."),
    h("div", { class: "row", style: "margin-bottom:8px" },
      chip("Espirituales", false, () => irA("espirituales")),
      chip("Añadir uno mío", false, () => { irA("otro-ritual"); otro.focus({ preventScroll: true }); })),
    h("h2", null, "De siempre"),
    h("div", { class: "stack" }, RITUALES.filter((r) => !r.espiritual).map((r) => opcion(r.id, r.nombre))),
    h("h2", { id: "espirituales" }, "Espirituales"),
    h("div", { class: "stack" }, RITUALES.filter((r) => r.espiritual).map((r) => opcion(r.id, r.nombre))),
    propios.length ? [h("h2", null, "Los tuyos"), h("div", { class: "stack" }, propios.map(propio))] : null,
    h("label", { class: "campo", for: "otro-ritual" }, "Añade uno tuyo"),
    otro,
    h("div", { style: "margin-top:12px" }, btn("Añadir", agregar, "small")),
    h("div", { class: "seguir" }, seguir),
  ];
}

/** El enlace que viaja con la imagen abre directo los rituales. */
const SITIO_RITUALES = "https://lucirme.com/metas/mi-ano?v=rituales";

function hojaRituales() {
  hoja(
    h("h2", { style: "margin-top:0" }, "Compartir en mi estado"),
    panelCompartir(() => historiaRituales(conPara(R)), "mis-rituales.png", "Imagen de mis rituales de fin de año", textoRituales(R), "rituales", SITIO_RITUALES),
    h("div", { style: "margin-top:10px" }, btn("Cerrar", cerrarHoja)));
}

/** La imagen como archivo, sin esperas, porque el celular solo abre el menú de compartir justo al tocar. */
function archivoRituales() {
  const [, datos] = historiaRituales(conPara(R)).toDataURL("image/png").split(",");
  return new File([Uint8Array.from(atob(datos), (c) => c.charCodeAt(0))], "mis-rituales.png", { type: "image/png" });
}

/** Un toque abre el menú del celular con la imagen. Donde no se puede, sale la hoja con las otras opciones. */
async function compartirRituales() {
  try {
    const files = [archivoRituales()];
    if (!navigator.canShare?.({ files })) return hojaRituales();
    await navigator.share({ files, text: `${textoRituales(R)} ${SITIO_RITUALES}` });
    medir("metas_compartida", { que: "rituales", red: "menu" });
  } catch (e) {
    if ((e as Error).name !== "AbortError") hojaRituales();
  }
}

/** El aviso del 31, en el calendario de la persona. */
function avisoRituales() {
  hoja(
    h("h2", { style: "margin-top:0" }, "Recordármelo el 31"),
    h("p", null, "Tu calendario te avisa el 31 de diciembre a las 6 de la tarde con tu lista."),
    h("div", { class: "stack" },
      alTocar(enlace("Agregar a Google Calendar", urlAvisoRituales(R, hoy()), "btn main", true), () => medir("metas_recordatorio_agregado", { como: "google", que: "rituales" })),
      btn("Archivo para iPhone u Outlook", () => (medir("metas_recordatorio_agregado", { como: "archivo", que: "rituales" }), descargar("rituales-31-diciembre.ics",
        new Blob([archivoAvisoRituales(R, new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""), hoy())], { type: "text/calendar" })))),
      btn("Cerrar", cerrarHoja)));
}

function rituales(): Hijo[] {
  if (!R.length || eligiendo) return elegirRituales();
  // Para que la imagen salga con su letra y su logo al primer toque.
  void listas();
  const n = hechos(R);
  return [
    link("Volver", salirDeRituales),
    !S.plan && !S.items.length ? guiaPasos(1, "Marca tus rituales. Luego toca Anota tu meta del 2027, más abajo.") : null,
    h("h1", null, tituloRituales(hoy())),
    tarjeta("deep", null, h("div", { class: "row between" },
      h("div", null, h("h3", { role: "status" }, comoVanRituales(R)), h("p", { style: "margin:0;font-size:14px" }, "Gratis siempre y sin cuenta.")),
      anillo(n / R.length, 96, "#FBBF24", String(n), `de ${R.length}`, "rgba(255,255,255,.18)"))),
    h("div", { style: "margin-bottom:14px" }, btn("Compartir mis rituales", compartirRituales, "main")),
    h("div", { class: "stack" }, R.map((r) => conReceta(h("button", { type: "button", class: "opt ritual", style: "--c:#0F766E", "aria-pressed": String(r.hecho), onclick: () => {
      r.hecho = !r.hecho;
      if (r.hecho) medir("metas_ritual_hecho", { ritual: enCatalogo(r.id) ? r.id : "propio" });
      guardarRituales();
      pintar();
    } }, textoDeRitual(r, enCatalogo(r.id), r.hecho), h("span", { class: "mark" }, chulo())), enCatalogo(r.id)))),
    h("div", { class: "stack", style: "margin-top:20px" },
      aqui(btn("Anota tu meta del 2027", () => { medir("metas_empezar_tocado", { boton: "rituales-meta" }); ir("nueva", { clase: "meta" }); }, "main"), !S.plan && !S.items.length),
      link("Ver otras formas de compartir", hojaRituales),
      hoy() <= el31(hoy()) ? btn("Recordármelo el 31", avisoRituales) : null,
      btn("Cambiar mi lista", () => { eligiendo = R.map((r) => ({ ...r })); pintar(); })),
    h("p", { class: "muted", style: "text-align:center" }, "Tu lista se guarda en este navegador."),
  ];
}

/** La entrada a los rituales. */
const entradaRituales = () => (h("button", { type: "button", class: "opt", style: "margin-bottom:12px", onclick: () => ir("rituales") },
      h("span", { class: "swatch", style: "--c:#EA580C" }),
      h("span", null, h("b", null, "Rituales de fin de año"),
        h("small", null, R.length ? `${hechos(R)} de ${R.length} hechos` : "Arma tu lista para el 31"))));

// ---------- calendario ----------
function descargar(nombre: string, datos: Blob) {
  const url = URL.createObjectURL(datos);
  const a = h("a", { href: url, download: nombre }) as HTMLAnchorElement;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** El nombre ya no se pregunta antes de crear. Se puede dejar aquí, después de guardar. */
function pedirNombre() {
  if (!U.nuevos.length || S.nombre.trim()) return null;
  let escrito = "";
  return h("div", { style: "margin-top:18px" },
    campoTexto("nombre", "¿Cómo te llamas? Saldrá en tus diplomas", { maxlength: "30", autocomplete: "given-name", oninput: (e: Event) => { escrito = (e.target as HTMLInputElement).value; } }),
    btn("Guardar mi nombre", async () => { if (escrito.trim() && (await hacer({ accion: "nombre", nombre: escrito.trim() }))) pintar(); }, "small"));
}

/** Recién guardado: el primer avance se anota el mismo día. */
function primerAvance(nuevos: Item[], senalado = false) {
  const sinAvance = nuevos.filter((i) => i.mia && !i.avances.length).slice(0, 3);
  if (!sinAvance.length) return nuevos.some((i) => i.avances.length) ? h("p", { class: "aviso", role: "status" }, "¡Primer avance anotado!") : null;
  const anotar = async (i: Item, n: number) => {
    medir("metas_primer_avance_tocado", { clase: tipoDe(i.tipo).clase, tipo: i.tipo });
    if (!(await hacer({ accion: "avance", id: i.id, cantidad: n, quien: i.compartida ? miNombre() : "", dia: hoy() }))) return;
    confeti(36);
    pintar();
  };
  return aqui(tarjeta("deep", "margin-bottom:12px",
    h("h3", null, "Anota tu primer avance hoy"),
    sinAvance.map((i) => h("div", { style: "margin-top:12px" },
      h("p", { style: "margin:0 0 6px;font-weight:700" }, i.titulo),
      h("div", { class: "row" }, esProposito(i)
        ? btn("Hoy ya lo hice", () => anotar(i, 1), "small main")
        : (tipoDe(i.tipo).rapidos ?? [1]).map((n) => btn(`+${numero(n)} ${unidad(i, n)}`, () => anotar(i, n), "small")))))), senalado);
}

/** Con plan de pareja o familia y cupos libres, se invita apenas queda pagado. */
function invitaAlGrupo() {
  const plan = S.plan;
  if (!plan?.titular || !plan.codigo || PLANES[plan.id].asientos - plan.miembros.length - plan.nombres.length < 1) return null;
  return tarjeta("tint", "--c:#0F766E;margin-bottom:12px",
    h("h3", null, plan.id === "pareja" ? "Invita a tu pareja" : "Invita a tu familia"),
    h("p", null, "Entra con este código y llenan juntos lo que compartas."),
    h("div", { class: "code", style: "margin-bottom:10px" }, plan.codigo),
    alTocar(enlace("Invitar por WhatsApp", `https://wa.me/?text=${encodeURIComponent(`Hagamos juntos las metas y propósitos del año. Entra aquí ${urlCanje(plan.codigo)}`)}`, "btn main", true), () => medir("metas_compartida", { que: "grupo", red: "WhatsApp" })));
}

function calendario() {
  const recien = U.activado !== "" && U.nuevos.length > 0;
  const guiaFinal = () => (recien && U.activado ? guiaPasos(5, "Ya está. Ahora anota tu primer avance, aquí abajo.", U.activado) : null);
  const nota = h("p", { class: "muted", role: "status" });
  const varios = U.nuevos.length > 1 ? S.items.filter((i) => U.nuevos.includes(i.id)) : [];
  const recordado = (como: "google" | "archivo") => medir("metas_recordatorio_agregado", { como, que: "metas" });
  const archivo = (items: Item[]) => btn("Archivo para iPhone u Outlook", () => {
    recordado("archivo");
    descargar("metas-y-propositos.ics", new Blob([archivoCalendario(items, hoy())], { type: "text/calendar" }));
    nota.textContent = "Abre el archivo descargado para sumarlo a tu calendario.";
  });
  if (varios.length) {
    return [
      guiaFinal(),
      h("h1", null, recien ? "¡Tu plan está activo!" : "Ponlos en tu calendario"),
      h("p", null, recien ? "Lo primero, anota tu primer avance. Luego pon tus metas en tu calendario." : "Tu celular te avisa solo, sin correos."),
      invitaAlGrupo(),
      primerAvance(varios, recien),
      tarjetaContar(varios),
      varios.map((i) => tarjeta("tint", tinte(i), h("h3", null, i.titulo),
        h("p", null, `${textoDias(i.dias)}, ${i.hora.slice(0, 2)}:${i.hora.slice(2, 4)}`),
        h("div", { class: "row" },
          alTocar(enlace("Google Calendar", urlGoogleCalendar(i, hoy()), "btn small", true), () => recordado("google")),
          link("Cambiar", () => ir("calendario", { id: i.id, nuevos: [] }))))),
      h("div", { class: "stack", style: "margin-top:22px" }, archivo(varios), nota, link("Ir a mis metas", () => ir("inicio", { nuevos: [] }))),
      pedirNombre(),
    ];
  }
  const i = actual();
  return [
    guiaFinal(),
    h("h1", null, recien ? "¡Tu plan está activo!" : "Ponlo en tu calendario"),
    h("p", null, recien ? "Lo primero, anota tu primer avance. Luego ponlo en tu calendario." : "Tu celular te avisa solo, sin correos."),
    U.nuevos.includes(i.id) ? [invitaAlGrupo(), primerAvance([i], recien)] : null,
    tarjeta("tint", tinte(i), h("h3", null, i.titulo), h("p", { style: "margin:0" }, esProposito(i) ? veces(i.porSemana) : textoAvance(i, hoy()))),
    U.nuevos.includes(i.id) ? tarjetaContar([i]) : null,
    i.mia ? elegirRecordatorio(i.dias, i.hora, async (dias, hora) => { if (await hacer({ accion: "editar", id: i.id, dias, hora })) pintar(); }) : null,
    h("div", { class: "stack", style: "margin-top:22px" },
      alTocar(enlace("Agregar a Google Calendar", urlGoogleCalendar(i, hoy()), "btn main", true), () => recordado("google")),
      archivo([i]),
      nota,
      h("p", { class: "muted" }, "Si cambias los días o la hora, borra el aviso anterior en tu calendario."),
      link("Ir a mis metas", () => ir("inicio"))),
    pedirNombre(),
  ];
}

// ---------- inicio ----------
const barraMeta = (i: Item) => h("div", { class: "barra", role: "progressbar", "aria-label": i.titulo, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": Math.round(razonBarra(i, hoy()) * 100) }, h("i", { style: `width:${razonBarra(i, hoy()) * 100}%` }));

function filaSemana(i: Item) {
  const primero = lunes(hoy());
  const hechos = new Set(diasDe(i));
  return h("div", { class: "semana", role: "img", "aria-label": textoAvance(i, hoy()) }, ["L", "M", "M", "J", "V", "S", "D"].map((l, n) => {
    const d = sumarDias(primero, n);
    return h("div", { class: diaSemana(d) === diaSemana(hoy()) ? "hoy" : "" }, h("i", { class: hechos.has(d) ? "on" : "" }), l);
  }));
}

async function marcarHoy(i: Item) {
  if (hechoHoy(i, hoy())) {
    if (await hacer({ accion: "desmarcar", id: i.id, dia: hoy() })) { cerrarToast(); pintar(); }
    return;
  }
  await sumar(i, 1, i.compartida ? miNombre() : "");
}
function botonMarcar(i: Item) {
  const on = hechoHoy(i, hoy());
  return h("button", { type: "button", class: "marcar", "aria-pressed": String(on), "aria-label": `${on ? "Desmarcar hoy" : "Marcar hoy"} ${i.titulo}`, onclick: () => marcarHoy(i) }, chulo());
}
const botonCompartir = (i: Item) => link("Compartir", () => ir("compartir", { compartirId: i.id }));
const sumarNueva = (clase: "meta" | "proposito") => { E = []; ir("nueva", { clase, borradores: [] }); };
const irAPlan = () => (S.plan ? ir("plan") : ir("planes", { porque: "", esRegalo: false }));

function inicio() {
  const props = S.items.filter(esProposito);
  const metas = S.items.filter((i) => !esProposito(i));
  const i0 = S.items[U.salto % S.items.length];
  const dias = racha(S.items, hoy());
  const n = diplomas(S.items, hoy());
  const enCasa = (i: Item) => (i.compartida ? h("div", { class: "muted" }, i.mia ? "Compartida en casa" : "Compartida contigo") : null);
  return [
    U.aviso ? h("div", { class: "aviso", role: "status" }, U.aviso) : null,
    leerPendiente() ? h("div", { class: "aviso" }, "Tienes algo sin guardar. ", link("Terminar de guardarlo", () => ir(MODO === "cuenta" ? "guardar" : leerPendiente()!.guardar ? "cuenta" : "resumen"))) : null,
    senalar(tarjeta("deep", null, h("div", { class: "row between" },
      h("div", null, h("h3", null, S.nombre ? `Hola, ${S.nombre.trim()}` : "Hola"), h("p", { style: "margin:0;font-size:14px" }, textoNivel(S.items))),
      anillo(razonDelAno(S.items, hoy()), 96, "#FB923C", "Mi", "año", "rgba(255,255,255,.18)"))), "ano"),
    h("div", { class: "stats" },
      h("div", { class: "stat" }, h("b", null, dias), dias === 1 ? "día seguido" : "días seguidos"),
      h("div", { class: "stat" }, h("b", null, n), n === 1 ? "diploma" : "diplomas"),
      h("div", { class: "stat" }, h("b", null, S.items.length), "en marcha")),
    tarjeta("tint", "--c:#EA580C",
      h("div", { class: "muted" }, `Idea de hoy para ${i0.titulo.toLowerCase()}`),
      h("p", { style: "font-weight:700;font-size:18px;color:var(--ink);margin:6px 0 0" }, ideaDe(i0, hoy(), U.salto)),
      link("Otra idea", () => { U.salto++; pintar(); })),
    btn("Compartir mi semana", () => ir("compartir", { compartirId: "semana" })),
    senalar(entradaRituales(), "rituales"),
    senalar(h("h2", null, "Mis propósitos"), "hoy"),
    props.map((i) => tarjeta("", tinte(i),
      h("div", { class: "row between" }, h("div", null, h("h3", null, i.titulo), h("div", { class: "muted" }, comoVa(i, hoy())), enCasa(i)), botonMarcar(i)),
      filaSemana(i),
      h("div", { class: "row" }, link("Ver y editar", () => ir("detalle", { id: i.id })), botonCompartir(i)))),
    senalar(btn(props.length ? "Sumar un propósito" : "Crear un propósito", () => sumarNueva("proposito"), "small"), "sumar"),
    h("h2", null, "Mis metas"),
    metas.map((i) => tarjeta("", tinte(i),
      h("h3", null, i.titulo), enCasa(i),
      h("div", null, textoAvance(i, hoy())),
      barraMeta(i),
      h("p", { class: "muted" }, comoVa(i, hoy())),
      btn("Anotar avance", () => hojaAvance(i), "small teal"),
      h("div", { class: "row" }, link("Ver y editar", () => ir("detalle", { id: i.id })), botonCompartir(i)))),
    btn(metas.length ? "Sumar una meta" : "Crear una meta", () => sumarNueva("meta"), "small"),
    tarjetaInvita(),
    h("div", { class: "row", style: "justify-content:center;margin-top:18px" },
      link(S.plan ? `Mi plan ${PLANES[S.plan.id].nombre}` : "Planes y regalos", irAPlan),
      S.plan ? link("Regalar un plan", () => ir("planes", { porque: "", esRegalo: true })) : null,
      link("Tengo un código", () => ir("canjear")),
      enlace("Página de inicio", "/metas", "link")),
    MODO === "local" ? h("p", { class: "muted", style: "text-align:center" }, "Esto queda guardado en este navegador. ",
      enlace("Entra con tu cuenta", `${raiz.dataset.entrar}?redirect_url=${encodeURIComponent(`${APP}?v=inicio`)}`, ""), " para tenerlo en todos tus equipos.") : null,
    h("p", { style: "text-align:center" }, link("Ver recorrido", verRecorrido)),
    h("p", { class: "muted", style: "text-align:center" }, "LuciRMe AI, lucirme.com"),
  ];
}

function detalle() {
  const i = actual();
  const ultimos = [...i.avances].reverse();
  const confirma = h("div");
  const enGrupo = asientos(S.plan) > 1;
  const fecha = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long" });
  return [
    link("Volver a mis metas", () => ir("inicio")),
    h("h1", null, i.titulo),
    h("p", null, esProposito(i) ? `${veces(i.porSemana)}. Llevas ${diasDe(i).length} ${diasDe(i).length === 1 ? "día" : "días"} en total.`
      : esSemanal(i) ? `${textoAvance(i, hoy())}. Llevas ${cantidad(i, total(i))} en total.` : `${textoAvance(i, hoy())}. ${ritmo(i)}`),
    esProposito(i) ? filaSemana(i) : barraMeta(i),
    h("div", { style: "margin:18px 0" }, esProposito(i)
      ? btn(hechoHoy(i, hoy()) ? "Desmarcar hoy" : "Hoy lo cumplí", () => marcarHoy(i), "main")
      : btn("Anotar avance", () => hojaAvance(i), "main")),
    !i.mia ? null : esProposito(i)
      ? [h("label", { class: "campo" }, "Veces por semana"), h("div", { class: "row" }, VECES.map((n) => chip(n === 7 ? "Todos los días" : String(n), i.porSemana === n, async () => { if (await hacer({ accion: "editar", id: i.id, porSemana: n })) pintar(); })))]
      : [h("label", { class: "campo", for: "editar" }, esSemanal(i) ? `Cambiar mis ${tipoDe(i.tipo).unidad![1]} a la semana` : "Cambiar el número de mi meta"), h("input", {
          type: "number", id: "editar", inputmode: "decimal", min: esSemanal(i) ? "0.5" : "1", step: "any", value: esSemanal(i) ? metaSemanal(i) : i.meta,
          onchange: async (e: Event) => { const v = Number((e.target as HTMLInputElement).value) * (esSemanal(i) ? SEMANAS : 1); if (v > 0 && (await hacer({ accion: "editar", id: i.id, meta: v }))) pintar(); },
        })],
    h("div", { class: "stack", style: "margin-top:16px" },
      btn(esProposito(i) ? "Compartir este propósito" : "Compartir esta meta", () => ir("compartir", { compartirId: i.id })),
      btn("Recordatorios", () => ir("calendario", { id: i.id, nuevos: [] })),
      enGrupo && i.mia ? btn(i.compartida ? "Dejar de compartir en casa" : "Compartir en casa", async () => { if (await hacer({ accion: "compartir", id: i.id, compartida: !i.compartida })) pintar(); }) : null),
    h("h2", null, "Mis avances"),
    ultimos.length ? ultimos.slice(0, 30).map((a) => h("div", { class: "entry" },
      h("span", null, `${esProposito(i) ? "Cumplido" : cantidad(i, a.cantidad)}${a.quien ? `, ${a.quien}` : ""}`),
      h("span", { class: "muted" }, fecha(a.dia))))
      : h("p", { class: "muted" }, "Tu primer avance aparecerá aquí."),
    ultimos.length ? link("Borrar el último avance", async () => { if (await hacer({ accion: "quitar", id: i.id, avanceId: ultimos[0].id })) pintar(); }) : null,
    i.mia ? h("div", null, link(esProposito(i) ? "Borrar este propósito" : "Borrar esta meta", () => {
      confirma.replaceChildren(tarjeta("", null,
        h("p", null, "Se borra con todos sus avances."),
        h("div", { class: "stack" },
          btn("Sí, borrar", async () => { if (await hacer({ accion: "borrar", id: i.id })) ir(S.items.length ? "inicio" : "nueva", { id: "" }); }),
          btn("Conservar", () => confirma.replaceChildren()))));
    })) : null,
    confirma,
  ];
}

// ---------- avances y celebración ----------
function hojaAvance(i: Item) {
  const t = tipoDe(i.tipo);
  let quien = i.compartida ? miNombre() : "";
  const otra = h("input", { type: "number", id: "otra", inputmode: "decimal", min: "0", placeholder: "Otra cantidad" }) as HTMLInputElement;
  const fila = h("div", { class: "row" });
  const personas = [...new Set([miNombre(), ...(S.plan?.miembros.map((m) => m.nombre) ?? []), ...(S.plan?.nombres ?? [])])];
  const dibujar = () => fila.replaceChildren(...personas.map((p) => chip(p, p === quien, () => { quien = p; dibujar(); })));
  if (i.compartida) dibujar();
  hoja(
    h("h2", { style: "margin-top:0" }, "¿Cuánto avanzaste?"),
    h("p", { class: "muted" }, `${i.titulo}, ${textoAvance(i, hoy())}`),
    i.compartida ? [h("label", { class: "campo" }, "Quién avanzó"), fila] : null,
    h("div", { class: "row", style: "margin:14px 0" }, t.rapidos!.map((q) => h("button", { type: "button", class: "chip", onclick: () => sumar(i, q, quien) }, `Sumar ${cantidad(i, q)}`))),
    h("label", { class: "campo", for: "otra" }, "O escribe la cantidad"),
    otra,
    h("div", { class: "stack", style: "margin-top:18px" },
      btn("Guardar", () => { const v = Number(otra.value); if (v > 0) sumar(i, v, quien); else otra.focus(); }, "main"),
      btn("Cancelar", cerrarHoja)));
}

function aliento(i: Item) {
  const nombre = S.nombre.trim();
  if (!esProposito(i) && razon(i, hoy()) >= 1) return `Meta cumplida${nombre ? `, ${nombre}` : ""}.`;
  const lineas = ["Registrado.", `Buen avance${nombre ? `, ${nombre}` : ""}.`, "Un paso más.", "Va sumando.", "Sigue así."];
  return lineas[i.avances.length % lineas.length];
}

async function sumar(i: Item, valor: number, quien: string) {
  const antes = new Set(logrados(i, hoy()).map((m) => m.clave));
  if (!(await hacer({ accion: "avance", id: i.id, cantidad: valor, quien, dia: hoy() }))) return;
  const nuevo = S.items.find((x) => x.id === i.id);
  capa.replaceChildren();
  pintar();
  if (!nuevo) return;
  const ganado = logrados(nuevo, hoy()).filter((m) => !antes.has(m.clave)).at(-1);
  if (ganado) confeti(36);
  const porSemanas = esProposito(nuevo) || (esSemanal(nuevo) && razon(nuevo, hoy()) < 1);
  if (porSemanas && !ganado) return toast(`${aliento(nuevo)} ${comoVa(nuevo, hoy())}`);
  const falta = esProposito(nuevo) ? 0 : Math.max(0, nuevo.meta - total(nuevo));
  const quitar = async () => {
    const ultimo = nuevo.avances.filter((a) => a.mio).at(-1);
    if (ultimo && (await hacer({ accion: "quitar", id: nuevo.id, avanceId: ultimo.id }))) cerrarHoja();
  };
  hoja(
    h("div", { style: `text-align:center;${tinte(nuevo)}` },
      h("div", { style: "display:flex;justify-content:center;margin-bottom:12px" },
        anillo(razon(nuevo, hoy()), 120, TIPOS[nuevo.tipo].color, esProposito(nuevo) ? String(diasDe(nuevo).length) : "", esProposito(nuevo) ? "días" : etapa(nuevo, hoy()))),
      h("h1", null, aliento(nuevo)),
      h("p", null, porSemanas ? comoVa(nuevo, hoy()) : falta ? `Llevas ${textoAvance(nuevo, hoy())}. Faltan ${cantidad(nuevo, falta)}.` : `Completaste ${cantidad(nuevo, nuevo.meta)}.`)),
    ganado ? tarjeta("tint", tinte(nuevo), h("h3", null, "Ganaste un diploma"), h("p", { style: "margin:0" }, ganado.nombre)) : null,
    h("div", { class: "stack", style: "margin-top:16px" },
      ganado ? btn("Ver mi diploma", () => verDiploma(nuevo, ganado), "main") : btn("Seguir", cerrarHoja, "main"),
      ganado ? btn("Seguir", cerrarHoja) : null,
      link("Me equivoqué, borrar este avance", quitar)));
}

// ---------- imágenes y compartir ----------
function bloqueImagen(dibujar: () => HTMLCanvasElement, nombre: string, alt: string) {
  const img = h("img", { class: "preview", alt }) as HTMLImageElement;
  let archivo: File | null = null;
  const actualizar = () => {
    const c = dibujar();
    img.src = c.toDataURL("image/png");
    c.toBlob((b) => { if (b) archivo = new File([b], nombre, { type: "image/png" }); }, "image/png");
  };
  actualizar();
  listas().then(actualizar);
  return { img, actualizar, archivo: () => archivo };
}

async function copiar(texto: string, nota: HTMLElement) {
  try { await navigator.clipboard.writeText(texto); nota.textContent = "Texto copiado."; }
  catch { nota.textContent = texto; }
}

/** En el celular, el menú de compartir adjunta la imagen. */
function panelCompartir(dibujar: () => HTMLCanvasElement, nombre: string, alt: string, texto: string, que: string, sitio = "https://lucirme.com/metas") {
  const imagen = bloqueImagen(dibujar, nombre, alt);
  const nota = h("p", { class: "muted", role: "status" });
  const u = encodeURIComponent(sitio);
  const red = (etiqueta: string, href: string) => {
    const a = enlace(etiqueta, href, "btn small", true);
    a.addEventListener("click", () => medir("metas_compartida", { que, red: etiqueta }));
    return a;
  };
  const bajar = () => { const f = imagen.archivo(); if (f) descargar(nombre, f); return Boolean(f); };
  let conMenu = false;
  try { conMenu = Boolean(navigator.canShare?.({ files: [new File([], nombre, { type: "image/png" })] })); } catch {}
  return [
    imagen.img,
    conMenu ? h("div", { style: "margin-bottom:10px" }, btn("Compartir imagen", async () => {
      const f = imagen.archivo();
      if (!f) return;
      try { await navigator.share({ files: [f], text: `${texto} ${sitio}` }); medir("metas_compartida", { que, red: "menu" }); }
      catch (e) { if ((e as Error).name !== "AbortError") nota.textContent = "No se pudo abrir. Descarga la imagen y súbela."; }
    }, "main")) : null,
    h("div", { class: "share" },
      red("WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${texto} ${sitio}`)}`),
      btn("Instagram", async () => {
        const ok = bajar();
        await copiar(`${texto} ${sitio}`, nota);
        nota.textContent = ok ? "Imagen descargada y texto copiado. Súbela a tu historia o publicación." : "Mantén presionada la imagen para guardarla.";
        medir("metas_compartida", { que, red: "Instagram" });
      }, "small"),
      red("Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`),
      red("LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`),
      red("X", `https://x.com/intent/tweet?text=${encodeURIComponent(texto)}&url=${u}`),
      btn("Copiar texto", () => { medir("metas_compartida", { que, red: "copiar" }); copiar(`${texto} ${sitio}`, nota); }, "small")),
    btn("Descargar imagen", () => { nota.textContent = bajar() ? "Imagen descargada." : "Mantén presionada la imagen para guardarla."; medir("metas_compartida", { que, red: "descarga" }); }, "teal"),
    h("p", { class: "muted", style: "margin-top:8px" }, "En Facebook, LinkedIn y X adjunta la imagen que descargaste."),
    nota,
  ];
}

function verDiploma(i: Item, m: Hito) {
  if (!m.gratis && !S.plan) {
    hoja(
      h("h2", { style: "margin-top:0" }, "Tu diploma te está esperando"),
      h("p", null, `${m.nombre} en ${i.titulo.toLowerCase()}. Con un plan lo descargas y lo compartes, junto con todos los que vengan.`),
      h("div", { class: "stack" },
        btn("Ver planes", () => ir("planes", { porque: "diploma", esRegalo: false }), "main"),
        btn("Ahora no", cerrarHoja)));
    return;
  }
  hoja(
    h("h2", { style: "margin-top:0" }, "Comparte tu diploma"),
    panelCompartir(() => diploma(i, m, S.nombre.trim(), hoy()), "diploma.png", `Diploma ${m.nombre}`, `Gané el diploma ${m.nombre} en ${i.titulo}. Sigo mis metas y propósitos en lucirme.com.`, "diploma"),
    h("div", { style: "margin-top:10px" }, btn("Cerrar", cerrarHoja)));
}

function pantallaDiplomas() {
  return [
    h("h1", null, "Mis diplomas"),
    h("p", null, `${textoNivel(S.items)} El primer diploma de cada meta o propósito es gratis.`),
    S.items.map((i) => [h("h2", null, i.titulo), hitosDe(i).map((m) => {
      const on = m.logrado(i, hoy());
      return h("button", { type: "button", class: "insignia", disabled: !on, onclick: () => verDiploma(i, m) },
        h("span", { class: "sello" }, chulo()), h("span", null, h("b", null, m.nombre), h("small", null, on ? "Ver y compartir" : "Por ganar")));
    })]),
  ];
}

function pantallaCompartir() {
  const semana = U.compartirId === "semana";
  const uno = S.items.find((i) => i.id === U.compartirId);
  const texto = semana ? "Así voy esta semana con mis metas. Las sigo en lucirme.com." : uno ? `${esProposito(uno) ? "Este es mi propósito." : "Esta es mi meta."} ${uno.titulo}. La sigo en lucirme.com.`
    : `Estas son mis metas y propósitos. ${S.items.map((i) => i.titulo).join(", ")}. Los sigo en lucirme.com.`;
  return [
    h("h1", null, "Compartir"),
    h("div", { class: "row", style: "margin-bottom:10px" },
      chip("Todo mi plan", !uno && !semana, () => { U.compartirId = ""; pintar(); }),
      chip("Mi semana", semana, () => { U.compartirId = "semana"; pintar(); }),
      S.items.map((i) => chip(i.titulo, U.compartirId === i.id, () => { U.compartirId = i.id; pintar(); }))),
    h("div", { class: "row", style: "margin-bottom:16px" },
      chip("Sin mis cifras", !U.cifras, () => { U.cifras = false; pintar(); }),
      chip("Con mis cifras", U.cifras, () => { U.cifras = true; pintar(); })),
    panelCompartir(() => historia(S.items, uno, S.nombre.trim(), U.cifras, hoy(), semana), semana ? "mi-semana.png" : "mis-metas.png", "Imagen de mis metas y propósitos", texto, semana ? "semana" : uno ? "una" : "todas", P?.enlace),
  ];
}

// ---------- invitar y pagar con puntos ----------
function tarjetaInvita() {
  if (!P) return null;
  const { enlace: miEnlace } = P;
  const nota = h("p", { class: "muted", role: "status", style: "margin:8px 0 0" });
  const texto = `Arma tus metas y propósitos del año en LuciRMe AI. ${miEnlace}`;
  return tarjeta("tint", "--c:#0F766E;margin-top:20px",
    h("h3", null, "Invita y gana Luquitas"),
    h("p", null, `Ganas ${PUNTOS_INVITADO_PAGA} Luquitas cuando alguien que crea su cuenta con tu enlace paga un plan.`),
    h("p", { class: "muted", style: "overflow-wrap:anywhere" }, miEnlace.replace(/^https?:\/\//, "")),
    h("div", { class: "row" },
      btn("Copiar mi enlace", () => { medir("metas_compartida", { que: "invitacion", red: "copiar" }); copiar(miEnlace, nota); }, "small teal", { "data-copiar-enlace": "" }),
      alTocar(enlace("Enviar por WhatsApp", `https://wa.me/?text=${encodeURIComponent(texto)}`, "btn small", true), () => medir("metas_compartida", { que: "invitacion", red: "WhatsApp" }))),
    nota);
}

/** El plan Personal con puntos, la mitad o todo. */
function conPuntos(acepto: () => boolean, pedirCasilla: () => void, medirMitad: () => void) {
  if (!P || U.plan !== "personal" || U.esRegalo || S.plan || hoy() > HASTA) return null;
  const usar = async (modo: "mitad" | "completo") => {
    if (!acepto()) return pedirCasilla();
    if (MODO === "local") return activarEnPrevia("personal", false);
    if (ocupado) return;
    ocupado = true;
    try {
      const d = await api({ accion: "puntos", modo, acepta: true });
      if (d.destino) { medirMitad(); location.assign(d.destino); }
      else { confeti(36); if (!estrenar()) ir("plan"); }
    } catch (e) {
      const mensaje = e instanceof Error && !(e instanceof TypeError) ? e.message : "No pudimos usar tus Luquitas. Revisa tu conexión.";
      falla("puntos", mensaje);
      toast(mensaje);
    } finally {
      ocupado = false;
    }
  };
  const opcion = (texto: string, falta: number, modo: "mitad" | "completo") =>
    btn(texto, () => usar(modo), "", falta ? { disabled: true } : {});
  const n = P.total.toLocaleString("es-CO");
  return tarjeta("", "margin-top:16px",
    h("h3", null, "Paga con tus Luquitas de LuciRMe"),
    h("p", null, `Tienes ${n} Luquitas.${MODO === "local" ? " En la vista previa son de ejemplo." : ""}${moneda === "USD" ? " La parte en plata se paga en pesos colombianos." : ""}`),
    h("div", { class: "stack" },
      opcion(`Pagar ${(CON_PUNTOS.centavosMitad / 100).toLocaleString("es-CO")} COP y ${CON_PUNTOS.mitad} Luquitas`, P.faltanMitad, "mitad"),
      opcion(`Usar ${CON_PUNTOS.completo} Luquitas`, P.faltanCompleto, "completo")),
    h("p", { class: "muted", style: "margin:10px 0 0" }, "Al menos 200 Luquitas deben salir de invitar para pagar la mitad, y 300 para cubrirlo todo."),
    P.faltanCompleto ? h("p", { class: "muted", style: "margin:10px 0 0" }, `Te faltan ${P.faltanMitad || P.faltanCompleto} Luquitas para ${P.faltanMitad ? "pagar la mitad" : "cubrirlo todo"}.`) : null);
}

// ---------- planes, regalo y código ----------
function codigoLocal() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const parte = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => abc[b % abc.length]).join("");
  return `M27 ${parte()} ${parte()}`;
}
/** Solo en vista previa sin cuenta: activa sin cobrar. */
function darPlanEnPrevia(plan: ClavePlan) {
  S = { ...S, plan: { id: plan, titular: true, codigo: PLANES[plan].asientos > 1 ? codigoLocal() : null, miembros: [{ nombre: miNombre(), yo: true }], nombres: [] } };
  guardarLocal(S);
}
function activarEnPrevia(plan: ClavePlan, comoRegalo: boolean) {
  if (comoRegalo) { S = { ...S, regalos: [{ codigo: codigoLocal(), plan }, ...S.regalos] }; guardarLocal(S); }
  else darPlanEnPrevia(plan);
  confeti(36);
  ir(comoRegalo ? "regalo" : "plan", { codigo: comoRegalo ? S.regalos[0].codigo : "" });
}

function planes() {
  const porque = U.porque === "diploma" ? "Con un plan descargas y compartes todos tus diplomas."
          : `Pagas una vez y tienes acceso hasta ${HASTA_TEXTO}.`;
  const p = U.plan;
  const yaLoTiene = !U.esRegalo && S.plan && asientos(S.plan) >= PLANES[p].asientos;
  const rebaja = Boolean(codigoDePago(p, U.esRegalo));
  const etiqueta = `${U.esRegalo ? "Regalar por" : "Pagar"} ${mostrado(p, U.esRegalo)}`;
  // En un regalo en dólares quedan anotados los códigos que ya había, para reconocer el nuevo al volver de Polar.
  const guardarRegalo = (dolares = false) => { try { localStorage.setItem(CLAVE_REGALO, JSON.stringify({ para: U.para, mensaje: U.mensaje, antes: dolares && U.esRegalo ? S.regalos.map((r) => r.codigo) : undefined })); } catch {} };
  const destino = `/api/metas/pagar?plan=${p}${U.esRegalo ? "&regalo=1" : ""}&acepta=1`;
  const destinoPesos = rebaja ? `${destino}&codigo=${encodeURIComponent(codigoDePago(p, U.esRegalo))}` : destino;
  const enDolares = () => {
    const a = enlace(etiqueta, `${destino}&moneda=usd`, "btn main");
    a.addEventListener("click", (e) => {
      if (!acepto()) { e.preventDefault(); return pedirCasilla(); }
      guardarRegalo(true);
      medirPago("USD", PLANES[p].usd);
    });
    return a;
  };
  // Sale antes de cambiar de página. Sin cuenta todavía falta registrarse antes de llegar al pago.
  const medirPago = (moneda: "COP" | "USD", valor: number) =>
    medir("metas_pago_iniciado", { plan: p, regalo: U.esRegalo, moneda, valor, con_cuenta: MODO === "cuenta" }, { send_instantly: true, transport: "sendBeacon" });
  const acepto = () => (U.esRegalo ? aceptaRegalo : aceptaPago);
  const pedirCasilla = () => { medir("metas_falta", { que: "casilla", pantalla: "planes" }); toast("Marca la casilla para pagar."); };
  const condicion = h("label", { class: "consent" },
    h("input", { type: "checkbox", id: "acepta", checked: acepto(), onchange: (e: Event) => {
      const marcada = (e.target as HTMLInputElement).checked;
      if (U.esRegalo) aceptaRegalo = marcada; else aceptaPago = marcada;
    } }),
    h("span", null, (U.esRegalo ? raiz.dataset.aceptaRegalo : raiz.dataset.acepta)!, " ", enlace("Términos", "/terminos", "", true), "."));
  let pagar: HTMLElement;
  if (hoy() > HASTA) pagar = h("p", { class: "aviso" }, "Los planes del año ya cerraron.");
  else if (MODO === "local" && PREVIA) pagar = btn(etiqueta, () => (acepto() ? activarEnPrevia(p, U.esRegalo) : pedirCasilla()), "main");
  else if (moneda === "USD") pagar = enDolares();
  else {
    pagar = enlace(etiqueta, destinoPesos, "btn main");
    pagar.addEventListener("click", (e) => {
      if (!acepto()) { e.preventDefault(); return pedirCasilla(); }
      guardarRegalo();
      medirPago("COP", pesosDe(p, U.esRegalo));
    });
  }
  return [
    link("Volver", () => (S.items.length ? ir("inicio", { porque: "", aviso: "" }) : S.borradores?.length && !S.plan ? ir("guardar", { aviso: "" }) : location.assign("/metas"))),
    U.aviso ? h("div", { class: "aviso", role: "status" }, U.aviso) : null,
    h("h1", null, "Un solo pago"),
    h("p", null, porque),
    h("div", { class: "tabs" },
      chip("Para mí", !U.esRegalo, () => { U.esRegalo = false; pintar(); }),
      chip("Es un regalo", U.esRegalo, () => { if (!U.esRegalo) medir("metas_regalo_elegido", { plan: p }); U.esRegalo = true; pintar(); })),
    h("div", { class: "stack" }, (Object.keys(PLANES) as ClavePlan[]).map((k) =>
      h("button", { type: "button", class: "opt", "aria-pressed": String(p === k), onclick: () => { if (k !== p) medir("metas_plan_elegido", { plan: k, regalo: U.esRegalo }); U.plan = k; pintar(); } },
        h("span", null, h("b", null, `${PLANES[k].nombre}, ${mostrado(k, U.esRegalo)}`), h("small", null, moneda === "COP" && conDescuento(k, U.esRegalo) ? `Antes ${precio(k)}. ${PLANES[k].linea}` : PLANES[k].linea))))),
    U.esRegalo ? [
      campoTexto("para", "Para quién es", { maxlength: "30", value: U.para, oninput: (e: Event) => { U.para = (e.target as HTMLInputElement).value; } }),
      h("label", { class: "campo", for: "mensaje" }, "Tu mensaje"),
      h("textarea", { id: "mensaje", rows: "2", maxlength: "90", oninput: (e: Event) => { U.mensaje = (e.target as HTMLTextAreaElement).value; } }, U.mensaje),
    ] : null,
    yaLoTiene
      ? h("div", { class: "aviso", style: "margin-top:20px" }, `Ya tienes el plan ${PLANES[S.plan!.id].nombre}. `, link("Ver mi plan", () => ir("plan")))
      : h("div", { style: "margin-top:20px" }, hoy() > HASTA ? null : condicion, h("div", { class: "stack", style: "margin-top:16px" }, pagar, otraMoneda())),
    h("p", { class: "muted", style: "margin-top:12px" }, moneda === "COP" ? "Se paga en pesos con Wompi. No se renueva." : "Se paga en dólares con Polar. No se renueva."),
    conPuntos(acepto, pedirCasilla, () => medirPago("COP", CON_PUNTOS.centavosMitad / 100)),
    tarjetaInvita(),
    S.regalos.length ? [
      h("h2", null, "Mis códigos sin usar"),
      S.regalos.map((r) => h("button", { type: "button", class: "opt", style: "margin-bottom:8px", onclick: () => ir("regalo", { codigo: r.codigo }) },
        h("span", null, h("b", null, r.codigo), h("small", null, `Plan ${PLANES[r.plan].nombre}. Ver la tarjeta`)))),
    ] : null,
    h("div", { style: "text-align:center;margin-top:8px" }, link("Tengo un código", () => ir("canjear"))),
  ];
}

const urlCanje = (codigo: string) => `${location.origin}${APP}?v=canjear&codigo=${encodeURIComponent(codigo)}`;

function pantallaRegalo() {
  const r = S.regalos.find((x) => x.codigo === U.codigo) ?? S.regalos[0];
  const texto = `Te regalo Metas y propósitos del año, de LuciRMe AI. Tu código es ${r.codigo}. Actívalo aquí ${urlCanje(r.codigo)}`;
  const imagen = bloqueImagen(() => tarjetaRegalo(r.codigo, r.plan, U.para.trim(), U.mensaje.trim()), "regalo.png", "Tarjeta de regalo con el código");
  const nota = h("p", { class: "muted", role: "status" });
  return [
    h("h1", null, "Tu regalo está listo"),
    h("p", null, "Envía la tarjeta a quien quieras."),
    imagen.img,
    campoTexto("para", "Para quién es", { maxlength: "30", value: U.para, oninput: (e: Event) => { U.para = (e.target as HTMLInputElement).value; imagen.actualizar(); } }),
    campoTexto("mensaje", "Tu mensaje", { maxlength: "90", value: U.mensaje, oninput: (e: Event) => { U.mensaje = (e.target as HTMLInputElement).value; imagen.actualizar(); } }),
    h("div", { class: "code", style: "margin-top:16px" }, r.codigo),
    h("div", { class: "stack" },
      btn("Descargar tarjeta", () => { medir("metas_compartida", { que: "regalo", red: "descarga" }); const f = imagen.archivo(); if (f) descargar("regalo.png", f); nota.textContent = f ? "Tarjeta descargada." : "Mantén presionada la imagen para guardarla."; }, "teal"),
      alTocar(enlace("Enviar por WhatsApp", `https://wa.me/?text=${encodeURIComponent(texto)}`, "btn", true), () => medir("metas_compartida", { que: "regalo", red: "WhatsApp" })),
      btn("Copiar texto", () => { medir("metas_compartida", { que: "regalo", red: "copiar" }); copiar(texto, nota); }), nota,
      link(S.items.length ? "Ir a mis metas" : "Volver al inicio", () => (S.items.length ? ir("inicio") : location.assign("/metas")))),
  ];
}

function pantallaPlan() {
  const plan = S.plan!;
  const p = PLANES[plan.id];
  const libres = p.asientos - plan.miembros.length - plan.nombres.length;
  const nombreNuevo = h("input", { type: "text", id: "persona", maxlength: "20", placeholder: "Nombre" }) as HTMLInputElement;
  const cambiarNombres = async (nombre: string, quitar: boolean) => {
    if (MODO === "cuenta") { if (!(await hacer({ accion: "nombres", nombre, quitar }))) return; }
    else {
      S = { ...S, plan: { ...plan, nombres: quitar ? plan.nombres.filter((x) => x !== nombre) : [...plan.nombres, nombre] } };
      guardarLocal(S);
    }
    pintar();
  };
  return [
    h("h1", null, plan.plus ? "Metas viene en tu Premium Plus" : `Tu plan ${p.nombre} está activo`),
    h("p", null, `${plan.plus ? "Acceso mientras Premium Plus siga activo." : `Acceso hasta ${HASTA_TEXTO}.`} Crea las metas y propósitos que quieras y descarga todos tus diplomas.`),
    p.asientos > 1 ? tarjeta("tint", "--c:#0F766E",
      h("h3", null, plan.id === "pareja" ? "Tu pareja" : "Tu familia"),
      h("div", { class: "row", style: "margin:10px 0" }, plan.miembros.map((m) => h("span", { class: "chip" }, m.yo ? "Tú" : m.nombre))),
      plan.codigo ? [
        h("p", null, libres > 0 ? `Quien tenga cuenta entra con este código y puede sumar en lo que compartas.` : "Tu plan ya no tiene cupos libres."),
        h("div", { class: "code" }, plan.codigo),
        libres > 0 ? alTocar(enlace("Invitar por WhatsApp", `https://wa.me/?text=${encodeURIComponent(`Hagamos juntos las metas y propósitos del año. Entra aquí ${urlCanje(plan.codigo)}`)}`, "btn", true), () => medir("metas_compartida", { que: "grupo", red: "WhatsApp" })) : null,
      ] : null,
      plan.titular && plan.id === "familia" ? [
        h("label", { class: "campo", for: "persona" }, "Personas sin cuenta, como un niño"),
        h("div", { class: "row" }, plan.nombres.map((n) => h("button", { type: "button", class: "chip", onclick: () => cambiarNombres(n, true) }, `Quitar a ${n}`))),
        libres > 0 ? [nombreNuevo, h("div", { style: "margin-top:12px" }, btn("Agregar", () => { const v = nombreNuevo.value.trim(); if (v) cambiarNombres(v, false); }, "small"))] : null,
      ] : null,
      h("p", { style: "margin:14px 0 0" }, "Tus metas y propósitos son privados. El grupo ve solo los que compartas, abriendo cada uno y tocando Compartir en casa.")) : null,
    btn(S.items.length ? "Ir a mis metas" : "Crear mi primera meta", () => (S.items.length ? ir("inicio") : ir("nueva", { clase: "meta" })), "main"),
    h("div", { class: "row", style: "justify-content:center;margin-top:12px" },
      link("Regalar un plan", () => ir("planes", { porque: "", esRegalo: true })),
      S.regalos.length ? link("Mis códigos sin usar", () => ir("regalo", { codigo: "" })) : null),
  ];
}

function pantallaCanjear() {
  // El código que salió aquí ya viene escrito.
  if (!U.codigo && !S.plan) U.codigo = leerGratis();
  const campo = h("input", { type: "text", id: "codigo", autocapitalize: "characters", placeholder: "M27 ABCD EFGH", value: U.codigo, oninput: (e: Event) => { U.codigo = (e.target as HTMLInputElement).value; } });
  const nota = h("p", { class: "muted", role: "alert" });
  // El de descuento no necesita cuenta. Se guarda y se usa al pagar.
  const esRebaja = () => {
    if (!esCodigoDescuento(U.codigo)) return false;
    if (!hayDescuento()) { medir("metas_codigo_rechazado", { motivo: "vencido" }); nota.textContent = "Ese código ya venció."; return true; }
    if (S.plan) { nota.textContent = "Ya tienes un plan."; return true; }
    aplicarDescuento("escrito");
    U.codigo = "";
    if (U.borradores.length) ir(MODO === "local" ? "cuenta" : "guardar");
    else { ir("nueva"); toast("Listo. Arma tu plan y al guardar pagas la mitad."); }
    return true;
  };
  const activar = async () => {
    if (esRebaja()) return;
    const limpio = U.codigo.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^M27[A-Z0-9]{8}$/.test(limpio)) { medir("metas_codigo_rechazado", { motivo: "no-valido" }); nota.textContent = "Revisa el código. Empieza por M27 y tiene dos grupos de cuatro."; return; }
    const codigo = `M27 ${limpio.slice(3, 7)} ${limpio.slice(7)}`;
    if (MODO === "cuenta") {
      if (!(await hacer({ accion: "canjear", codigo, autorizo: true }))) return;
    } else {
      const r = S.regalos.find((x) => x.codigo === codigo);
      const plan = r?.plan ?? "personal";
      S = { ...S, regalos: S.regalos.filter((x) => x.codigo !== codigo), plan: { id: plan, titular: true, codigo: PLANES[plan].asientos > 1 ? codigo : null, miembros: [{ nombre: miNombre(), yo: true }], nombres: [] } };
      guardarLocal(S);
    }
    confeti(36);
    const pendiente = leerPendiente();
    if (MODO === "cuenta" && pendiente?.guardar && S.plan) { U.codigo = ""; return pasarPendiente(pendiente); }
    if (!estrenar()) ir("plan", { codigo: "" });
  };
  const sinCuenta = MODO === "local" && !PREVIA;
  return [
    link("Volver", () => (S.items.length ? ir("inicio") : location.assign("/metas"))),
    !S.plan && (U.borradores.length || leerGratis()) ? guiaPasos(4, `Último paso. Revisa tu código y toca ${MODO === "local" && !PREVIA ? "Entrar y activar" : "Activar"}.`, "gratis") : null,
    h("h1", null, "Activa tu código"),
    h("label", { class: "campo", for: "codigo" }, "Escribe tu código"),
    campo, nota,
    sinCuenta ? [
      h("p", null, "Para activarlo necesitas tu cuenta. Es gratis."),
      btn("Entrar y activar", () => { if (!esRebaja()) medir("metas_entrar_tocado", { desde: "canjear" }, AL_SALIR), location.assign(`${raiz.dataset.entrar}?crear=1&redirect_url=${encodeURIComponent(`${APP}?v=canjear${U.codigo ? `&codigo=${encodeURIComponent(U.codigo)}` : ""}`)}`); }, "main"),
    ] : [
      MODO === "cuenta" && !autorizado ? aviso() : null,
      h("div", { style: "margin-top:20px" }, btn("Activar", activar, "main")),
    ],
  ];
}

// ---------- importar lo del navegador a la cuenta ----------
async function pasarALaCuenta(local: Estado) {
  if (!(await hacer({ accion: "importar", items: local.items, nombre: local.nombre, autorizo: true }))) return;
  try { localStorage.removeItem(CLAVE); } catch {}
  U.vista = "inicio";
  leerDireccion();
  pintar();
}
function pantallaImportar() {
  const local = leerLocal();
  return [
    h("h1", null, "Guarda lo que ya creaste"),
    h("p", null, "Esto está en tu navegador. Pásalo a tu cuenta para no perderlo."),
    local.items.map((i) => tarjeta("tint", tinte(i), h("h3", null, i.titulo), h("p", { style: "margin:0" }, textoAvance(i, hoy())))),
    autorizado ? null : aviso(),
    h("div", { class: "stack", style: "margin-top:20px" },
      btn("Guardar en mi cuenta", () => pasarALaCuenta(local), "main"),
      link("Ahora no", () => { U.vista = "inicio"; leerDireccion(); pintar(); })),
  ];
}

// ---------- recorrido corto ----------
// La primera vez en el inicio pregunta si quiere ver dónde está todo. No tapa la pantalla y se salta en cualquier paso.
let pasoRecorrido = -1;
let recorridoVisto = (() => { try { return localStorage.getItem(CLAVE_RECORRIDO) === "1"; } catch { return true; } })();
const pasosRecorrido = (): [string, string][] => [
  ["ano", "Aquí ves tu nivel y cómo va tu año."],
  ["hoy", "Marca tus propósitos de hoy y anota los avances de tus metas."],
  ["sumar", "Con estos botones sumas más propósitos y metas."],
  ["rituales", "Aquí está tu lista de rituales para el 31."],
  ["nav", "Abajo están tus diplomas y la imagen para compartir."],
];
const senalar = <T extends Node | null>(el: T, paso: string) => { if (el) (el as unknown as HTMLElement).dataset.recorrido = paso; return el; };

function terminarRecorrido() {
  recorridoVisto = true;
  pasoRecorrido = -1;
  try { localStorage.setItem(CLAVE_RECORRIDO, "1"); } catch {}
  dibujarRecorrido();
}
function verRecorrido() {
  recorridoVisto = false;
  pasoRecorrido = 0;
  dibujarRecorrido(true);
}
function dibujarRecorrido(moverse = false) {
  raiz.querySelectorAll(".senalado").forEach((e) => e.classList.remove("senalado"));
  const toca = U.vista === "inicio" && !recorridoVisto && !capa.firstChild;
  app.classList.toggle("con-recorrido", toca);
  if (!toca) return guia.replaceChildren();
  const pasos = pasosRecorrido();
  const paso = pasos[pasoRecorrido];
  const destino = paso && (paso[0] === "nav" ? barra : app.querySelector<HTMLElement>(`[data-recorrido="${paso[0]}"]`));
  if (destino) {
    destino.classList.add("senalado");
    if (moverse && paso[0] !== "nav") destino.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }
  const ultimo = pasoRecorrido === pasos.length - 1;
  const seguir = btn(!paso ? "Mostrarme" : ultimo ? "Listo" : "Siguiente", () => {
    if (ultimo) return terminarRecorrido();
    pasoRecorrido++;
    dibujarRecorrido(true);
    guia.querySelector<HTMLElement>(".btn")?.focus({ preventScroll: true });
  }, "small teal");
  guia.replaceChildren(h("div", { class: "recorrido", role: "region", "aria-label": "Recorrido" },
    h("p", { "aria-live": "polite" }, paso ? paso[1] : "¿Te muestro dónde está todo?"),
    h("div", { class: "row between" },
      ultimo ? h("small", null, `${pasos.length} de ${pasos.length}`) : link("Saltar", terminarRecorrido),
      paso && !ultimo ? h("small", null, `${pasoRecorrido + 1} de ${pasos.length}`) : null,
      seguir)));
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && guia.firstChild) terminarRecorrido(); });

// ---------- reportar un problema ----------
const PANTALLA_DICE: Partial<Record<Vista, string>> = { nueva: "Crear", resumen: "Resumen", inicio: "Hoy", detalle: "Detalle", diplomas: "Diplomas", compartir: "Compartir", planes: "Planes", regalo: "Regalo", plan: "Mi plan", canjear: "Canjear código", foto: "Cargar foto", revisar: "Revisar foto", rituales: "Rituales", cuenta: "Guardar plan", guardar: "Guardar plan" };

function hojaReporte(pantalla: string) {
  const nota = h("p", { class: "muted", role: "alert" });
  const que = h("textarea", { id: "reporte", rows: "4", maxlength: "1000" }) as HTMLTextAreaElement;
  const correo = h("input", { type: "email", id: "reporte-correo", maxlength: "120", autocomplete: "email" }) as HTMLInputElement;
  const trampa = h("input", { type: "text", name: "sitio", tabindex: "-1", autocomplete: "off", "aria-hidden": "true", style: "position:absolute;left:-9999px" }) as HTMLInputElement;
  const enviar = btn("Enviar reporte", async () => {
    if (que.value.trim().length < 3) { nota.textContent = "Escribe qué pasó para enviarlo."; return que.focus(); }
    if (correo.value.trim() && !/^\S+@\S+\.\S+$/.test(correo.value.trim())) { nota.textContent = "Revisa tu correo."; return correo.focus(); }
    enviar.disabled = true;
    nota.textContent = "Enviando tu reporte.";
    const r = await fetch("/api/metas/reportar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: que.value, correo: correo.value, pantalla, sitio: trampa.value }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok || !d?.ok) { enviar.disabled = false; nota.textContent = d?.error || "No pudimos enviarlo. Intenta de nuevo."; falla("reporte", nota.textContent!); return; }
    medir("metas_reporte", { pantalla });
    hoja(
      h("h2", { style: "margin-top:0" }, "Gracias. Recibimos tu reporte."),
      d.simulado ? h("p", null, "En la vista previa no se envía el correo.") : correo.value.trim() ? h("p", null, "Si hace falta, te escribimos a ese correo.") : null,
      btn("Cerrar", cerrarHoja, "main"));
  }, "main") as HTMLButtonElement;
  hoja(
    h("h2", { style: "margin-top:0" }, "Reportar un problema"),
    h("label", { class: "campo", for: "reporte" }, "¿Qué pasó?"), que,
    h("label", { class: "campo", for: "reporte-correo" }, "Tu correo, si quieres respuesta"), correo,
    trampa, nota,
    h("div", { class: "stack", style: "margin-top:14px" }, enviar, btn("Cancelar", cerrarHoja)));
  que.focus({ preventScroll: true });
}

const pieReporte = () => (U.vista === "cargando" ? null : h("p", { style: "text-align:center;margin-top:24px" },
  link("Reportar un problema", () => hojaReporte(PANTALLA_DICE[U.vista] ?? U.vista))));

// ---------- pintar ----------
const PANTALLAS: Record<Vista, () => Hijo[]> = {
  cargando: () => [h("p", { class: "muted", role: "status" }, "Cargando tus metas")],
  importar: pantallaImportar, nueva, resumen, calendario, inicio, detalle,
  diplomas: pantallaDiplomas, compartir: pantallaCompartir, planes, regalo: pantallaRegalo, plan: pantallaPlan, canjear: pantallaCanjear,
  foto: pantallaFoto, revisar: pantallaRevisar, rituales, cuenta: pantallaPagar, guardar: pantallaGuardar,
};
/** La última pantalla pintada, para contar cada entrada a los planes una vez y no en cada repintado. */
let vistaPintada = "";
function pintar() {
  if (U.vista === "cuenta" && MODO === "cuenta") U.vista = "guardar";
  if (U.vista === "guardar" && MODO === "local") U.vista = "cuenta";
  if ((U.vista === "cuenta" || U.vista === "guardar") && !leerPendiente() && !U.borradores.length) U.vista = S.items.length ? "inicio" : "nueva";
  if (["inicio", "detalle", "diplomas", "compartir", "calendario"].includes(U.vista) && !S.items.length) U.vista = "nueva";
  if (U.vista === "resumen" && !U.borradores.length) U.vista = "nueva";
  if (U.vista === "regalo" && !S.regalos.length) U.vista = "planes";
  if (U.vista === "plan" && !S.plan) U.vista = "planes";
  if (U.vista === "revisar" && !F.length) U.vista = "foto";
  if ((U.vista === "cuenta" || U.vista === "guardar") && !S.plan && vistaPintada !== U.vista) medir("metas_planes_vistos", { plan: U.plan, regalo: false, motivo: "guardar", con_cuenta: MODO === "cuenta" });
  if (U.vista === "planes" && vistaPintada !== "planes") medir("metas_planes_vistos", { plan: U.plan, regalo: U.esRegalo, motivo: U.porque || "directo", con_cuenta: MODO === "cuenta" });
  // La app cambia de pantalla sin cambiar de ruta, así que PostHog no las ve solo.
  if (U.vista !== "cargando" && vistaPintada !== U.vista) medir("metas_pantalla", { pantalla: U.vista, con_cuenta: MODO === "cuenta", con_plan: Boolean(S.plan) });
  vistaPintada = U.vista;
  app.replaceChildren(...([PANTALLAS[U.vista](), pieReporte()] as any[]).flat(Infinity).filter(Boolean));
  const pestanas: [Vista, string][] = [["inicio", "Hoy"], ["diplomas", "Diplomas"], ["compartir", "Compartir"]];
  barra.hidden = !pestanas.some(([v]) => v === U.vista);
  barra.replaceChildren(h("div", null, pestanas.map(([v, l]) => h("button", { type: "button", "aria-current": U.vista === v ? "page" : null, onclick: () => ir(v, v === "compartir" ? { compartirId: "" } : {}) }, l))));
  dibujarRecorrido();
}

function regreso() {
  try {
    const antes = Number(localStorage.getItem(CLAVE_VISITA));
    if (antes && Date.now() - antes >= 7 * 86_400_000) medir("metas_regreso", { dias: Math.floor((Date.now() - antes) / 86_400_000) });
    localStorage.setItem(CLAVE_VISITA, String(Date.now()));
  } catch {}
}

// Polar vuelve siempre a la misma dirección, sea para uno o para regalar. El regalo se reconoce por lo anotado al pagar.
function volverDeDolares() {
  let anotado: { antes?: unknown; para?: string; mensaje?: string } | null = null;
  try { anotado = JSON.parse(localStorage.getItem(CLAVE_REGALO) ?? "null"); } catch {}
  const antes = anotado?.antes;
  if (MODO !== "cuenta" || !Array.isArray(antes)) {
    // Si el pago en dólares ya quedó aplicado, no hay nada pendiente que avisar.
    if (S.plan) U.aviso = "";
    return;
  }
  const nuevo = S.regalos.find((r) => !antes.includes(r.codigo));
  if (!nuevo) { U.vista = "planes"; U.esRegalo = true; return; }
  try { localStorage.setItem(CLAVE_REGALO, JSON.stringify({ para: anotado!.para, mensaje: anotado!.mensaje })); } catch {}
  Object.assign(U, { vista: "regalo", codigo: nuevo.codigo, aviso: "" });
  history.replaceState(history.state, "", direccion("regalo"));
}

/** Lo escrito como una meta, ya entendido. Sin cifra de plata queda abierto para preguntar cuánto. */
function comoEscrita(titulo: string): Borrador {
  const { tipo, meta } = leerEscrita(titulo);
  if (tipo === "propia" || !meta) abiertos.add(tipo);
  return { tipo, titulo, meta, porSemana: 0 };
}

/** Lo tocado o escrito en la portada llega ya armado, con el número a la vista para cambiarlo. */
function recibirEscrita(yaPidioGuardar: boolean) {
  let titulo = "";
  let tocadas: ClaveTipo[] = [];
  try {
    titulo = (sessionStorage.getItem("lucirme-metas-escrita") ?? "").trim().slice(0, 40);
    sessionStorage.removeItem("lucirme-metas-escrita");
    tocadas = String(sessionStorage.getItem("lucirme-metas-tocadas") ?? "").split(",").filter(esTipo).filter((k) => tipoDe(k).clase === "meta" && !PROPIOS.includes(k));
    sessionStorage.removeItem("lucirme-metas-tocadas");
  } catch {}
  if (!titulo && !tocadas.length) return;
  // Si ya tenía cosas armadas sin guardar, lo nuevo se suma.
  const nuevas = tocadas.filter((k) => !U.borradores.some((b) => b.tipo === k))
    .map((k): Borrador => ({ tipo: k, titulo: tipoDe(k).nombre, meta: tipoDe(k).opciones![1][1], porSemana: 0 }));
  if (titulo && !U.borradores.some((b) => b.titulo === titulo)) {
    const escrita = comoEscrita(titulo);
    // Si tocó Ahorrar y además escribió cuánto, queda una sola.
    const i = nuevas.findIndex((b) => b.tipo === escrita.tipo);
    if (i >= 0) nuevas.splice(i, 1);
    nuevas.unshift(escrita);
  }
  if (nuevas.length) empezoPrimera(titulo ? "propia" : "lista", nuevas[0].tipo);
  U.borradores = [...nuevas, ...U.borradores];
  E = tiposDe(U.borradores);
  U.vista = "resumen";
  if (yaPidioGuardar) recordarArmado(true);
  history.replaceState(history.state, "", direccion("resumen"));
}

async function arrancar() {
  try {
    const r = JSON.parse(localStorage.getItem(CLAVE_REGALO) ?? "null");
    if (r) { U.para = String(r.para ?? "").slice(0, 30); U.mensaje = String(r.mensaje ?? "").slice(0, 90); }
  } catch {}
  F = leerBorradorFoto();
  R = leerRituales();
  try { U.descuento = esCodigoDescuento(localStorage.getItem(CLAVE_CODIGO)); } catch {}
  pintar();
  let vista: Vista | null = null;
  if (MODO === "cuenta") {
    try { await api(); }
    catch {
      falla("cargar", "No pudimos cargar tus metas.");
      app.replaceChildren(h("p", null, "No pudimos cargar tus metas."), btn("Intentar de nuevo", () => location.reload(), "main"));
      return;
    }
    const local = leerLocal();
    if (local.items.length && !S.items.some((i) => i.mia)) vista = "importar";
  } else S = leerLocal();
  const pago = leerDireccion();
  if (pago === "ok" && S.plan) U.activado = "pago";
  if (pago === "no" || pago === "codigo" || pago === "pendiente") medir("metas_pago_no_completado", { motivo: pago === "no" ? "no-disponible" : pago });
  // Se puede llegar con el código ya puesto en el enlace.
  if (esCodigoDescuento(U.codigo)) { U.codigo = ""; if (hayDescuento()) aplicarDescuento("enlace"); if (U.vista === "canjear") U.vista = "inicio"; }
  const pendiente = leerPendiente();
  if (pendiente) { try { U.sinGuardar = !sessionStorage.getItem(CLAVE_AQUI); sessionStorage.setItem(CLAVE_AQUI, "1"); } catch {} }
  U.nombre = S.nombre || pendiente?.nombre || "";
  let seguir = false;
  if (pendiente) {
    U.borradores = comoBorradores(pendiente.items);
    E = tiposDe(U.borradores);
    const reciente = Date.now() - pendiente.ms < 3_600_000;
    if (pendiente.pagar) { U.plan = pendiente.pagar.plan; if (reciente) aceptaPago = true; }
    const volvio = U.vista === "guardar" || U.vista === "nueva" || (U.vista === "inicio" && (MODO === "cuenta" || !S.items.length));
    // Quien vuelve sin cuenta ve su plan armado, y el precio al tocar Guardar.
    if (volvio && MODO === "local") U.vista = U.vista === "guardar" ? "cuenta" : "resumen";
    else if (volvio) {
      vista = null;
      U.vista = "guardar";
      // Solo sigue sin preguntar lo que se autorizó hace menos de un día en este navegador.
      seguir = pendiente.guardar && pendiente.autorizo && Date.now() - pendiente.ms < 86_400_000;
    }
  } else if (MODO === "cuenta" && !S.plan && S.borradores?.length) {
    // Armado y sin pagar, por ejemplo al volver de un pago que no se terminó.
    U.sinGuardar = true;
    U.borradores = comoBorradores(S.borradores);
    E = tiposDe(U.borradores);
    if (U.vista === "guardar" || (U.vista === "planes" && pago) || ((U.vista === "inicio" || U.vista === "nueva") && !S.items.length)) U.vista = "guardar";
  }
  if (vista === "importar") U.vista = "importar";
  else recibirEscrita(pendiente?.guardar === true);
  if (new URLSearchParams(location.search).get("pago") === "pendiente") volverDeDolares();
  pintar();
  try {
    const boton = sessionStorage.getItem("lucirme-metas-empezar");
    if (boton) { sessionStorage.removeItem("lucirme-metas-empezar"); medir("metas_empezar_tocado", { boton }); }
  } catch {}
  if (new URLSearchParams(location.search).get("reportar") === "1") {
    history.replaceState(history.state, "", direccion(U.vista));
    hojaReporte("Portada");
  }
  if (S.items.length) regreso();
  if (hayRegalo() && !S.plan && !leerGratis()) {
    void fetch("/api/metas/regalo").then((r) => r.json()).then((d) => { if (d?.abierto === false) { U.sinCupos = true; pintar(); } }).catch(() => {});
  }
  retomarGratis();
  if (estrenar()) return;
  if (!seguir || !pendiente) return;
  if (S.plan) return pasarPendiente(pendiente);
  // Recién entró: lo armado pasa a la cuenta y, si ya había tocado Pagar, sigue al cobro.
  if (!(await traerLocal())) return;
  if (pendiente.nombre && pendiente.nombre !== S.nombre) await hacer({ accion: "nombre", nombre: pendiente.nombre });
  if (!(await hacer({ accion: "borrador", items: pendiente.items, autorizo: true }))) return;
  // Creó la cuenta para activar su código gratis. Se activa solo y lo armado queda guardado.
  if (pendiente.gratis) await usarGratis();
  if (estrenar()) return;
  guardarPendiente(null);
  if (pendiente.pagar && Date.now() - pendiente.ms < 3_600_000 && hoy() <= HASTA) location.assign(urlPago(pendiente.pagar.plan, pendiente.pagar.usd, pendiente.pagar.codigo === true ? codigoDePago(pendiente.pagar.plan) : ""));
  else pintar();
}
arrancar();
