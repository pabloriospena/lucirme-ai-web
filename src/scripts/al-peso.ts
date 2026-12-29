// El tablero de Al Peso en el navegador. Con cuenta, lo guardado vive en /api/al-peso; en vista previa sin cuenta,
// en este navegador. Las cuentas y el HTML salen de src/lib/alpeso.
import { leerAlertas } from "../lib/alpeso/alertas.ts";
import { ejemplo } from "../lib/alpeso/ejemplo.ts";
import {
  aCsv, estadoVacio, hoyColombia, moverMes, nombreMes, operar, pesos, validar, type Accion, type Estado, type Sentido,
} from "../lib/alpeso/movimientos.ts";
import {
  FILAS_A_LA_VISTA, filtrar, leerMonto, vistaCategorias, vistaChips, vistaFijos, vistaMeses, vistaMovimientos, vistaResumen, vistaSemana,
} from "../lib/alpeso/vista.ts";

const CLAVE = "lucirme-al-peso";
type Modo = "cuenta" | "local" | "muestra";

export const iniciar = (raiz: HTMLElement) => {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => raiz.querySelector<T>(s)!;
  const modo = (raiz.dataset.modo ?? "local") as Modo;
  const hoy = hoyColombia();
  let mio: Estado = estadoVacio();
  let demo: Estado | null = modo === "muestra" ? ejemplo(hoy) : null;
  let mes = hoy.slice(0, 7);
  let cuantas = FILAS_A_LA_VISTA;
  let ocupado = false;
  const estado = () => demo ?? mio;

  let reloj: ReturnType<typeof setTimeout> | undefined;
  const avisar = (texto: string, mal = false) => {
    const p = $("[data-aviso]");
    p.textContent = texto;
    p.hidden = !texto;
    p.classList.toggle("text-v2-error", mal);
    clearTimeout(reloj);
    if (texto) reloj = setTimeout(() => { p.hidden = true; }, 6000);
  };

  const pintar = () => {
    const e = estado();
    const filtro = $<HTMLSelectElement>("[data-filtro]");
    const usadas = [...new Set(e.movimientos.filter((m) => m.fecha.startsWith(mes)).map((m) => m.categoria))].sort();
    const elegida = usadas.includes(filtro.value) ? filtro.value : "";
    filtro.replaceChildren(new Option("Todas las categorías", ""), ...usadas.map((c) => new Option(c, c)));
    filtro.value = elegida;
    const nombre = nombreMes(mes);
    $("[data-mes]").textContent = nombre[0].toUpperCase() + nombre.slice(1);
    $<HTMLButtonElement>("[data-mes-siguiente]").disabled = mes >= hoy.slice(0, 7);
    $("[data-resumen]").innerHTML = vistaResumen(e, mes);
    const tope = $("[data-categorias]").querySelector("details")?.open;
    $("[data-categorias]").innerHTML = vistaCategorias(e, mes);
    if (tope) $("[data-categorias]").querySelector("details")!.open = true;
    $("[data-semana]").innerHTML = vistaSemana(e, hoy);
    $("[data-fijos]").innerHTML = vistaFijos(e, hoy);
    $("[data-meses]").innerHTML = vistaMeses(e, mes);
    $("[data-lista]").innerHTML = vistaMovimientos(filtrar(e, mes, $<HTMLInputElement>("[data-buscar]").value, elegida), cuantas);
    $("[data-demo]").hidden = !demo;
    $("[data-volver]").hidden = modo === "muestra";
    $("[data-ver-ejemplo]").hidden = Boolean(demo) || mio.movimientos.length > 0;
    $("[data-pie]").hidden = Boolean(demo) || mio.movimientos.length === 0;
  };

  const pintarChips = () => {
    const sentido = (raiz.querySelector<HTMLInputElement>('[name="sentido"]:checked')?.value ?? "sale") as Sentido;
    $("[data-chips]").innerHTML = vistaChips(sentido);
  };

  const guardarLocal = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify(mio)); }
    catch { avisar("Este navegador no deja guardar. Lo que anotes se pierde al cerrar.", true); }
  };

  const conCuenta = async (cuerpo?: unknown) => {
    const r = await fetch("/api/al-peso", cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : undefined);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error && /\s/.test(d.error) ? d.error : "No pudimos guardar. Intenta de nuevo.");
    return d;
  };

  /** Hace un cambio en lo propio. En el ejemplo no se guarda nada. */
  const hacer = async (accion: Accion, cuerpo: Record<string, unknown>) => {
    if (demo) { demo = operar(demo, accion).estado; pintar(); return { agregados: 0, repetidos: 0 }; }
    if (ocupado) return undefined;
    ocupado = true;
    try {
      if (modo === "cuenta") {
        const d = await conCuenta(cuerpo);
        mio = d.estado;
        pintar();
        return d as { agregados: number; repetidos: number; noLeidos?: number };
      }
      const h = operar(mio, accion);
      mio = h.estado;
      guardarLocal();
      pintar();
      return h;
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No pudimos guardar. Intenta de nuevo.", true);
      return undefined;
    } finally {
      ocupado = false;
    }
  };

  const anotar = async (form: HTMLFormElement, categoria: string) => {
    if (demo) { avisar("Estás en el ejemplo. Vuelve a lo tuyo para anotar.", true); return; }
    const campo = form.elements.namedItem("monto") as HTMLInputElement;
    const nota = form.elements.namedItem("detalle") as HTMLInputElement;
    const fecha = form.elements.namedItem("fecha") as HTMLInputElement;
    const sentido = (raiz.querySelector<HTMLInputElement>('[name="sentido"]:checked')?.value ?? "sale") as Sentido;
    const monto = leerMonto(campo.value);
    if (!monto) { avisar("Escribe cuánto fue, en pesos.", true); campo.focus(); return; }
    const mov = { fecha: fecha.value || hoy, hora: "", monto, sentido, categoria, detalle: nota.value.trim() || categoria, medio: "Efectivo" as const, origen: "mano" as const };
    if (!validar(mov)) { avisar("Revisa el valor y la fecha.", true); return; }
    const h = await hacer({ accion: "agregar", nuevos: [mov] }, { accion: "anotar", mov });
    if (!h?.agregados) return;
    mes = mov.fecha.slice(0, 7);
    campo.value = "";
    nota.value = "";
    pintar();
    avisar(`Anotado, ${pesos(monto)} en ${categoria}.`);
  };

  const traer = async (form: HTMLFormElement) => {
    if (demo) { avisar("Estás en el ejemplo. Vuelve a lo tuyo para traer tus alertas.", true); return; }
    const campo = form.elements.namedItem("texto") as HTMLTextAreaElement;
    const texto = campo.value.trim();
    const salida = $("[data-leido]");
    const leido = leerAlertas(texto);
    if (!leido.movimientos.length) {
      salida.textContent = "No encontré movimientos. Pega el texto de la alerta de Bancolombia, con el valor y la fecha.";
      return;
    }
    const h = await hacer({ accion: "agregar", nuevos: leido.movimientos }, { accion: "alertas", texto });
    if (!h) return;
    const partes = [`${h.agregados} ${h.agregados === 1 ? "movimiento nuevo" : "movimientos nuevos"}`];
    if (h.repetidos) partes.push(`${h.repetidos} que ya estaban`);
    if (leido.noLeidos) partes.push(`${leido.noLeidos} ${leido.noLeidos === 1 ? "valor que no entendí" : "valores que no entendí"}`);
    salida.textContent = `Listo, ${partes.join(", ")}.`;
    campo.value = "";
    // Muestra el mes más reciente de lo que entró.
    mes = leido.movimientos.map((m) => m.fecha.slice(0, 7)).sort().at(-1)!;
    pintar();
  };

  raiz.addEventListener("submit", (ev) => {
    const form = ev.target as HTMLFormElement;
    ev.preventDefault();
    avisar("");
    const boton = (ev as SubmitEvent).submitter as HTMLButtonElement | null;
    if (form.dataset.form === "anotar") {
      // Con Enter no se elige categoría: hay que tocar una.
      if (boton?.name !== "categoria") { avisar("Toca la categoría para guardar.", true); return; }
      void anotar(form, boton.value);
    } else if (form.dataset.form === "alertas") void traer(form);
    else if (form.dataset.form === "tope") {
      const categoria = (form.elements.namedItem("categoria") as HTMLSelectElement).value;
      const monto = leerMonto((form.elements.namedItem("monto") as HTMLInputElement).value);
      void hacer({ accion: "tope", categoria, monto }, { accion: "tope", categoria, monto });
    }
  });

  raiz.addEventListener("change", (ev) => {
    const t = ev.target as HTMLSelectElement;
    if (t.name === "sentido") pintarChips();
    else if (t.dataset.categoria) void hacer({ accion: "categoria", id: t.dataset.categoria, categoria: t.value }, { accion: "categoria", id: t.dataset.categoria, categoria: t.value });
    else if (t.hasAttribute("data-filtro")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("input", (ev) => {
    if ((ev.target as HTMLElement).hasAttribute("data-buscar")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest("button");
    if (!b) return;
    if (b.dataset.borrar) void hacer({ accion: "borrar", id: b.dataset.borrar }, { accion: "borrar", id: b.dataset.borrar });
    else if (b.hasAttribute("data-ver-mas")) { cuantas += FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-mes-anterior")) { mes = moverMes(mes, -1); cuantas = FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-mes-siguiente")) { mes = moverMes(mes, 1); cuantas = FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-ver-ejemplo")) { demo = ejemplo(hoy); mes = hoy.slice(0, 7); avisar(""); pintar(); }
    else if (b.hasAttribute("data-volver")) { demo = null; mes = hoy.slice(0, 7); avisar(""); pintar(); }
    else if (b.hasAttribute("data-descargar")) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\ufeff" + aCsv(mio.movimientos)], { type: "text/csv;charset=utf-8" }));
      a.download = `al-peso-${hoy}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (b.hasAttribute("data-borrar-todo")) {
      // Dos toques: el primero pide confirmar.
      if (b.dataset.seguro) {
        delete b.dataset.seguro;
        b.textContent = "Borrar todo";
        void hacer({ accion: "borrarTodo" }, { accion: "borrarTodo" });
      } else {
        b.dataset.seguro = "1";
        b.textContent = "Toca otra vez para borrar todo";
        setTimeout(() => { delete b.dataset.seguro; b.textContent = "Borrar todo"; }, 6000);
      }
    } else if (b.hasAttribute("data-copiar")) {
      navigator.clipboard?.writeText(b.dataset.copiar!).then(() => { b.textContent = "Copiada"; }, () => {});
    }
  });

  const arrancar = async () => {
    pintarChips();
    (raiz.querySelector('[name="fecha"]') as HTMLInputElement).value = hoy;
    if (modo === "local") {
      try {
        const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
        if (Array.isArray(guardado?.movimientos)) mio = { ...estadoVacio(), ...guardado };
      } catch { /* lo guardado no sirve: se empieza de cero */ }
    }
    pintar();
    if (modo === "cuenta") {
      try {
        const d = await conCuenta();
        mio = d.estado;
        // La parte del reenvío solo está en la página con plan y con dónde recibir correo.
        const direccion = raiz.querySelector<HTMLElement>("[data-direccion]");
        if (direccion && d.correo) {
          direccion.textContent = d.correo;
          const copiar = $<HTMLButtonElement>("[data-copiar]");
          copiar.dataset.copiar = d.correo;
          copiar.hidden = false;
        }
        if (direccion && d.confirmacion) {
          $("[data-confirmacion]").hidden = false;
          $("[data-codigo]").textContent = d.confirmacion;
        }
        pintar();
      } catch {
        avisar("No pudimos cargar lo guardado. Recarga la página.", true);
      }
    }
  };
  return arrancar();
};
