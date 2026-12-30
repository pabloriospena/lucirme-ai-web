// Arma el regalo en la página. Nada sale del celular hasta tocar Guardar. Los textos quedan en el navegador para no
// perderlos si se recarga. A la medición solo van el nombre del paso y cuántas fotos hay.
import { validarTarjeta } from "../../lib/temporada/tarjeta.ts";
import { MAX_FOTOS } from "../../lib/temporada/catalogo.ts";
import { reducir } from "./fotos.ts";
import { pintarRegalo } from "./regalo.ts";

const form = document.querySelector<HTMLFormElement>("[data-armar]");
if (form) {
  const producto = form.dataset.producto!;
  const guardado = `temporada-${producto}`;
  const campos = ["para", "de", "mensaje", "cancion", "desde", "email"] as const;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const error = form.querySelector<HTMLElement>("[data-error]")!;
  const lista = form.querySelector<HTMLElement>("[data-miniaturas]")!;
  const entrada = form.querySelector<HTMLInputElement>("[data-fotos]")!;
  const fotos: { blob: Blob; url: string }[] = [];
  const medir = (evento: string, datos: object = {}) => (window as any).posthog?.capture(evento, { producto, ...datos });

  try {
    const antes = JSON.parse(localStorage.getItem(guardado) || "{}");
    for (const n of campos) if (antes[n] && campo(n)) campo(n).value = String(antes[n]);
  } catch {}
  let empezado = false;
  form.addEventListener("input", () => {
    if (!empezado) { empezado = true; medir("temporada_empezado"); }
    try { localStorage.setItem(guardado, JSON.stringify(Object.fromEntries(campos.map((n) => [n, campo(n)?.value ?? ""])))); } catch {}
  });

  const pintarLista = () => {
    lista.replaceChildren(...fotos.map((f, i) => {
      const li = document.createElement("li");
      const img = document.createElement("img");
      img.src = f.url;
      img.alt = `Foto ${i + 1}`;
      const quitar = document.createElement("button");
      quitar.type = "button";
      quitar.textContent = "×";
      quitar.setAttribute("aria-label", `Quitar la foto ${i + 1}`);
      quitar.addEventListener("click", () => { URL.revokeObjectURL(f.url); fotos.splice(fotos.indexOf(f), 1); pintarLista(); });
      li.append(img, quitar);
      return li;
    }));
  };

  let leyendo: Promise<void> = Promise.resolve();
  entrada.addEventListener("change", () => {
    const nuevas = Array.from(entrada.files ?? []);
    entrada.value = "";
    error.textContent = "";
    leyendo = leyendo.then(async () => {
      for (const archivo of nuevas) {
        if (fotos.length >= MAX_FOTOS) { error.textContent = `Máximo ${MAX_FOTOS} fotos.`; break; }
        try {
          const blob = await reducir(archivo);
          fotos.push({ blob, url: URL.createObjectURL(blob) });
          pintarLista();
        } catch {
          error.textContent = "No pudimos abrir una de las fotos. Prueba con otra en JPG o PNG.";
        }
      }
    });
  });

  const leer = () => validarTarjeta(Object.fromEntries(campos.map((n) => [n, campo(n)?.value ?? ""])));

  form.querySelector("[data-ver]")?.addEventListener("click", async () => {
    await leyendo;
    const t = leer();
    error.textContent = typeof t === "string" ? t : "";
    if (typeof t === "string") return;
    medir("temporada_vista_previa", { fotos: fotos.length, con_cancion: Boolean(t.cancion) });
    const velo = document.createElement("div");
    velo.className = "velo ph-no-capture";
    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.className = "cerrar";
    cerrar.textContent = "Seguir editando";
    const hoja = document.createElement("div");
    hoja.className = "regalo";
    cerrar.addEventListener("click", () => { velo.remove(); document.body.style.overflow = ""; });
    velo.append(cerrar, hoja);
    form.closest(".temporada")!.append(velo);
    document.body.style.overflow = "hidden";
    pintarRegalo(hoja, { ...t, fotos: fotos.map((f) => f.url) });
    cerrar.focus();
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const boton = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    if (boton.disabled) return;
    await leyendo;
    const t = leer();
    const acepta = campo("acepta");
    error.textContent = typeof t === "string" ? t : !campo("email").checkValidity() || !campo("email").value ? "Escribe un correo válido." : !acepta.checked ? "Marca la casilla para continuar." : "";
    if (error.textContent) return;
    const texto = boton.textContent;
    boton.disabled = true;
    boton.textContent = "Guardando…";
    const datos = new FormData();
    datos.set("producto", producto);
    datos.set("datos", JSON.stringify(t));
    datos.set("email", campo("email").value);
    datos.set("acepta", "1");
    fotos.forEach((f, i) => datos.append("foto", f.blob, `${i}.jpg`));
    try {
      const r = await fetch("/api/temporada/crear", { method: "POST", body: datos });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ir) throw new Error(d.error || "No pudimos guardarlo. Intenta de nuevo.");
      medir("temporada_guardado", { fotos: fotos.length });
      window.location.assign(d.ir);
    } catch (e: any) {
      error.textContent = e?.message === "Failed to fetch" ? "Sin conexión. Intenta de nuevo." : e.message;
      boton.disabled = false;
      boton.textContent = texto;
    }
  });
}
