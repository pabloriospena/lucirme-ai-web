// El formulario del kit de campaña y la pantalla donde se escribe. A la medición no va nada de lo escrito.
const campos = ["nombre", "cargo", "lugar", "movimiento", "historia", "propuestas", "publico", "tono", "email"];
const form = document.querySelector<HTMLFormElement>("[data-kit]");
if (form) {
  const producto = form.dataset.producto!;
  const guardado = `temporada-${producto}`;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const error = form.querySelector<HTMLElement>("[data-error]")!;
  const medir = (evento: string) => (window as any).posthog?.capture(evento, { producto });
  try {
    const antes = JSON.parse(localStorage.getItem(guardado) || "{}");
    for (const n of campos) if (antes[n]) campo(n).value = String(antes[n]);
  } catch {}
  let empezado = false;
  form.addEventListener("input", () => {
    if (!empezado) { empezado = true; medir("temporada_empezado"); }
    try { localStorage.setItem(guardado, JSON.stringify(Object.fromEntries(campos.map((n) => [n, campo(n).value])))); } catch {}
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const boton = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    if (boton.disabled) return;
    error.textContent = !campo("email").value || !campo("email").checkValidity() ? "Escribe un correo válido." : !campo("acepta").checked ? "Marca la casilla para continuar." : "";
    if (error.textContent) return;
    const texto = boton.textContent;
    boton.disabled = true;
    boton.textContent = "Guardando…";
    const datos = new FormData();
    for (const n of campos) datos.set(n, campo(n).value);
    datos.set("acepta", "1");
    try {
      const r = await fetch("/api/temporada/kit", { method: "POST", body: datos });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ir) throw new Error(d.error || "No pudimos guardarlo. Intenta de nuevo.");
      medir("temporada_guardado");
      window.location.assign(d.ir);
    } catch (e: any) {
      error.textContent = e?.message === "Failed to fetch" ? "Sin conexión. Intenta de nuevo." : e.message;
      boton.disabled = false;
      boton.textContent = texto;
    }
  });
}

const escribir = async (id: string, zona: HTMLElement, boton?: HTMLButtonElement) => {
  const error = zona.querySelector<HTMLElement>("[data-error]")!;
  error.textContent = "";
  const datos = new FormData();
  datos.set("id", id);
  if (boton) { boton.disabled = true; boton.textContent = "Escribiendo…"; }
  const r = await fetch("/api/temporada/kit", { method: "PUT", body: datos }).catch(() => undefined);
  if (r?.ok) return window.location.reload();
  const d = await r?.json().catch(() => ({}));
  error.textContent = d?.error || "Sin conexión. Actualiza la página para intentar de nuevo.";
  zona.querySelector("[data-escribiendo]")?.remove();
  if (boton) { boton.disabled = false; boton.textContent = "Escribir otra versión"; return; }
  const otra = document.createElement("button");
  otra.type = "button";
  otra.className = "btn main";
  otra.textContent = "Intentar de nuevo";
  otra.addEventListener("click", () => { otra.remove(); escribir(id, zona); });
  zona.append(otra);
};

for (const zona of document.querySelectorAll<HTMLElement>("[data-pedido]")) {
  const pendiente = zona.querySelector<HTMLElement>("[data-escribiendo]");
  if (pendiente) escribir(zona.dataset.pedido!, zona);
  zona.querySelector<HTMLButtonElement>("[data-otra]")?.addEventListener("click", (ev) => escribir(zona.dataset.pedido!, zona, ev.currentTarget as HTMLButtonElement));
  zona.querySelector("[data-descargar]")?.addEventListener("click", () => {
    const texto = [zona.querySelector("h2")!.textContent, ...Array.from(zona.querySelectorAll("[data-kit-textos] section"), (s) =>
      [`\n## ${s.querySelector("h3")!.textContent}`, ...Array.from(s.querySelectorAll(".texto-kit"), (p) => p.textContent)].join("\n\n"))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
    a.download = "kit-de-campana.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copiar]")) {
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copiar!);
      b.textContent = "Copiado";
    } catch {
      b.textContent = "Selecciona el texto para copiarlo";
    }
  });
}
