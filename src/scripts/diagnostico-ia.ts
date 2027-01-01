// El diagnóstico en el navegador: pinta las pantallas, guarda por la API y mide cada paso.
// A la medición nunca van nombres, respuestas ni textos de nadie.
import qrcode from "./vendor/qrcode.js";
import { compartirInvitacion, medirInvitacion, pedirCodigo } from "./invitar-resultado.ts";
import { accionInicial, cabecera, enlaceResponder, fill, m, nombreEquipo, num, pasosResponder, pie, respuestaFija, resumenTexto, t, ventanaPago, vista, type Estado, type Idioma } from "../lib/diagnostico-ia/vistas.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
let S: Estado = JSON.parse($("diag-estado")!.textContent!);

const medir = (evento: string, props: Record<string, unknown> = {}) => (window as any).posthog?.capture(evento, { producto: "diagnostico-ia", ...props });

const api = async (ruta: string, cuerpo: Record<string, unknown>) => {
  const r = await fetch(`/api/diagnostico-ia/${ruta}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: S.lang, ...cuerpo }) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, ...j } as any;
};

const guardado = (clave: string) => { try { return JSON.parse(localStorage.getItem(clave) || "null"); } catch { return null; } };
const guardar = (clave: string, v: unknown) => { try { v === null ? localStorage.removeItem(clave) : localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const claveResultado = () => `diag-r-${S.slug}-${S.ola}`;

/* Campo de puntos */
const COLOR_NIVEL = [3, 2, 1, 0];
function acomodarPuntos() {
  const caja = $("puntos");
  if (!caja) return;
  const grupos: { label: string; niveles: number[] }[] = JSON.parse(caja.dataset.grupos || "[]");
  const W = caja.clientWidth, angosto = W < 440;
  const anchoLabel = angosto ? 104 : 150, celda = angosto ? 17 : 19;
  const total = [0, 1, 2, 3].map((l) => grupos.reduce((x, g) => x + g.niveles[l], 0));
  // Cada punto conserva su color al cambiar de vista, así se ve cómo se mueve.
  const cuantos = total.reduce((a, b) => a + b, 0);
  while (caja.querySelectorAll("i.dot").length < cuantos) caja.appendChild(Object.assign(document.createElement("i"), { className: "dot" }));
  const dots = [...caja.querySelectorAll<HTMLElement>("i.dot")];
  const libres: HTMLElement[][] = [[], [], [], []];
  let k = 0;
  for (const l of COLOR_NIVEL) for (let n = 0; n < total[l]; n++) { const d = dots[k++]; d.className = `dot l${l}`; libres[l].push(d); }
  dots.slice(k).forEach((d) => (d.style.opacity = "0"));
  caja.querySelectorAll(".dlabel").forEach((e) => e.remove());
  const porFila = Math.max(1, Math.floor((W - anchoLabel - 36) / celda));
  let y = 0;
  for (const g of grupos) {
    const n = g.niveles.reduce((a, b) => a + b, 0);
    const filas = Math.max(1, Math.ceil(n / porFila));
    const etiqueta = Object.assign(document.createElement("span"), { className: "dlabel", textContent: g.label });
    etiqueta.style.cssText = `top:${y}px;width:${anchoLabel - 8}px`;
    const cuenta = Object.assign(document.createElement("span"), { className: "dlabel dcount", textContent: String(n) });
    cuenta.style.cssText = `top:${y}px;right:0`;
    caja.append(etiqueta, cuenta);
    let p = 0;
    for (const l of COLOR_NIVEL) for (let j = 0; j < g.niveles[l]; j++) {
      const d = libres[l].shift()!;
      d.style.opacity = "1";
      d.style.transform = `translate(${anchoLabel + (p % porFila) * celda}px,${y + Math.floor(p / porFila) * celda + 3}px)`;
      p++;
    }
    y += filas * celda + 14;
  }
  caja.style.height = `${Math.max(0, y - 8)}px`;
}

function dibujarQR() {
  const caja = $("qr");
  if (!caja) return;
  const q = qrcode(0, "M");
  q.addData(enlaceResponder(S));
  q.make();
  caja.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

/* Invitar tras un resultado. Cada tarjeta se cuenta vista una sola vez. */
let codigoInvita: string | undefined;
const invitacionesVistas = new Set<string>();
function prepararInvitacion() {
  const lugar = document.querySelector<HTMLElement>("[data-invitacion]")?.dataset.invitacion as "diagnostico" | "informe" | undefined;
  if (!lugar || invitacionesVistas.has(lugar)) return;
  invitacionesVistas.add(lugar);
  if (S.sesion) pedirCodigo().then((c) => { codigoInvita = c; });
  medirInvitacion("invitacion_vista", lugar, Boolean(S.sesion));
}

async function enviarInvitacion(lugar: "diagnostico" | "informe") {
  medirInvitacion("invitacion_tocada", lugar, Boolean(S.sesion));
  const r = await compartirInvitacion({ ruta: "/diagnostico-ia", lugar, codigo: codigoInvita, mensaje: m(S).invMensaje });
  const aviso = $("inv-aviso");
  if (aviso) aviso.textContent = r === "copiado" ? m(S).invCopiado : r === "compartido" || r === "cancelado" ? "" : r;
}

function despues() { acomodarPuntos(); dibujarQR(); prepararInvitacion(); }

/** Vuelve a pintar. Con arriba, la página sube y el título nuevo recibe el foco. */
function pintar(arriba = false) {
  const y = window.scrollY;
  const activo = document.activeElement?.id;
  document.documentElement.lang = S.lang;
  $("diag-top")!.innerHTML = cabecera(S);
  $("diag-vista")!.innerHTML = vista(S);
  $("diag-pie")!.innerHTML = pie(S);
  despues();
  window.scrollTo(0, arriba ? 0 : y);
  if (arriba) $("q-title")?.focus({ preventScroll: true });
  else if (activo) $(activo)?.focus({ preventScroll: true });
}

let aviso = 0;
function avisar(texto: string) {
  const el = $("toast")!;
  el.textContent = texto;
  el.classList.add("show");
  clearTimeout(aviso);
  aviso = window.setTimeout(() => el.classList.remove("show"), 1800);
}

function textoACopiar(que: string): string {
  const T = t(S);
  const v = { team: S.nombre ?? nombreEquipo(S), link: enlaceResponder(S) };
  if (que === "link") return v.link;
  if (que === "wa") return fill(T.share.waText, v);
  if (que === "mail") return `${T.share.mailSubject}\n\n${fill(T.share.mailText, v)}`;
  if (que === "remind") return fill(T.share.remindText, v);
  if (que === "privado") return S.enlacePrivado ?? "";
  if (que === "better") return $("better")?.textContent ?? "";
  if (que === "result") return fill(T.result.shareText, { team: v.team, level: T.levels[S.flujo!.resultado!.nivel] });
  return resumenTexto(S, S.informe!);
}

/* Informe */
async function hacer(accion: string, mas: Record<string, unknown> = {}) {
  const r = await api("gestionar", { slug: S.slug, accion, ola: S.ola, ...mas });
  if (r.ok && r.borrado) { location.assign("/diagnostico-ia"); return false; }
  if (!r.ok) { S.error = r.error || m(S).errorGeneral; pintar(); return false; }
  S = { ...S, ...r.estado, error: "" };
  pintar();
  return true;
}

function chat(who: "me" | "bot", texto: string) {
  S.chat = [...(S.chat ?? []), { who, text: texto }].slice(-8);
}

async function preguntar(pregunta: string) {
  chat("me", pregunta);
  chat("bot", t(S).result.asking);
  pintar();
  medir("pregunta_datos");
  const r = await api("preguntar", { slug: S.slug, pregunta, ola: S.ola }).catch(() => ({ ok: false }) as any);
  S.chat![S.chat!.length - 1].text = r.ok ? r.texto || t(S).report.askOnly : r.error || t(S).report.askErr;
  pintar();
}

/* Crear */
async function crearDiagnostico() {
  S.enviando = true; S.error = ""; S.errorEnlace = "";
  pintar();
  const r = await api("crear", { ...S.form }).catch(() => ({ ok: false }) as any);
  if (r.ok) {
    medir("diagnostico_creado", { areas: S.form!.areas.length, practica: S.form!.practica });
    guardar("diag-borrador", null);
    location.assign(r.ir);
    return;
  }
  // La sesión venció: entra de nuevo y vuelve a crear.
  if (r.status === 401 && r.ir) return location.assign(r.ir);
  S.enviando = false;
  S.error = r.error || m(S).errorEnvio;
  S.errorEnlace = r.ir || "";
  pintar();
}

/* Responder */
function irAPaso(n: number) {
  S.flujo!.paso = n;
  S.error = "";
  pintar(true);
  if (n >= 0) medir("pregunta_vista", { pregunta: pasosResponder(S)[n] });
}

async function enviarRespuesta() {
  if (S.enviando) return;
  const f = S.flujo!;
  S.enviando = true; S.error = "";
  pintar();
  const r = await api("responder", { slug: S.slug, a: f.a, texto: f.texto, propia: f.propia }).catch(() => ({ ok: false }) as any);
  S.enviando = false;
  if (!r.ok) { S.error = r.error || m(S).errorEnvio; pintar(); return; }
  f.resultado = r.resultado;
  guardar(claveResultado(), r.resultado);
  medir("respuesta_completada", { practica: Boolean(r.resultado.crit) });
  pintar(true);
}

const siguiente = () => (S.flujo!.paso >= pasosResponder(S).length - 1 ? enviarRespuesta() : irAPaso(S.flujo!.paso + 1));

/* Eventos */
let focoAntes: HTMLElement | null = null;
const cerrarPago = () => { $("capa")!.innerHTML = ""; focoAntes?.focus(); };

document.addEventListener("click", (e) => {
  const objetivo = e.target as HTMLElement;
  const rec = objetivo.closest<HTMLElement>("[data-rec]");
  if (rec) medir("recomendacion_clic", { destino: rec.dataset.rec });
  const envio = objetivo.closest<HTMLElement>("[data-ev]");
  if (envio) medir("compartido", { por: envio.dataset.ev });
  const copiar = objetivo.closest<HTMLElement>("[data-copy]");
  if (copiar) {
    const que = copiar.dataset.copy!;
    medir("copiado", { que });
    const listo = () => avisar(t(S).share.copied);
    navigator.clipboard?.writeText(textoACopiar(que)).then(listo, () => avisar(m(S).errorGeneral));
    return;
  }
  const el = objetivo.closest<HTMLElement>("[data-act]");
  if (!el) return;
  const act = el.dataset.act!, v = el.dataset.v!;
  switch (act) {
    case "lang":
      S.lang = v as Idioma; S.chat = []; S.error = "";
      document.cookie = `diag_lang=${v};path=/;max-age=31536000;samesite=lax`;
      break;
    case "group":
      S.group = v as Estado["group"];
      el.parentElement!.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      {
        // Solo se mueven los puntos, sin repintar, para que se vea la transición.
        const molde = document.createElement("div");
        molde.innerHTML = vista(S);
        $("puntos")!.dataset.grupos = molde.querySelector<HTMLElement>("#puntos")!.dataset.grupos;
        acomodarPuntos();
      }
      return;
    case "langopt": S.form!.idioma = +v; break;
    case "area": S.form!.areas = S.form!.areas.includes(v) ? S.form!.areas.filter((a) => a !== v) : [...S.form!.areas, v]; break;
    case "createback": S.paso = (S.paso ?? 0) - 1; S.error = ""; break;
    case "start": medir("respuesta_iniciada"); irAPaso(0); return;
    case "flowback": irAPaso(S.flujo!.paso - 1); return;
    case "answer": {
      const key = pasosResponder(S)[S.flujo!.paso], valor = key === "area" ? v : +v;
      if (key === "area" && S.flujo!.a.area !== valor) delete S.flujo!.a.task;
      S.flujo!.a[key] = valor;
      el.setAttribute("aria-pressed", "true");
      setTimeout(siguiente, 160);
      return;
    }
    case "send": enviarRespuesta(); return;
    case "invitar": enviarInvitacion(v as "diagnostico" | "informe"); return;
    case "skip": S.flujo!.texto = ""; siguiente(); return;
    case "again":
      guardar(claveResultado(), null);
      S.flujo = { paso: -1, a: {}, texto: "", propia: "", resultado: null };
      pintar(true);
      return;
    case "plan":
      // Solo en el informe de ejemplo: ver cómo cambia entre el plan gratis y el completo.
      S.plan = v as Estado["plan"];
      if (v === "gratis") medir("plan_bloqueado_visto", { ejemplo: true });
      break;
    case "wave":
      S.chat = [];
      if (S.pantalla === "ejemplo") { S.ola = +v as 1 | 2; S.informe = S.ola === 1 ? S.ejemplo!.antes : S.ejemplo!.informe; break; }
      S.ola = +v as 1 | 2;
      hacer("ver");
      return;
    case "seeplan": $("plan")?.scrollIntoView({ behavior: "smooth", block: "start" }); return;
    case "chip": {
      const k = +v;
      chat("me", t(S).report.askChips[k]); chat("bot", respuestaFija(S, S.informe!, k));
      medir("pregunta_datos", { sugerida: k });
      break;
    }
    case "paywall":
      medir("desbloqueo_iniciado");
      focoAntes = el;
      $("capa")!.innerHTML = ventanaPago(S);
      ($("pay-ok") ?? $("capa")!.querySelector<HTMLElement>("button"))?.focus();
      return;
    case "payclose": cerrarPago(); return;
    case "payok":
      cerrarPago();
      if (S.pantalla === "ejemplo") { S.plan = "completo"; break; }
      hacer("completo").then((bien) => bien && avisar(t(S).pay.ok));
      return;
    case "toggleopen": hacer("abierto", { valor: !S.abierto }); return;
    case "delete": S.confirmarBorrado = true; break;
    case "deleteno": S.confirmarBorrado = false; break;
    case "deleteok": hacer("borrar"); return;
    case "newwave": S.chat = []; hacer("segunda"); return;
    case "pdf": window.print(); return;
    default: return;
  }
  pintar();
});

document.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = (e.target as HTMLElement).id;
  if (id === "create-form") {
    if (S.enviando) return;
    const paso = S.paso ?? 0;
    S.errorEnlace = "";
    if (paso === 0 && !S.form!.nombre.trim()) { S.error = t(S).create.needName; pintar(); $("f-name")?.focus(); return; }
    if (paso === 1 && !S.form!.areas.length) { S.error = t(S).create.needArea; pintar(); return; }
    if (paso < 2) { S.paso = paso + 1; S.error = ""; pintar(true); return; }
    crearDiagnostico();
    return;
  }
  if (id === "practice-form") {
    if (S.flujo!.texto.trim().split(/\s+/).filter(Boolean).length < 4) { S.error = t(S).flow.practiceMin; pintar(); $("f-prompt")?.focus(); return; }
    medir("practica_enviada");
    siguiente();
    return;
  }
  if (id === "custom-form") { siguiente(); return; }
  if (id === "ask-form") {
    const q = $<HTMLInputElement>("f-ask")!.value.trim();
    if (q) preguntar(q);
  }
});

document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "f-name") S.form!.nombre = el.value;
  else if (el.id === "f-invited") S.form!.invitados = Math.max(1, parseInt(el.value, 10) || 1);
  else if (el.id === "f-custom") S.form!.pregunta = el.value;
  else if (el.id === "f-practice") S.form!.practica = el.checked;
  else if (el.id === "f-prompt") S.flujo!.texto = el.value;
  else if (el.id === "f-own") S.flujo!.propia = el.value;
  else if (el.id === "saving") {
    S.ahorro = +el.value;
    const horas = S.informe!.tareas.reduce((x, y) => x + y.horas, 0) * (S.ahorro / 100) * 4;
    $("saving-v")!.textContent = String(S.ahorro);
    $("hours-out")!.textContent = fill(t(S).report.assumeOut, { h: num(S, horas) });
  }
});

/* Responsable, fecha y estado de cada acción */
document.addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement;
  const id = el.dataset.action;
  if (!id) return;
  const campo = el.dataset.field as "owner" | "due" | "status";
  const nueva = { ...accionInicial(S, id), [campo]: campo === "status" ? +el.value : el.value };
  S.acciones = { ...S.acciones, [id]: nueva };
  medir("accion_asignada", { campo, ...(campo === "status" && { estado: nueva.status }) });
  // No se repinta, para no sacar a la persona del campo donde está escribiendo.
  if (S.pantalla === "ejemplo") { if (campo === "status") pintar(); return; }
  const r = await api("gestionar", { slug: S.slug, accion: "plan30", id, valor: nueva, ola: S.ola }).catch(() => ({ ok: false }) as any);
  if (r.ok) { avisar(m(S).guardado); if (campo === "status") { S = { ...S, ...r.estado }; pintar(); } }
  else avisar(r.error || m(S).errorGeneral);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("capa")!.innerHTML) { cerrarPago(); return; }
  if (S.pantalla !== "responder" || S.flujo!.resultado || S.flujo!.paso < 0 || S.enviando) return;
  if ((e.target as HTMLElement).matches("input,textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
  $(`opt-${parseInt(e.key, 10) - 1}`)?.click();
});

let tamano = 0;
window.addEventListener("resize", () => { clearTimeout(tamano); tamano = window.setTimeout(acomodarPuntos, 120); });

/* Al abrir */
if (S.pantalla === "responder") {
  const antes = guardado(claveResultado());
  if (antes) S.flujo!.resultado = antes;
}
pintar();
document.fonts?.ready.then(acomodarPuntos);
const AL_VER: Partial<Record<Estado["pantalla"], string>> = { portada: "landing_visto", crear: "crear_iniciado", informe: "informe_visto", ejemplo: "informe_visto" };
if (AL_VER[S.pantalla]) medir(AL_VER[S.pantalla]!, S.pantalla === "ejemplo" ? { ejemplo: true } : {});
if (S.pantalla === "informe" && S.plan === "gratis" && !S.informe!.bloqueado) medir("plan_bloqueado_visto");

// El conteo de la pantalla de compartir se actualiza solo.
if (S.pantalla === "compartir") {
  setInterval(async () => {
    if (document.hidden) return;
    const r = await fetch(`/api/diagnostico-ia/conteo?d=${S.slug}`).then((x) => x.json()).catch(() => null);
    if (r && typeof r.n === "number" && r.n !== S.n) { S.n = r.n; pintar(); }
  }, 15_000);
}

