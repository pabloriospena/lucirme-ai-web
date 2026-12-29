// El tablero de Al Peso en el navegador. Con cuenta, lo guardado vive en /api/al-peso; en vista previa sin cuenta,
// en este navegador. Las cuentas y el HTML salen de src/lib/alpeso.
import { leerAlertas } from "../lib/alpeso/alertas.ts";
import { archivoCalendario } from "../lib/alpeso/calendario.ts";
import { ejemplo } from "../lib/alpeso/ejemplo.ts";
import { columnasValidas, leerTabla, movimientosDeTabla, obligacionesDeTabla, type Campo, type Como, type Tabla } from "../lib/alpeso/tabla.ts";
import {
  aCsv, estadoVacio, hoyColombia, ligasDe, moverMes, nombreMes, operar, pagosFijos, pesos, sigueDe, validar, type Accion, type Estado, type Liga, type Movimiento, type Sentido,
} from "../lib/alpeso/movimientos.ts";
import {
  FILAS_A_LA_VISTA, filtrar, leerMonto, vistaCategorias, vistaChips, vistaFijos, vistaMeses, vistaMovimientos, vistaObligaciones, vistaLibre, vistaSemana, vistaCambios, vistaTabla,
  vistaImportar, vistaSigue, type Permiso,
} from "../lib/alpeso/vista.ts";

