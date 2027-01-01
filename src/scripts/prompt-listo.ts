// Navegador de Prompt listo (componente PromptListo).
import { DE_LA_PERSONA } from "../lib/prompt-listo.ts";

const CLAVE = "lucirme-prompt-listo";
type Guardado = { ia?: string; valores?: Record<string, string> };
const leer = (): Guardado => {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? "{}") ?? {}; } catch { return {}; }
};
const guardar = (g: Guardado) => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch {} };
const recuerdo = (camino: string, clave: string, nombre: string) => (DE_LA_PERSONA.has(nombre) ? nombre : `${camino}|${clave}`);

const cajas = [...document.querySelectorAll<HTMLElement>("[data-prompt-listo]")];
const campos = (caja: HTMLElement) => [...caja.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-campo]")];

const pintar = (caja: HTMLElement) => {
  for (const c of campos(caja)) {
    const marca = caja.querySelector<HTMLElement>(`[data-marca="${c.dataset.campo}"]`);
    if (marca) marca.textContent = c.value.trim() || c.dataset.nombre!;
  }
};

const elegirIa = (clave: string | undefined) => {
  for (const caja of cajas) {
    const boton = caja.querySelector<HTMLButtonElement>(`[data-ia="${clave}"]`) ?? caja.querySelector<HTMLButtonElement>("[data-ia]")!;
    caja.querySelectorAll("[data-ia]").forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
    const abrir = caja.querySelector<HTMLAnchorElement>("[data-abrir]")!;
    abrir.href = boton.dataset.url!;
    abrir.textContent = `Copiar y abrir ${boton.textContent}`;
  }
};

for (const caja of cajas) {
  const camino = caja.dataset.camino!;
  const aviso = caja.querySelector<HTMLElement>("[data-aviso]")!;
  const guardados = leer().valores ?? {};
  for (const c of campos(caja)) {
    if (!c.value) c.value = guardados[recuerdo(camino, c.dataset.campo!, c.dataset.nombre!)] ?? "";
    c.addEventListener("input", () => {
      const g = leer();
      g.valores = { ...g.valores, [recuerdo(camino, c.dataset.campo!, c.dataset.nombre!)]: c.value };
      guardar(g);
      pintar(caja);
      aviso.textContent = "";
    });
  }
  pintar(caja);

  caja.querySelectorAll<HTMLButtonElement>("[data-ia]").forEach((b) => b.addEventListener("click", () => {
    guardar({ ...leer(), ia: b.dataset.ia });
    elegirIa(b.dataset.ia);
    aviso.textContent = "";
  }));

  // Con huecos sin llenar, el primer toque lleva al primero. El segundo copia como esté.
  let avisado = false;
  const copiar = (abre: string | undefined, evento: Event) => {
    const vacio = campos(caja).find((c) => !c.value.trim());
    if (vacio && !avisado) {
      avisado = true;
      evento.preventDefault();
      vacio.focus();
      aviso.textContent = "Te falta llenar un hueco. Toca otra vez para copiarlo así.";
      return;
    }
    const texto = caja.querySelector("[data-texto]")!.textContent ?? "";
    const listo = () => {
      aviso.textContent = abre ? `Copiado. Pégalo en ${abre}.` : "Copiado.";
      (window as any).posthog?.capture("prompt_copiado", { recurso: "camino", prompt: caja.dataset.id, ia: abre ?? "solo-copiar" });
      anotar(caja, aviso);
      caja.dispatchEvent(new CustomEvent("lucirme-paso-terminado", { bubbles: true }));
    };
    const falla = () => { aviso.textContent = "No se pudo copiar. Selecciona el texto del prompt y cópialo."; };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texto).then(listo, falla);
    else falla();
  };
  const abrir = caja.querySelector<HTMLAnchorElement>("[data-abrir]")!;
  abrir.addEventListener("click", (e) => copiar(caja.querySelector('[data-ia][aria-pressed="true"]')?.textContent ?? undefined, e));
  caja.querySelector("[data-solo-copiar]")!.addEventListener("click", (e) => copiar(undefined, e));
}
elegirIa(leer().ia);

// Con cuenta: el día cuenta para la racha (una vez al día) y lo llenado queda en Mi caja de prompts.
function anotar(caja: HTMLElement, aviso: HTMLElement) {
  if (!caja.dataset.sesion) return;
  const enviar = (url: string, cuerpo: unknown) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), keepalive: true });
  enviar("/api/avance", { accion: "prompt" })
    .then((r) => { if (r.ok) aviso.textContent += " Hoy ya cuenta para tu racha."; })
    .catch(() => {});
  const valores = Object.fromEntries(campos(caja).filter((c) => c.value.trim()).map((c) => [c.dataset.campo!, c.value.trim()]));
  if (Object.keys(valores).length) enviar("/api/caja", { prompt: caja.dataset.id, valores }).catch(() => {});
}
