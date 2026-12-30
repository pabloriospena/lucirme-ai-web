// Manda el grupo a sortear. Lo escrito queda en el navegador para no perderlo si se recarga. A la medición solo va
// cuántas personas son.

const form = document.querySelector<HTMLFormElement>("[data-sorteo]");
if (form) {
  const producto = form.dataset.producto!;
  const guardado = `temporada-${producto}`;
  const campos = ["grupo", "de", "personas", "vetos", "presupuesto", "fecha", "email"];
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const error = form.querySelector<HTMLElement>("[data-error]")!;
  const medir = (evento: string, datos: object = {}) => (window as any).posthog?.capture(evento, { producto, ...datos });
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
    boton.textContent = "Sorteando…";
    const datos = new FormData();
    datos.set("producto", producto);
    for (const n of campos) datos.set(n, campo(n).value);
    datos.set("acepta", "1");
    try {
      const r = await fetch("/api/temporada/sorteo", { method: "POST", body: datos });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ir) throw new Error(d.error || "No pudimos hacer el sorteo. Intenta de nuevo.");
      medir("temporada_guardado", { personas: campo("personas").value.split("\n").filter((x) => x.trim()).length });
      window.location.assign(d.ir);
    } catch (e: any) {
      error.textContent = e?.message === "Failed to fetch" ? "Sin conexión. Intenta de nuevo." : e.message;
      boton.disabled = false;
      boton.textContent = texto;
    }
  });
}
