// Las pantallas del diagnóstico como texto HTML. Las usa el servidor para la primera carga y el navegador al cambiar
// de idioma o de paso. Todo lo que escribe una persona pasa por esc().
import { accionesDe, nivelDe, puntaje, urlCaminoTarea, type Informe, type Plan, type Respuesta } from "./calculo.ts";
import { AREA_IDS, MAS, TXT } from "./textos.ts";

export type Idioma = "es" | "en";
export type Pantalla = "portada" | "crear" | "compartir" | "responder" | "informe" | "ejemplo" | "sinpermiso";
export interface Accion { owner: string; due: string; status: number }

export interface Resultado {
  area: string; nivel: number; dims: number[]; crit: boolean[] | null; mejor: string; task: number; data: number;
}

export interface Estado {
  pantalla: Pantalla;
  lang: Idioma;
  group: "level" | "area";
  base: string;
  whatsapp: string;
  /** Hay sesión de cuenta en este navegador. */
  sesion?: boolean;
  /** A dónde entrar con la cuenta desde la pantalla sin permiso. */
  entrar?: string;
  // portada y ejemplo
  ejemplo?: { informe: Informe; antes: Informe };
  // datos del diagnóstico
  slug?: string;
  nombre?: string;
  idioma?: number;
  areas?: string[];
  practica?: boolean;
  pregunta?: string;
  abierto?: boolean;
  lleno?: boolean;
  invitados?: number;
  n?: number;
  enlacePrivado?: string;
  // informe
  plan?: Plan;
  informe?: Informe;
  ola?: 1 | 2;
  olas?: number;
  acciones?: Partial<Record<string, Accion>>;
  creado?: string;
  cobroAbierto?: boolean;
  chat?: { who: "me" | "bot"; text: string }[];
  ahorro?: number;
  confirmarBorrado?: boolean;
  // crear
  paso?: number;
  form?: { nombre: string; invitados: number; idioma: number; areas: string[]; practica: boolean; pregunta: string };
  error?: string;
  errorEnlace?: string;
  enviando?: boolean;
  // responder
  flujo?: { paso: number; a: Record<string, any>; texto: string; propia: string; resultado: Resultado | null };
}

