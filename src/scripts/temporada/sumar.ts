// Manda el mensaje de un familiar, con su foto ya reducida. Sin medición.
import { reducir } from "./fotos.ts";

const form = document.querySelector<HTMLFormElement>("[data-sumar]");
form?.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const boton = form.querySelector<HTMLButtonElement>("[type=submit]")!;
  const error = form.querySelector<HTMLElement>("[data-error]")!;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  if (boton.disabled) return;
  error.textContent = !campo("nombre").value.trim() ? "Escribe tu nombre." : !campo("mensaje").value.trim() ? "Escribe un mensaje." : !campo("acepta").checked ? "Marca la casilla para continuar." : "";
  if (error.textContent) return;
  boton.disabled = true;
  boton.textContent = "Enviando…";
  try {
    const datos = new FormData();
    datos.set("invita", form.dataset.invita!);
    datos.set("nombre", campo("nombre").value);
    datos.set("mensaje", campo("mensaje").value);
    datos.set("acepta", "1");
    const archivo = form.querySelector<HTMLInputElement>("input[type=file]")!.files?.[0];
    if (archivo) datos.set("foto", await reducir(archivo).catch(() => { throw new Error("No pudimos abrir la foto. Prueba con otra en JPG o PNG."); }), "foto.jpg");
    const r = await fetch("/api/temporada/aporte", { method: "POST", body: datos });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "No pudimos sumar tu mensaje. Intenta de nuevo.");
    const h = document.createElement("h2");
    h.textContent = "Listo, tu mensaje quedó en la tarjeta";
    form.replaceChildren(h);
  } catch (e: any) {
    error.textContent = e?.message === "Failed to fetch" ? "Sin conexión. Intenta de nuevo." : e.message;
    boton.disabled = false;
    boton.textContent = "Sumar mi mensaje";
  }
});