const CLAVE = "lucirme-al-peso";
const DESPUES = "lucirme-al-peso-despues";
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
  let obligacionesPintadas = "";
  let plan = raiz.dataset.plan !== "no";
  let tabla: { texto: string; leida: Tabla } | null = null;
  const entrar = raiz.dataset.entrar ?? "/v2/entrar";
  let despues = false;
  try { despues = localStorage.getItem(DESPUES) === "1"; } catch { /* sin almacenamiento */ }
  /** Lo anotado sin cuenta que espera que la persona diga si pasa a la suya. */
  let pendiente: Estado | null = null;
  let borrado: { mov: Movimiento; ligas: Liga[] } | null = null;
  let siguePintado = "";
  const estado = () => demo ?? mio;

  let reloj: ReturnType<typeof setTimeout> | undefined;
  const avisar = (texto: string, mal = false, deshacer = false) => {
    const p = $("[data-aviso]");
    p.textContent = texto;
    if (deshacer) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Deshacer";
      b.className = "ml-3 min-h-11 cursor-pointer font-bold text-v2-accion underline underline-offset-4";
      b.setAttribute("data-deshacer", "");
      p.append(b);
    }
    p.hidden = !texto;
    p.classList.toggle("text-v2-error", mal);
    clearTimeout(reloj);
    if (texto) reloj = setTimeout(() => { p.hidden = true; }, deshacer ? 10000 : 6000);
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
    const enCurso = mes === hoy.slice(0, 7);
    const sinNada = !e.movimientos.length && !e.obligaciones.length;
    // Sin datos no se muestran cifras en cero ni tarjetas vacías.
    const mostrar = (s: string, si: boolean) => { const el = raiz.querySelector<HTMLElement>(s); if (el) el.hidden = !si; };
    $("[data-resumen]").innerHTML = sinNada ? "" : vistaLibre(e, mes, hoy);
    mostrar("[data-resumen]", !sinNada);
    const sigue = demo ? "" : pendiente ? vistaImportar(pendiente.movimientos.length + pendiente.obligaciones.length)
      : enCurso ? vistaSigue(sigueDe(e, hoy, modo === "cuenta" || despues), entrar) : "";
    if (sigue !== siguePintado) $("[data-sigue]").innerHTML = siguePintado = sigue;
    mostrar("[data-sigue]", Boolean(sigue));
    for (const s of ["[data-obligaciones]", "[data-nota-obligaciones]", "[data-categorias]", "[data-cambios]", "[data-meses]", "[data-movimientos]"]) mostrar(s, !sinNada);
    mostrar("[data-semana]", !sinNada && enCurso);
    mostrar("[data-fijos]", !sinNada && enCurso);
    // Solo se vuelve a pintar si cambió, para no borrar lo que se esté escribiendo en un formulario.
    const html = vistaObligaciones(e, mes, hoy, modo !== "muestra");
    if (html !== obligacionesPintadas) {
      const caja = $("[data-obligaciones]");
      // Lo que estaba abierto sigue abierto.
      const abiertos = [...caja.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.abre);
      caja.innerHTML = obligacionesPintadas = html;
      caja.querySelectorAll<HTMLDetailsElement>("details").forEach((d) => { d.open = abiertos.includes(d.dataset.abre); });
    }
    const tope = $("[data-categorias]").querySelector("details")?.open;
    $("[data-categorias]").innerHTML = vistaCategorias(e, mes);
    if (tope) $("[data-categorias]").querySelector("details")!.open = true;
    $("[data-semana]").innerHTML = vistaSemana(e, hoy);
    $("[data-cambios]").innerHTML = vistaCambios(e, mes, hoy);
    $("[data-fijos]").innerHTML = vistaFijos(e, hoy, modo !== "muestra");
    $("[data-meses]").innerHTML = vistaMeses(e, mes);
    const busca = $<HTMLInputElement>("[data-buscar]").value;
    $("[data-lista]").innerHTML = vistaMovimientos(filtrar(e, mes, busca, elegida), cuantas,
      busca || elegida ? undefined : `Todavía no hay movimientos en ${nombreMes(mes).split(" ")[0]}.`);
    $("[data-demo]").hidden = !demo;
    $("[data-volver]").hidden = modo === "muestra";
    const vacio = mio.movimientos.length === 0 && mio.obligaciones.length === 0;
    $("[data-ver-ejemplo]").hidden = Boolean(demo) || !vacio;
    $("[data-pie]").hidden = Boolean(demo) || vacio;
  };

  const pintarChips = () => {
    const sentido = (raiz.querySelector<HTMLInputElement>('[name="sentido"]:checked')?.value ?? "sale") as Sentido;
    // En el ejemplo de quien no ha entrado no hay formulario para anotar.
    const caja = raiz.querySelector("[data-chips]");
    if (caja) caja.innerHTML = vistaChips(sentido);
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

  /** Cambios de obligaciones: la misma acción sirve aquí y en el servidor. */
  const obligar = async (accion: Accion, aviso: string) => {
    const h = await hacer(accion, { ...accion });
    if (h) avisar(aviso);
    return h;
  };

  const guardarObligacion = async (form: HTMLFormElement) => {
    const valor = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value.trim();
    const nombre = valor("nombre");
    const monto = leerMonto(valor("monto"));
    const dia = Number(valor("dia"));
    if (!nombre) return avisar("Escribe qué pagas.", true);
    if (!monto) return avisar("Escribe cuánto es, en pesos.", true);
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return avisar("El día va del 1 al 31.", true);
    const id = form.dataset.id;
    // Se cierra el formulario para que al volver a pintar quede a la vista la lista.
    const abierto = form.closest("details");
    if (abierto) abierto.open = false;
    const h = await obligar({ accion: "obligacion", id, nombre, monto, dia, categoria: valor("categoria"), mes }, id ? "Cambios guardados." : "Obligación guardada.");
    if (!h && abierto) abierto.open = true;
  };

  const permiso = (): Permiso => (plan ? "plan" : modo !== "cuenta" ? "entrar" : mio.tablaUsada ? "pagar" : "gratis");

  const pintarTabla = () => {
    const caja = raiz.querySelector("[data-tabla-vista]");
    if (caja) caja.innerHTML = tabla ? vistaTabla(tabla.leida, hoy, permiso(), entrar) : "";
  };

  const revisarTabla = () => {
    const texto = $<HTMLTextAreaElement>("[data-tabla-texto]").value;
    const leida = leerTabla(texto, hoy);
    tabla = leida ? { texto, leida } : null;
    pintarTabla();
    if (!leida) avisar("No encontré una tabla. Pega al menos dos columnas, como el nombre y el valor.", true);
  };

  const guardarTabla = async () => {
    if (demo) return avisar("Estás en el ejemplo. Vuelve a lo tuyo para guardar.", true);
    if (!tabla) return;
    const { texto, leida } = tabla;
    const esMov = leida.como === "movimientos";
    const filas = esMov ? movimientosDeTabla(leida, hoy).movimientos : [];
    const accion: Accion = esMov
      ? { accion: "agregar", nuevos: filas, gratis: !plan }
      : { accion: "obligaciones", filas: obligacionesDeTabla(leida, hoy).obligaciones, mes };
    const h = await hacer(accion, { accion: "tabla", texto, columnas: leida.columnas, como: leida.como, mes });
    if (!h) return;
    const nuevos = `${h.agregados} ${h.agregados === 1 ? "nuevo" : "nuevos"}`;
    const ya = h.repetidos ? `, ${h.repetidos} ${esMov ? "que ya estaban" : "actualizadas"}` : "";
    avisar(`Listo, ${nuevos}${ya}.`);
    tabla = null;
    $<HTMLTextAreaElement>("[data-tabla-texto]").value = "";
    pintarTabla();
    if (esMov && filas.length) { mes = filas.map((m) => m.fecha.slice(0, 7)).sort().at(-1)!; pintar(); }
  };

  const editar = async (form: HTMLFormElement) => {
    if (demo) return avisar("Estás en el ejemplo. Vuelve a lo tuyo para editar.", true);
    const valor = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value.trim();
    const monto = leerMonto(valor("monto"));
    const fecha = valor("fecha");
    const accion: Accion = { accion: "editar", id: form.dataset.id!, monto, fecha, detalle: valor("detalle") };
    if (!monto || !validar({ ...accion, sentido: "sale" })) return avisar("Revisa el valor y la fecha.", true);
    const h = await hacer(accion, { ...accion });
    if (!h) return;
    mes = fecha.slice(0, 7);
    pintar();
    avisar("Cambios guardados.");
  };

  const borrar = async (id: string) => {
    const e = estado();
    const mov = e.movimientos.find((m) => m.id === id);
    if (!mov) return;
    const antes = { mov, ligas: ligasDe(e, id) };
    const h = await hacer({ accion: "borrar", id }, { accion: "borrar", id });
    if (!h) return;
    borrado = antes;
    avisar("Movimiento borrado.", false, true);
  };

  const deshacer = async () => {
    if (!borrado) return;
    const accion: Accion = { accion: "restaurar", ...borrado };
    borrado = null;
    avisar("");
    const h = await hacer(accion, { ...accion });
    if (h) avisar("Listo, volvió a tu lista.");
  };

  const olvidarLocal = () => {
    pendiente = null;
    try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  };

  const pasarALaCuenta = async () => {
    if (!pendiente) return;
    const h = await hacer({ accion: "importar", estado: pendiente }, { accion: "importar", estado: pendiente });
    if (!h) return;
    olvidarLocal();
    pintar();
    avisar("Listo, lo anotado quedó en tu cuenta.");
  };

  const guardarIngreso = async (form: HTMLFormElement) => {
    const monto = leerMonto((form.elements.namedItem("monto") as HTMLInputElement).value);
    if (!monto) return avisar("Escribe cuánto te entra, en pesos.", true);
    const mov = { fecha: hoy, hora: "", monto, sentido: "entra" as const, categoria: "Sueldo y pagos", detalle: "Ingreso del mes", medio: "" as const, origen: "mano" as const };
    const h = await hacer({ accion: "agregar", nuevos: [mov] }, { accion: "anotar", mov });
    if (h?.agregados) avisar(`Anotado, entran ${pesos(monto)}.`);
  };

  const irA = (s: string) => raiz.querySelector<HTMLElement>(s)?.scrollIntoView?.({ behavior: "smooth", block: "start" });

  const descargar = (contenido: string, tipo: string, nombre: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
    else if (form.dataset.form === "editar") void editar(form);
    else if (form.dataset.form === "ingreso") void guardarIngreso(form);
    else if (form.dataset.form === "obligacion") void guardarObligacion(form);
    else if (form.dataset.form === "tope") {
      const categoria = (form.elements.namedItem("categoria") as HTMLSelectElement).value;
      const monto = leerMonto((form.elements.namedItem("monto") as HTMLInputElement).value);
      void hacer({ accion: "tope", categoria, monto }, { accion: "tope", categoria, monto });
    }
  });

  raiz.addEventListener("change", (ev) => {
    const t = ev.target as HTMLSelectElement;
    if (tabla && t.dataset.columna) {
      const columnas = { ...tabla.leida.columnas, [t.dataset.columna as Campo]: t.value === "" ? undefined : Number(t.value) };
      tabla.leida = { ...tabla.leida, columnas: columnasValidas(tabla.leida, columnas) };
      pintarTabla();
    } else if (tabla && t.hasAttribute("data-como")) {
      tabla.leida = { ...tabla.leida, como: t.value as Como };
      pintarTabla();
    } else if (t.name === "sentido") pintarChips();
    else if (t.dataset.categoria) void hacer({ accion: "categoria", id: t.dataset.categoria, categoria: t.value }, { accion: "categoria", id: t.dataset.categoria, categoria: t.value });
    else if (t.hasAttribute("data-filtro")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("input", (ev) => {
    if ((ev.target as HTMLElement).hasAttribute("data-buscar")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest("button");
    if (!b) return;
    if (b.dataset.borrar) void borrar(b.dataset.borrar);
    else if (b.hasAttribute("data-deshacer")) void deshacer();
    else if (b.hasAttribute("data-importar")) void pasarALaCuenta();
    else if (b.hasAttribute("data-descartar")) { olvidarLocal(); pintar(); }
    else if (b.hasAttribute("data-despues")) {
      despues = true;
      try { localStorage.setItem(DESPUES, "1"); } catch { /* sin almacenamiento */ }
      pintar();
    } else if (b.hasAttribute("data-ir-anotar")) {
      irA('[data-form="anotar"]');
      raiz.querySelector<HTMLInputElement>('[data-form="anotar"] [name="monto"]')?.focus({ preventScroll: true });
    } else if (b.hasAttribute("data-nueva-obligacion")) {
      const d = raiz.querySelector<HTMLDetailsElement>('[data-obligaciones] details[data-abre="nueva"]');
      $("[data-obligaciones]").hidden = false;
      if (d) { d.open = true; d.scrollIntoView?.({ behavior: "smooth", block: "center" }); d.querySelector<HTMLInputElement>('[name="nombre"]')?.focus({ preventScroll: true }); }
    } else if (b.hasAttribute("data-ver-otros")) {
      $<HTMLSelectElement>("[data-filtro]").value = "Otros";
      pintar();
      irA("[data-lista]");
    } else if (b.hasAttribute("data-ver-semana")) irA("[data-semana]");
    else if (b.dataset.pagada) void obligar({ accion: "pagada", id: b.dataset.pagada, mes, mov: b.dataset.mov }, "Marcada como pagada.");
    else if (b.dataset.noPagada) void obligar({ accion: "noPagada", id: b.dataset.noPagada, mes }, "Vuelve a quedar por pagar.");
    else if (b.dataset.quitarObligacion) void obligar({ accion: "quitarObligacion", id: b.dataset.quitarObligacion }, "Obligación quitada. Tus movimientos siguen.");
    else if (b.dataset.fijo) {
      const f = pagosFijos(estado().movimientos, hoy, estado().obligaciones)[Number(b.dataset.fijo)];
      if (f) void obligar({ accion: "obligacion", nombre: f.detalle, monto: f.monto, dia: Number(f.fecha.slice(8, 10)), categoria: f.categoria, mes: hoy.slice(0, 7) }, "Quedó en tus obligaciones.");
    }
    else if (b.hasAttribute("data-ver-mas")) { cuantas += FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-mes-anterior")) { mes = moverMes(mes, -1); cuantas = FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-mes-siguiente")) { mes = moverMes(mes, 1); cuantas = FILAS_A_LA_VISTA; pintar(); }
    else if (b.hasAttribute("data-ver-ejemplo")) { demo = ejemplo(hoy); mes = hoy.slice(0, 7); avisar(""); pintar(); }
    else if (b.hasAttribute("data-volver")) { demo = null; mes = hoy.slice(0, 7); avisar(""); pintar(); }
    else if (b.hasAttribute("data-descargar")) descargar("\ufeff" + aCsv(mio.movimientos), "text/csv;charset=utf-8", `al-peso-${hoy}.csv`);
    else if (b.hasAttribute("data-calendario")) descargar(archivoCalendario(estado().obligaciones, hoy), "text/calendar;charset=utf-8", "al-peso-pagos.ics");
    else if (b.hasAttribute("data-tabla-revisar")) revisarTabla();
    else if (b.hasAttribute("data-tabla-guardar")) void guardarTabla();
    else if (b.hasAttribute("data-copiar-texto")) {
      const texto = raiz.querySelector(`[data-texto="${b.dataset.copiarTexto}"]`)?.textContent ?? "";
      navigator.clipboard?.writeText(texto.trim()).then(() => { b.textContent = "Copiado"; }, () => avisar("No se pudo copiar. Selecciona el texto y cópialo.", true));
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
    const fecha = raiz.querySelector<HTMLInputElement>('[name="fecha"]');
    if (fecha) fecha.value = hoy;
    let enNavegador: Estado | null = null;
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
      if (Array.isArray(guardado?.movimientos)) enNavegador = { ...estadoVacio(), ...guardado };
    } catch { /* lo guardado no sirve: se empieza de cero */ }
    if (modo === "local" && enNavegador) mio = enNavegador;
    pintar();
    if (modo === "cuenta") {
      try {
        const d = await conCuenta();
        mio = d.estado;
        plan = Boolean(d.plan);
        if (enNavegador && (enNavegador.movimientos.length || enNavegador.obligaciones.length)) pendiente = enNavegador;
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