export const t = (S: Estado) => TXT[S.lang];
export const m = (S: Estado) => MAS[S.lang];
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const fill = (s: string, v: Record<string, unknown>) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : ""));
export const num = (S: Estado, n: number, d = 0) => n.toLocaleString(S.lang === "es" ? "es-CO" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const RUTA = "/diagnostico-ia";

const barra = (label: string, value: number, max: number, texto: string | number, cls = "") =>
  `<div class="bar ${cls}"><span>${label}</span><div class="track"><b style="width:${max ? Math.min(100, (value / max) * 100) : 0}%"></b></div><strong>${texto}</strong></div>`;
const seg = (nombre: string, opciones: [string | number, string][], actual: string | number) =>
  `<div class="seg" role="group">${opciones.map(([v, l]) => `<button type="button" id="${nombre}-${v}" data-act="${nombre}" data-v="${v}" aria-pressed="${String(actual) === String(v)}">${l}</button>`).join("")}</div>`;
const enlaceRec = (href: string, texto: string, cls: string) => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener" data-rec="${esc(href)}">${texto}</a>`;

/** Invitar justo después de ver un resultado. El enlace lleva a la portada: nunca van respuestas ni cifras del equipo. */
function invitar(S: Estado, lugar: "diagnostico" | "informe"): string {
  const M = m(S), propio = lugar === "informe";
  return `<div class="card no-pdf" data-invitacion="${lugar}"><p class="lead">${propio ? M.invInforme : M.invDiagnostico}</p>
    <div class="row"><button type="button" class="btn ghost" data-act="invitar" data-v="${lugar}">${propio ? M.invInformeBoton : M.invDiagnosticoBoton}</button></div>
    <p class="small">${S.sesion ? M.invPuntos : `<a href="/v2/entrar?crear=1&amp;redirect_url=${encodeURIComponent(RUTA)}">${M.invCuenta}</a>`}</p>
    <p class="small" id="inv-aviso" role="status"></p></div>`;
}

export function cabecera(S: Estado): string {
  const T = t(S);
  const soloResponder = S.pantalla === "responder";
  const link = (href: string, texto: string, activo: boolean) => `<a href="${href}" ${activo ? 'aria-current="page"' : ""}>${texto}</a>`;
  const conIdioma = !soloResponder || S.idioma === 2;
  return `<div class="wrap top-in">
    <span class="logo marca">${soloResponder ? "" : `<a href="/" aria-label="LuciRMe AI"><img src="/isotipo-lucirme.svg" alt="" width="29" height="30"></a>`}
      <a class="logo" href="${soloResponder ? "#" : RUTA}">LuciRMe <span>AI</span><em>${T.brand}</em></a></span>
    ${soloResponder ? "" : `<nav class="nav" aria-label="${T.brand}">${link(RUTA, T.nav.product, S.pantalla === "portada")}${link(`${RUTA}/ejemplo`, T.nav.report, S.pantalla === "ejemplo")}${link(`${RUTA}#planes`, T.nav.pricing, false)}</nav>`}
    <div class="top-actions">
      ${conIdioma ? seg("lang", [["es", "ES"], ["en", "EN"]], S.lang) : ""}
      ${!soloResponder && S.sesion && S.pantalla !== "informe" ? `<a class="btn ghost" id="mio" href="${RUTA}/informe">${m(S).miDiagnostico}</a>` : ""}
      ${soloResponder || S.pantalla === "crear" ? "" : `<a class="btn ghost hide-s" href="${RUTA}/crear">${T.nav.create}</a>`}
    </div>
  </div>`;
}

export function pie(S: Estado): string {
  return `<div class="wrap"><p>${t(S).foot}</p><p><a href="/privacidad">${m(S).privacidad}</a> · <a href="mailto:pablo@lucirme.com">pablo@lucirme.com</a></p></div>`;
}

/* Campo de puntos. Cada punto es una persona. El navegador los acomoda con los datos de data-grupos. */
export function puntos(S: Estado, id: string, i: Informe, porArea: boolean): string {
  const T = t(S);
  const grupos = porArea
    ? i.grupos.map((g) => ({ label: nombreArea(S, g.id), niveles: g.niveles }))
    : [3, 2, 1, 0].map((l) => ({ label: T.levels[l], niveles: [0, 1, 2, 3].map((x) => (x === l ? i.niveles[l] : 0)) }));
  return `<div class="dots" id="${id}" data-grupos="${esc(JSON.stringify(grupos))}"></div>
    <div class="legend">${T.levels.map((l, k) => `<span><i class="l${k}"></i>${l}</span>`).join("")}</div>`;
}

export const nombreArea = (S: Estado, id: string) => (id === "mix" ? t(S).areasMix : (t(S).areas as Record<string, string>)[id]);
const nombreTarea = (S: Estado, x: { area: string; task: number }) => (t(S).tasks as any)[x.area][x.task] as string;
const nombreCamino = (S: Estado, x: { area: string; task: number }) => (t(S).paths as any)[x.area][x.task] as string;

export function decision(S: Estado, i: Informe): { titulo: string; porque: string } {
  const T = t(S).report;
  const x = i.insight;
  if (x.key === "data") return { titulo: T.insightData, porque: fill(T.insightDataWhy, { n: x.n, t: x.t }) };
  if (x.key === "gap") return { titulo: T.insightGap, porque: fill(T.insightGapWhy, { say: x.say, does: x.does }) };
  if (x.key === "task") return { titulo: fill(T.insightTask, { task: nombreTarea(S, x as any).toLowerCase() }), porque: fill(T.insightTaskWhy, { h: num(S, x.h!) }) };
  return { titulo: T.insightGap, porque: m(S).gapPlano };
}

/* Portada */
export function portada(S: Estado): string {
  const T = t(S), H = T.hero, i = S.ejemplo!.informe, d = decision(S, i);
  return `
  <section class="wrap hero">
    <div class="hero-copy">
      <h1>${H.title}</h1>
      <p class="lead">${H.sub}</p>
      <div class="row"><a class="btn main" href="${RUTA}/crear">${H.cta}</a><a class="btn ghost" href="${RUTA}/ejemplo">${H.see}</a></div>
      <p class="small">${H.note}</p>
    </div>
    <div class="card hero-viz">
      <div class="row between"><strong>${H.dots}</strong>${seg("group", [["level", H.byLevel], ["area", H.byArea]], S.group)}</div>
      ${puntos(S, "puntos", i, S.group === "area")}
      <p class="small">${H.sample}</p>
    </div>
  </section>

  <section class="band"><div class="wrap">
    <h2>${T.how.title}</h2>
    <ol class="steps">${T.how.steps.map((s, k) => `<li><span class="n">${k + 1}</span><h3>${s[0]}</h3><p>${s[1]}</p></li>`).join("")}</ol>
  </div></section>

  <section class="wrap sec split">
    <div><h2>${T.gap.title}</h2><p class="lead">${T.gap.text}</p></div>
    <div class="card">
      ${barra(T.gap.say, i.say ?? 0, 100, `${i.say}%`, "big")}
      ${barra(T.gap.does, i.does ?? 0, 100, `${i.does}%`, "big warn")}
      <div class="first mini"><span>${T.report.first}</span><strong>${d.titulo}</strong></div>
      <p class="small">${H.sample}</p>
    </div>
  </section>

  <section class="band"><div class="wrap">
    <h2>${T.cmp.title}</h2>
    <div class="scroll"><table class="cmp">
      <thead><tr>${T.cmp.cols.map((c, k) => `<th scope="col" class="${k === 3 ? "ours" : ""}">${c}</th>`).join("")}</tr></thead>
      <tbody>${T.cmp.rows.map((r) => `<tr><th scope="row">${r[0]}</th>${[1, 2, 3].map((k) => `<td data-col="${T.cmp.cols[k]}" class="${k === 3 ? "ours" : ""}">${r[k]}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
  </div></section>

  <section class="wrap sec">
    <h2>${T.privacy.title}</h2>
    <div class="grid four">${T.privacy.items.map((x) => `<article class="card"><h3>${x[0]}</h3><p>${x[1]}</p></article>`).join("")}</div>
  </section>

  ${planes(S)}

  <section class="wrap sec narrow">
    <h2>${T.faqTitle}</h2>
    ${T.faq.map((f, k) => `<details id="faq-${k}"><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join("")}
    <div class="row center"><a class="btn main" href="${RUTA}/crear">${H.cta}</a></div>
  </section>`;
}

/** Los planes, sin cifras: decisión de Pablo del 31 dic 2026, "Publícalo sin precio". */
export function planes(S: Estado): string {
  const T = t(S).price;
  return `<section class="band" id="planes"><div class="wrap">
    <h2 class="center">${T.title}</h2><p class="lead center">${T.sub}</p>
    <div class="grid four plans">${T.plans.map((p, k) => `<article class="card plan ${k === 1 ? "feature" : ""}">
      <h2>${p[0]}</h2><p class="small">${p[1]}</p>
      <ul class="checks">${(p[2] as string[]).map((x) => `<li class="ok">${x}</li>`).join("")}</ul>
      ${k < 2 ? `<a class="btn ${k ? "main" : "ghost"}" href="${RUTA}/crear">${p[3]}</a>` : enlaceRec(k === 2 ? "/empresas" : S.whatsapp, p[3] as string, "btn ghost")}
    </article>`).join("")}</div>
  </div></section>`;
}

/* Crear */
export function listaPreguntas(S: Estado, practica: boolean, propia: string): string[] {
  const T = t(S);
  const lista: string[] = (["area", "freq", "use", "ctx", "check", "data", "task", "hours", "block"] as const).map((k) => T.q[k]);
  if (practica) lista.push(T.create.practice);
  if (propia.trim()) lista.push(propia.trim());
  return lista;
}

export function crear(S: Estado): string {
  const T = t(S).create, paso = S.paso ?? 0, f = S.form!;
  let cuerpo = "";
  if (paso === 0) {
    cuerpo = `<label class="field">${T.name}<input id="f-name" type="text" maxlength="40" autocomplete="organization" placeholder="${T.namePh}" value="${esc(f.nombre)}"></label>
      <label class="field">${T.invited}<input id="f-invited" type="number" min="1" max="2000" value="${esc(f.invitados)}"></label>
      <div class="field"><span>${T.langs}</span>${seg("langopt", T.langOpts.map((l, k) => [k, l]), f.idioma)}</div>`;
  } else if (paso === 1) {
    cuerpo = `<div class="field"><span>${T.areas}</span><p class="small">${T.areasHelp}</p>
      <div class="chips">${AREA_IDS.slice(0, 6).map((id) => `<button type="button" class="pick" id="area-${id}" data-act="area" data-v="${id}" aria-pressed="${f.areas.includes(id)}">${t(S).areas[id]}</button>`).join("")}</div></div>
      <label class="switch"><input id="f-practice" type="checkbox" ${f.practica ? "checked" : ""}><span><strong>${T.practice}</strong><em>${T.practiceHelp}</em></span></label>
      <label class="field">${T.custom}<input id="f-custom" type="text" maxlength="90" placeholder="${T.customPh}" value="${esc(f.pregunta)}"></label>`;
  } else {
    const q = listaPreguntas(S, f.practica, f.pregunta);
    cuerpo = `<h2>${T.review}</h2><p class="small">${q.length} ${T.questions}, ${T.minutes}</p>
      <ol class="qlist">${q.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
  }
  return `<section class="wrap narrow sec">
    <h1>${T.title}</h1>
    <div class="progress"><div class="track"><b style="width:${((paso + 1) / 3) * 100}%"></b></div><span>${fill(T.step, { n: paso + 1 })}</span></div>
    <form id="create-form" class="card ph-no-capture" novalidate>
      ${cuerpo}
      <p class="error" role="alert">${esc(S.error)}</p>
      ${S.errorEnlace ? `<p><a href="${esc(S.errorEnlace)}">${m(S).irInforme}</a></p>` : ""}
      <div class="row between">
        ${paso ? `<button type="button" class="btn ghost" id="create-back" data-act="createback">${T.back}</button>` : "<span></span>"}
        <button type="submit" class="btn main" ${S.enviando ? "disabled" : ""}>${S.enviando ? m(S).creando : paso === 2 ? T.done : T.next}</button>
      </div>
    </form>
  </section>`;
}

/* Compartir */
export const enlaceResponder = (S: Estado) => `${S.base}/d/${S.slug}`;
export const textoVisible = (url: string) => url.replace(/^https?:\/\//, "");

export function compartir(S: Estado): string {
  const T = t(S).share, M = m(S), n = S.n ?? 0, total = Math.max(S.invitados ?? 0, n);
  const v = { team: S.nombre, link: enlaceResponder(S) };
  return `<section class="wrap sec">
    <h1>${T.title}</h1>
    <div class="split even">
      <div class="stack">
        <div class="card"><h3>${T.link}</h3><div class="linkbox"><code>${esc(textoVisible(v.link))}</code><button type="button" class="btn ghost" data-copy="link">${T.copy}</button></div></div>
        <div class="card"><h3>${T.wa}</h3><p class="msg">${esc(fill(T.waText, v))}</p><div class="row"><button type="button" class="btn ghost" data-copy="wa">${T.copy}</button>
          <a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent(fill(T.waText, v))}" target="_blank" rel="noopener" data-ev="whatsapp">WhatsApp</a></div></div>
        <div class="card"><h3>${T.mail}</h3><p class="msg"><strong>${T.mailSubject}</strong><br>${esc(fill(T.mailText, v))}</p><div class="row"><button type="button" class="btn ghost" data-copy="mail">${T.copy}</button>
          <a class="btn ghost" href="mailto:?subject=${encodeURIComponent(T.mailSubject)}&body=${encodeURIComponent(fill(T.mailText, v))}" data-ev="correo">${T.mail}</a></div></div>
      </div>
      <div class="stack">
        <div class="card center"><div id="qr" class="qr"></div><p class="small">${T.qr}</p></div>
        <div class="card"><h3>${fill(T.live, { n, t: total })}</h3><div class="track"><b style="width:${total ? (n / total) * 100 : 0}%"></b></div>
          <div class="row"><button type="button" class="btn ghost" data-copy="remind">${T.remind}</button></div></div>
        ${S.enlacePrivado ? `<div class="card warnbox"><h3>${M.miEnlace}</h3><p>${M.miEnlaceAyuda}</p>
          <button type="button" class="btn ghost" data-copy="privado">${T.copy}</button></div>` : ""}
        <div class="row"><a class="btn main" href="${RUTA}/informe?d=${esc(S.slug)}">${T.seeReport}</a><a class="btn ghost" href="/d/${esc(S.slug)}" target="_blank" rel="noopener">${T.try}</a></div>
      </div>
    </div>
  </section>`;
}

/* Responder */
export const pasosResponder = (S: Estado) => {
  const s = ["area", "freq", "use", "ctx", "check", "data", "task", "hours", "block"];
  if (S.practica) s.push("practice");
  if (S.pregunta?.trim()) s.push("custom");
  return s;
};
const opciones = (S: Estado, key: string): [string | number, string][] => {
  const T = t(S);
  if (key === "area") return (S.areas!.length ? S.areas! : AREA_IDS.slice(0, 6)).concat("otr").map((id) => [id, (T.areas as any)[id]]);
  if (key === "task") return [...((T.tasks as any)[S.flujo!.a.area || "otr"] as string[]).map((x, k) => [k, x] as [number, string]), [3, T.other]];
  return ((T.o as any)[key] as string[]).map((x, k) => [k, x]);
};

const aviso = (titulo: string, texto = "", accion = "") => `<section class="wrap flow"><div class="card intro"><h1>${titulo}</h1>${texto ? `<p class="lead">${texto}</p>` : ""}${accion ? `<p>${accion}</p>` : ""}</div></section>`;

export function responder(S: Estado): string {
  const T = t(S).flow, M = m(S), f = S.flujo!;
  if (f.resultado) return resultado(S);
  if (!S.abierto) return aviso(M.cerrado, M.cerradoTexto);
  if (S.lleno) return aviso(M.lleno, M.cerradoTexto);
  if (f.paso < 0) {
    return `<section class="wrap flow"><div class="card intro">
      <span class="chip">${esc(fill(T.from, { team: S.nombre }))}</span>
      <h1>${T.title}</h1><p class="lead">${T.intro}</p><p class="small">${T.privacy}</p>
      <p class="small">${S.practica ? M.revisaIA + " " : ""}${M.avisoDatos} <a href="/privacidad" target="_blank" rel="noopener">${M.privacidad}</a>.</p>
      <button type="button" class="btn main" id="flow-start" data-act="start">${T.start}</button>
    </div></section>`;
  }
  const pasos = pasosResponder(S), i = Math.min(f.paso, pasos.length - 1), key = pasos[i];
  const cab = `<div class="progress"><button type="button" class="btn ghost" id="flow-back" data-act="flowback">${t(S).create.back}</button>
    <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="${pasos.length}" aria-valuenow="${i}"><b style="width:${((i + 1) / pasos.length) * 100}%"></b></div>
    <span>${fill(T.of, { n: i + 1, t: pasos.length })}</span></div>`;
  const error = `<p class="error" role="alert">${esc(S.error)}</p>`;
  const ultimo = i === pasos.length - 1;
  const enviar = (texto: string) => `<button type="submit" class="btn main" ${S.enviando ? "disabled" : ""}>${S.enviando ? M.enviando : texto}</button>`;
  if (key === "practice") {
    return `<section class="wrap flow ph-no-capture">${cab}
      <p class="eyebrow">${T.practiceTitle}</p>
      <h2 class="scenario">${(t(S).scenario as any)[f.a.area || "otr"]}</h2>
      <form id="practice-form">
        <label class="field">${T.practiceAsk}<textarea id="f-prompt" rows="5" maxlength="600" placeholder="${T.practicePh}">${esc(f.texto)}</textarea></label>
        ${error}
        <div class="row between"><button type="button" class="btn ghost" data-act="skip">${T.skip}</button>${enviar(ultimo ? T.send : T.customSend)}</div>
      </form></section>`;
  }
  if (key === "custom") {
    return `<section class="wrap flow ph-no-capture">${cab}
      <form id="custom-form"><label class="field"><span class="h2">${esc(S.pregunta)}</span><textarea id="f-own" rows="4" maxlength="300">${esc(f.propia)}</textarea></label>
      ${error}<div class="row end">${enviar(T.send)}</div></form></section>`;
  }
  return `<section class="wrap flow ph-no-capture">${cab}
    <h2 id="q-title" tabindex="-1">${(t(S).q as any)[key]}</h2>
    <div class="opts">${opciones(S, key).map(([v, l], k) => `<button type="button" class="opt" id="opt-${k}" data-act="answer" data-v="${v}" aria-pressed="${f.a[key] === v}"><kbd>${k + 1}</kbd><span>${l}</span></button>`).join("")}</div>
    ${error}
    ${ultimo ? `<div class="row end"><button type="button" class="btn main" data-act="send" ${S.enviando ? "disabled" : ""}>${S.enviando ? M.enviando : T.send}</button></div>` : ""}
    <p class="small keys">${T.keys}</p></section>`;
}

export const resultadoDe = (r: Respuesta, mejor: string): Resultado => ({
  area: r.area, nivel: nivelDe(puntaje(r)), dims: [r.freq, r.use, r.ctx, r.check, r.data],
  crit: r.practiced ? r.crit : null, mejor, task: r.task, data: r.data,
});

export function resultado(S: Estado): string {
  const T = t(S).result, L = t(S), r = S.flujo!.resultado!, lv = r.nivel;
  const camino = r.task < 3 && r.area !== "otr" ? nombreCamino(S, r) : "";
  return `<section class="wrap flow result ph-no-capture">
    <div class="card level"><p class="eyebrow">${T.your}</p><h1 id="q-title" tabindex="-1">${L.levels[lv]}</h1><p class="lead">${L.levelText[lv]}</p>
      <div class="escala">${L.levels.map((l, k) => `<span class="${k <= lv ? "on" : ""} ${k === lv ? "now" : ""}">${l}</span>`).join("")}</div></div>
    <div class="card"><h2>${T.dims}</h2>${L.dims.map((n, k) => barra(n, r.dims[k], 3, `${r.dims[k]} ${S.lang === "es" ? "de" : "of"} 3`)).join("")}</div>
    ${r.crit ? `<div class="card"><div class="row between"><h2>${T.practice}</h2><span class="chip">${fill(T.score, { n: r.crit.filter(Boolean).length })}</span></div>
      <ul class="checks">${L.crit.map((c, k) => `<li class="${r.crit![k] ? "ok" : ""}">${c}</li>`).join("")}</ul>
      <h3>${T.better}</h3><p class="prompt" id="better">${esc(r.mejor || (L.better as any)[r.area])}</p>
      <div class="row"><button type="button" class="btn ghost" data-copy="better">${T.copyPrompt}</button></div></div>` : ""}
    <div class="card"><h2>${T.week}</h2><p>${L.tryThis[lv]}</p></div>
    ${r.data < 2 ? `<div class="card warnbox"><h3>${T.dataTitle}</h3><p>${T.dataText}</p></div>` : ""}
    <div class="card pathcard"><p class="eyebrow">${camino ? T.path : T.pathNone}</p>${camino ? `<h2>${camino}</h2>` : ""}<p>${T.pathText} ${L.pathLang}</p>
      ${enlaceRec(camino ? urlCaminoTarea(r.area, r.task) : "/recursos", camino ? T.pathGoOne : T.pathGo, "btn main")}</div>
    <p class="small center">${T.counted}</p>
    ${invitar(S, "diagnostico")}
    <div class="row center"><button type="button" class="btn ghost" data-copy="result">${T.share}</button>
      <button type="button" class="btn ghost" data-act="again">${m(S).otraPersona}</button></div>
  </section>`;
}

/* Informe */
const calor = (value: number, max: number) => {
  const p = Math.round(8 + (value / max) * 82);
  return `style="background:color-mix(in srgb,var(--accion) ${p}%,var(--fondo))" class="cell ${p > 52 ? "deep" : ""}"`;
};

function mapa(S: Estado, i: Informe): string {
  const L = t(S), M = m(S), cols = [...L.dims, L.practiceDim];
  const celdas = (g: Informe["grupos"][number]) => [...g.dims, g.practica];
  const celda = (v: number | null, k: number, col?: string) =>
    v === null ? `<${col ? "span" : "td"}>${col ? `<small>${col}</small>` : ""}·</${col ? "span" : "td"}>`
      : `<${col ? "span" : "td"} ${calor(v, k === 5 ? 5 : 3)}>${col ? `<small>${col}</small>` : ""}${num(S, v, 1)}</${col ? "span" : "td"}>`;
  const nombres = i.ocultas.map((id) => nombreArea(S, id)).join(S.lang === "es" ? " y " : " and ");
  const R = L.report;
  const nota = i.ocultas.length ? fill(i.ocultas.length > 1 ? (i.mezcla ? R.hiddenMany : R.hiddenOutMany) : (i.mezcla ? R.hidden : R.hiddenOut), { a: nombres }) : "";
  return `<div class="heat-table"><table class="heat">
      <thead><tr><th></th>${cols.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead>
      <tbody>${i.grupos.map((g) => `<tr><th scope="row">${nombreArea(S, g.id)}<em>${g.n}</em></th>${celdas(g).map((v, k) => celda(v, k)).join("")}</tr>`).join("")}</tbody>
    </table></div>
    <div class="heat-cards">${i.grupos.map((g) => `<div class="hc"><strong>${nombreArea(S, g.id)}<em>${g.n}</em></strong><div>${celdas(g).map((v, k) => celda(v, k, cols[k])).join("")}</div></div>`).join("")}</div>
    ${nota ? `<p class="small">${nota}</p>` : ""}
    ${i.grupos.some((g) => g.practica === null) ? `<p class="small">${M.sinPractica}</p>` : ""}`;
}

export function textoAccion(S: Estado, i: Informe, id: "data" | "task" | "ctx"): [string, string] {
  const T = t(S).report;
  if (id === "data") return [T.actData[0], T.actData[1]];
  if (id === "task") {
    const top = i.tareas[0];
    return [fill(T.actTask[0], { task: nombreTarea(S, top).toLowerCase() }), fill(T.actTask[1], { area: (t(S).areas as any)[top.area], path: nombreCamino(S, top) })];
  }
  const guardar = i.say !== null && i.does !== null && i.say >= 50 && i.does >= 50;
  return guardar ? [m(S).actGuardar[0], m(S).actGuardar[1]] : [T.actCtx[0], T.actCtx[1]];
}

const sumarDias = (iso: string | undefined, d: number) => {
  const base = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(base) ? "" : new Date(base + d * 86_400_000).toISOString().slice(0, 10);
};
export const accionInicial = (S: Estado, id: string): Accion => S.acciones?.[id] ?? { owner: "", due: sumarDias(S.creado, id === "data" ? 14 : id === "task" ? 28 : 30), status: 0 };

export const resumenTexto = (S: Estado, i: Informe) =>
  fill(t(S).report.summaryText, { team: nombreEquipo(S), level: t(S).levels[i.level], s: num(S, i.score, 1), n: i.n, t: i.total, insight: decision(S, i).titulo.toLowerCase() });
export const nombreEquipo = (S: Estado) => S.nombre || t(S).create.namePh;

export function respuestaFija(S: Estado, i: Informe, k: number): string {
  const M = m(S), es = S.lang === "es";
  const grupos = i.grupos.filter((g) => g.id !== "mix");
  if (k === 3) {
    return i.antes ? fill(M.cambioTexto, { s0: num(S, i.antes.score, 1), s1: num(S, i.score, 1), w0: i.antes.weekly, w1: i.weekly, d0: i.antes.dataOk, d1: i.dataOk }) : M.sinCambio;
  }
  if (k === 1) {
    if (!i.tareas.length) return fill(es ? "Se van unas {h} horas a la semana en la tarea que más pesa a cada persona." : "About {h} hours a week go into the task that weighs most for each person.", { h: num(S, i.horas) });
    const dos = i.tareas.slice(0, 2).map((x) => `${nombreTarea(S, x).toLowerCase()} ${es ? "en" : "in"} ${(t(S).areas as any)[x.area]}, ${num(S, x.horas)} h`);
    return es ? `En ${dos.join(". Después ")}. Son horas a la semana.` : `In ${dos.join(". Then ")}. Hours per week.`;
  }
  if (!grupos.length) return fill(M.dbData, { n: i.unclear, t: i.n });
  if (k === 0) {
    const low = [...grupos].sort((a, b) => a.score - b.score)[0];
    const d = low.dims.indexOf(Math.min(...low.dims));
    return es ? `${nombreArea(S, low.id)}. Promedia ${num(S, low.score, 1)} de 15 y su punto más bajo es ${t(S).dims[d].toLowerCase()}.`
      : `${nombreArea(S, low.id)}. It averages ${num(S, low.score, 1)} of 15 and its weakest point is ${t(S).dims[d].toLowerCase()}.`;
  }
  const low = [...grupos].sort((a, b) => a.dataOk - b.dataOk)[0];
  return es ? `No del todo. ${i.dataOk}% sabe qué datos no pegar. El área con más dudas es ${nombreArea(S, low.id)}, con ${low.dataOk}%.`
    : `Not fully. ${i.dataOk}% know which data not to paste. The area with most doubts is ${nombreArea(S, low.id)}, at ${low.dataOk}%.`;
}

function queHacer(S: Estado, i: Informe): string {
  const T = t(S).report, L = t(S);
  const carta = (titulo: string, texto: string, href: string, cta: string) => `<article class="card rec"><h3>${titulo}</h3><p>${texto}</p>${enlaceRec(href, cta, "btn ghost")}</article>`;
  const plan = T.nextPlan[i.plan];
  const cotiza = i.tareas.some((x) => x.area === "ven" && x.task === 0);
  return `<div class="no-pdf"><h2 class="next-title">${T.next}</h2>
    <div class="grid three">
      ${i.tareas.slice(0, 3).map((x) => carta(nombreCamino(S, x), `${nombreTarea(S, x)}. ${L.pathLang}`, urlCaminoTarea(x.area, x.task), T.open)).join("")}
      ${carta(T.nextMap[0], T.nextMap[1], "/empresas", T.open)}
      ${cotiza ? carta(T.nextProp[0], T.nextProp[1], "/propuesta-express", T.open) : ""}
      ${carta(plan[0], plan[1], "/empresas", T.open)}
      ${carta(T.nextLive[0], T.nextLive[1], S.whatsapp, T.talk)}
    </div></div>`;
}

export function informe(S: Estado): string {
  const T = t(S).report, L = t(S), M = m(S), i = S.informe!;
  const esEjemplo = S.pantalla === "ejemplo";
  const libre = S.plan === "gratis";
  const olas = S.olas ?? 1;
  const etiquetas = esEjemplo ? T.waves : M.medicion;
  const controles = `<div class="row no-pdf">${olas > 1 ? seg("wave", [[1, etiquetas[0]], [2, etiquetas[1]]], S.ola ?? 2) : ""}${esEjemplo ? seg("plan", [["gratis", T.planFree], ["completo", T.planFull]], S.plan!) : `<span class="chip">${libre ? T.planFree : T.planFull}</span>`}</div>`;
  const gestion = esEjemplo ? "" : `<div class="card no-pdf"><h2>${M.gestion}</h2>
    <div class="row">
      <a class="btn ghost" href="${RUTA}/compartir?d=${esc(S.slug)}">${L.share.link}</a>
      <button type="button" class="btn ghost" data-act="toggleopen">${S.abierto ? M.cerrar : M.abrir}</button>
      ${S.confirmarBorrado ? `<button type="button" class="btn ghost peligro" data-act="deleteok">${M.borrarSi}</button><button type="button" class="btn ghost" data-act="deleteno">${L.pay.close}</button>` : `<button type="button" class="btn ghost peligro" data-act="delete">${M.borrar}</button>`}
    </div>
    ${!libre && olas < 2 ? `<hr><p>${M.segundaTexto}</p><button type="button" class="btn ghost" data-act="newwave">${M.segunda}</button>` : ""}
    <p class="error" role="alert">${esc(S.error)}</p></div>`;
  const cabeza = `<section class="wrap sec report ph-no-capture">
    ${esEjemplo ? `<span class="chip">${T.sample}</span>` : ""}
    <div class="row between report-head"><h1>${esc(fill(T.title, { team: nombreEquipo(S) }))}</h1>${controles}</div>
    <div class="answered"><span>${fill(T.answered, { n: i.n, t: i.total })}</span><div class="track"><b style="width:${i.total ? (i.n / i.total) * 100 : 0}%"></b></div>
      ${esEjemplo ? `<a class="btn main" href="${RUTA}/crear">${M.ejemploCta}</a>` : `<button type="button" class="btn ghost" data-copy="remind">${L.share.remind}</button>`}</div>
    ${libre && !esEjemplo ? `<p class="small">${fill(M.topeGratis, { t: 30 })}</p>` : ""}`;

  if (i.bloqueado) {
    return `${cabeza}<div class="card"><h2>${T.empty}</h2><p>${fill(M.faltan, { n: i.n })}</p></div>${gestion}</section>`;
  }

  const delta = (a: number, b: number, d = 0, sufijo = "") => (i.antes ? `<em class="delta ${a >= b ? "up" : "down"}">${fill(esEjemplo ? T.vsBefore : M.frenteAntes, { d: (a >= b ? "+" : "") + num(S, a - b, d) + sufijo })}</em>` : "");
  const kpi = (label: string, value: string, sub: string, extra = "") => `<div class="card kpi"><span>${label}</span><strong>${value}</strong><small>${sub}</small>${extra}</div>`;
  const d = decision(S, i);
  const acciones = accionesDe(i);
  const hechas = acciones.filter((id) => accionInicial(S, id).status === 2).length;
  const horasMes = i.tareas.reduce((x, y) => x + y.horas, 0) * ((S.ahorro ?? 30) / 100) * 4;
  const accionHtml = (id: "data" | "task" | "ctx") => {
    const [titulo, texto] = textoAccion(S, i, id);
    const a = accionInicial(S, id);
    return `<li class="action"><div><h3>${titulo}</h3><p>${texto}</p></div>
      <div class="action-fields">
        <label>${T.owner}<input id="own-${id}" data-action="${id}" data-field="owner" type="text" maxlength="30" placeholder="${T.ownerPh}" value="${esc(a.owner)}"></label>
        <label>${T.due}<input id="due-${id}" data-action="${id}" data-field="due" type="date" value="${esc(a.due)}"></label>
        <label>${T.status}<select id="st-${id}" data-action="${id}" data-field="status">${T.statuses.map((s, k) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${s}</option>`).join("")}</select></label>
      </div></li>`;
  };
  const arriba = `${cabeza}
    <div class="first"><span>${T.first}</span><h2>${d.titulo}</h2><p>${d.porque}</p><button type="button" class="btn inv no-pdf" data-act="seeplan">${T.seePlan}</button></div>
    <div class="grid four kpis">
      ${kpi(T.kpiLevel, L.levels[i.level], fill(T.kpiLevelSub, { s: num(S, i.score, 1) }), i.antes ? delta(i.score, i.antes.score, 1) : "")}
      ${kpi(T.kpiWeekly, `${i.weekly}%`, "", i.antes ? delta(i.weekly, i.antes.weekly) : "")}
      ${kpi(T.kpiData, `${i.dataOk}%`, "", i.antes ? delta(i.dataOk, i.antes.dataOk) : "")}
      ${kpi(T.kpiHours, num(S, i.horas), T.kpiHoursSub)}
    </div>
    <div class="card"><div class="row between"><h2>${T.people}</h2>${libre ? "" : seg("group", [["level", L.hero.byLevel], ["area", L.hero.byArea]], S.group)}</div>
      ${puntos(S, "puntos", i, !libre && S.group === "area")}</div>`;

  if (libre) {
    const fantasma = `<div class="card esqueleto">${[90, 70, 80, 55, 65].map((w) => `<i style="width:${w}%"></i>`).join("")}</div>`;
    return `${arriba}
    <div class="card" id="plan"><h2>${T.plan}</h2><ol class="actions">${accionHtml(acciones[0])}</ol></div>
    <div class="locked no-pdf"><div class="blurred" aria-hidden="true">${fantasma}${fantasma}</div>
      <div class="lock card"><h2>${T.lockTitle}</h2><p>${T.lockText}</p><button type="button" class="btn main" data-act="paywall">${T.lockCta}</button></div></div>
    ${queHacer(S, i)}
    ${esEjemplo ? "" : invitar(S, "informe")}
    ${gestion}</section>`;
  }

  return `${arriba}
    <div class="card"><h2>${T.areas}</h2><p class="small">${T.areasHelp}</p>${mapa(S, i)}</div>
    <div class="split even">
      <div class="card"><h2>${T.gapTitle}</h2>
        ${i.say === null ? `<p class="small">${M.sinPractica}</p>` : `${barra(L.gap.say, i.say, 100, `${i.say}%`, "big")}${barra(L.gap.does, i.does!, 100, `${i.does}%`, "big warn")}
        <hr>${L.critShort.map((c, k) => barra(c, i.crit![k], 100, `${i.crit![k]}%`)).join("")}`}</div>
      <div class="card"><h2>${T.time}</h2><p class="small">${T.timeHelp}</p>
        ${i.tareas.map((x) => barra(`${nombreTarea(S, x)}`, x.horas, i.tareas[0].horas, `${num(S, x.horas)} h`)).join("")}
        ${i.tareas.length ? `<div class="assume"><label for="saving">${fill(T.assume, { x: `<b id="saving-v">${S.ahorro ?? 30}</b>` })}</label>
          <input id="saving" type="range" min="10" max="60" step="5" value="${S.ahorro ?? 30}">
          <p><strong id="hours-out">${fill(T.assumeOut, { h: num(S, horasMes) })}</strong></p><p class="small">${T.assumeNote}</p></div>` : ""}</div>
    </div>
    <div class="split even">
      <div class="card"><h2>${T.block}</h2>${L.o.block.map((b, k) => barra(b, i.block![k], i.n, i.block![k])).join("")}</div>
      ${esEjemplo || S.pregunta?.trim() ? `<div class="card"><h2>${T.custom}</h2><p class="small">${esc(S.pregunta?.trim() || L.create.customPh)}</p>${T.themes.map((b, k) => barra(b, i.themes![k], i.n, i.themes![k])).join("")}</div>` : ""}
    </div>
    <div class="card" id="plan"><div class="row between"><h2>${T.plan}</h2><span class="chip">${fill(T.planProgress, { n: hechas, t: acciones.length })}</span></div>
      <ol class="actions">${acciones.map(accionHtml).join("")}</ol></div>
    <div class="card ask"><h2>${T.ask}</h2><p class="small">${T.askHelp}</p>
      <div class="chips">${T.askChips.map((c, k) => `<button type="button" class="pick" data-act="chip" data-v="${k}">${c}</button>`).join("")}</div>
      <div class="chat" id="chat" aria-live="polite">${(S.chat ?? []).map((x) => `<p class="${x.who}">${esc(x.text)}</p>`).join("")}</div>
      ${esEjemplo ? "" : `<form id="ask-form" class="askrow"><input id="f-ask" type="text" maxlength="200" placeholder="${T.askPh}" aria-label="${T.askPh}"><button type="submit" class="btn ghost">${T.askSend}</button></form>`}</div>
    ${queHacer(S, i)}
    <div class="row center no-pdf"><button type="button" class="btn ghost" data-copy="summary">${T.summary}</button><button type="button" class="btn ghost" data-act="pdf">${M.pdf}</button></div>
    ${esEjemplo ? "" : invitar(S, "informe")}
    ${gestion}</section>`;
}

/** El enlace para pedir el informe completo. En la medición solo queda que se tocó, sin el nombre del equipo. */
export const enlacePedirInforme = (S: Estado) =>
  `${S.whatsapp}?text=${encodeURIComponent(S.slug ? fill(m(S).pedirInformeDe, { team: nombreEquipo(S), slug: S.slug }) : m(S).pedirInforme)}`;

export function ventanaPago(S: Estado): string {
  const P = t(S).pay;
  return `<div class="overlay"><div class="dialog card" role="dialog" aria-modal="true" aria-labelledby="pay-title">
    <h2 id="pay-title">${P.title}</h2>
    <ul class="checks">${P.includes.map((x) => `<li class="ok">${x}</li>`).join("")}</ul>
    <div class="row between"><button type="button" class="btn ghost" data-act="payclose">${P.close}</button>
    ${S.cobroAbierto ? `<button type="button" class="btn main" id="pay-ok" data-act="payok">${P.confirm}</button>` : `<a class="btn main" id="pay-wa" href="${esc(enlacePedirInforme(S))}" target="_blank" rel="noopener" data-rec="whatsapp-informe">${m(S).escribenos}</a>`}</div>
  </div></div>`;
}

export function vista(S: Estado): string {
  if (S.pantalla === "portada") return portada(S);
  if (S.pantalla === "crear") return crear(S);
  if (S.pantalla === "compartir") return compartir(S);
  if (S.pantalla === "responder") return responder(S);
  if (S.pantalla === "sinpermiso") return S.sesion
    ? aviso(m(S).sinAcceso, m(S).sinAccesoTexto, `<a class="btn main" href="${RUTA}/crear">${t(S).nav.create}</a>`)
    : aviso(m(S).sinPermiso, m(S).sinPermisoTexto, S.entrar ? `<a class="btn main" id="entrar-cuenta" href="${esc(S.entrar)}">${m(S).entrarCuenta}</a>` : "");
  return informe(S);
}
