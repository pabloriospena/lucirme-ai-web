// La calculadora corre en el navegador. Las cifras solo salen de aquí si la persona compra el informe. A la medición no
// va ninguna cifra, solo que se calculó.
import { MOMENTOS, pesos, resumen, validarNomina } from "../../lib/temporada/nomina.ts";

const form = document.querySelector<HTMLFormElement>("[data-nomina]");
if (form) {
  const producto = form.dataset.producto!;
  const guardado = `temporada-${producto}`;
  const caja = form.querySelector<HTMLElement>("[data-grupos]")!;
  const resultado = form.querySelector<HTMLElement>("[data-resultado]")!;
  const error = form.querySelector<HTMLElement>("[data-error]")!;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const medir = (evento: string) => (window as any).posthog?.capture(evento, { producto });

  const grupo = (g: { personas?: string; salario?: string; alza?: string } = {}) => {
    if (caja.children.length >= Number(form.dataset.max)) return;
    const fila = document.createElement("div");
    fila.className = "grupo-nomina";
    for (const [n, texto, valor] of [["personas", "Personas", g.personas ?? ""], ["salario", "Sueldo al mes", g.salario ?? ""], ["alza", "Alza %", g.alza ?? form.dataset.inflacion!]]) {
      const l = document.createElement("label");
      const i = document.createElement("input");
      i.type = "number";
      i.min = "0";
      i.step = n === "alza" ? "0.01" : "1";
      i.inputMode = n === "alza" ? "decimal" : "numeric";
      i.dataset.g = n;
      i.value = valor;
      l.append(texto, i);
      fila.append(l);
    }
    caja.append(fila);
  };

  const leer = () => ({
    minimos: campo("minimos").value,
    horas: campo("horas").value,
    exonerada: campo("exonerada").checked,
    grupos: Array.from(caja.children, (f) => Object.fromEntries(Array.from(f.querySelectorAll("input"), (i) => [i.dataset.g!, i.value]))),
  });

  let antes: any = {};
  try { antes = JSON.parse(localStorage.getItem(guardado) || "{}"); } catch {}
  if (antes.minimos) campo("minimos").value = antes.minimos;
  if (antes.horas) campo("horas").value = antes.horas;
  if (antes.exonerada === false) campo("exonerada").checked = false;
  (antes.grupos?.length ? antes.grupos : [{}]).forEach(grupo);
  form.querySelector("[data-sumar-grupo]")!.addEventListener("click", () => grupo());

  const pintar = () => {
    const n = validarNomina(leer());
    error.textContent = typeof n === "string" ? n : "";
    resultado.hidden = typeof n === "string";
    if (typeof n === "string") return false;
    const r = resumen(n);
    form.querySelector("[data-diferencia]")!.textContent = `${pesos(r.diferencia)} más`;
    form.querySelector("[data-anio]")!.textContent = `${pesos(r.anio)} en el año, con ${r.personas} ${r.personas === 1 ? "persona" : "personas"}, frente a un año con los costos de hoy.`;
    form.querySelector("[data-meses]")!.replaceChildren(...MOMENTOS.map((m) => {
      const d = document.createElement("div");
      d.className = "entry";
      const t = document.createElement("span");
      t.textContent = m.titulo;
      const v = document.createElement("b");
      v.textContent = `${pesos(r[m.clave].total)} al mes`;
      d.append(t, v);
      return d;
    }));
    return true;
  };

  form.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    try { localStorage.setItem(guardado, JSON.stringify(leer())); } catch {}
    if (!resultado.hidden && t.name !== "email" && t.name !== "acepta") pintar();
  });
  form.querySelector("[data-calcular]")!.addEventListener("click", () => {
    if (!pintar()) return;
    medir("nomina_calculada");
    resultado.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  form.querySelector("[data-planes]")!.addEventListener("click", () => medir("nomina_ver_planes"));

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    // Con Enter en un campo de la calculadora solo se calcula.
    if (resultado.hidden) return void pintar();
    const boton = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    const aviso = form.querySelector<HTMLElement>("[data-error-pago]")!;
    if (boton.disabled || !pintar()) return;
    aviso.textContent = !campo("email").value || !campo("email").checkValidity() ? "Escribe un correo válido." : !campo("acepta").checked ? "Marca la casilla para continuar." : "";
    if (aviso.textContent) return;
    const texto = boton.textContent;
    boton.disabled = true;
    boton.textContent = "Guardando…";
    const datos = new FormData();
    datos.set("datos", JSON.stringify(leer()));
    datos.set("email", campo("email").value);
    datos.set("acepta", "1");
    try {
      const r = await fetch("/api/temporada/nomina", { method: "POST", body: datos });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ir) throw new Error(d.error || "No pudimos guardarlo. Intenta de nuevo.");
      medir("temporada_guardado");
      window.location.assign(d.ir);
    } catch (e: any) {
      aviso.textContent = e?.message === "Failed to fetch" ? "Sin conexión. Intenta de nuevo." : e.message;
      boton.disabled = false;
      boton.textContent = texto;
    }
  });
}
