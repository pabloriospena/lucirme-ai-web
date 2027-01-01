// El tablero de Al Peso en el navegador. Con cuenta, lo guardado vive en /api/al-peso; en vista previa sin cuenta,
// en este navegador. Las cuentas y el HTML salen de src/lib/alpeso.
import { EVENTO_ANOTADO } from "../lib/recorrido-plus.ts";
import { leerAlertas } from "../lib/alpeso/alertas.ts";
import { archivoCalendario } from "../lib/alpeso/calendario.ts";
import { categoriaObligacion, esTabla, leerGastos, leerObligaciones, obligacionDe, valorDicho, type FilaDicha } from "../lib/alpeso/dictado.ts";
import { ejemplo } from "../lib/alpeso/ejemplo.ts";
import { columnasValidas, leerTabla, movimientosDeTabla, obligacionesDeTabla, type Campo, type Como, type Tabla } from "../lib/alpeso/tabla.ts";
import {
  aCsv, categorizar, estadoVacio, hoyColombia, ligasDe, moverMes, nombreMes, operar, pagosFijos, pesos, sigueDe, validar, MAX_GASTOS, type Accion, type Estado, type Gasto, type Liga, type Movimiento, type Sentido,
} from "../lib/alpeso/movimientos.ts";
import {
  FILAS_A_LA_VISTA, filtrar, formObligacion, leerMonto, vistaApartado, vistaCambian, vistaCambios, vistaCategorias, vistaChips, vistaConfirmar, vistaFijos, vistaImportar,
  vistaLiberar, vistaLibre, vistaMeses, vistaMovimientos, vistaObligaciones, vistaPagar, vistaReparto, vistaResultado, vistaRevision, vistaRevObligaciones, vistaSemana,
  vistaSigue, vistaSugeridas, vistaTabla, SUGERIDAS, type Permiso, type Sugerida,
} from "../lib/alpeso/vista.ts";

const CLAVE = "lucirme-al-peso";
const DESPUES = "lucirme-al-peso-despues";
type Modo = "cuenta" | "local" | "muestra";
type Paso = "obl" | "gas" | "todo";
// Medición (30 dic 2026). Solo qué se hizo y cuántos: nunca valores, nombres ni lo que se escribe, pega o dicta.
const medir = (evento: string, props: Record<string, unknown> = {}, opciones?: Record<string, unknown>) => {
  try { (window as any).posthog?.capture(evento, props, opciones); } catch {}
};
/** Al tocar algo que saca de la página, el evento se manda de una. */
const AL_SALIR = { send_instantly: true, transport: "sendBeacon" };
/** El audio más largo que se graba de una vez. */
const MAX_SEGUNDOS = 60;

export const iniciar = (raiz: HTMLElement) => {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => raiz.querySelector<T>(s)!;
  const modo = (raiz.dataset.modo ?? "local") as Modo;
  const hoy = hoyColombia();
  let mio: Estado = estadoVacio();
  let demo: Estado | null = modo === "muestra" ? ejemplo(hoy) : null;
  let mes = hoy.slice(0, 7);
  let cuantas = FILAS_A_LA_VISTA;
  let ocupado = false;
  const pintado = new Map<string, string>();
  let plan = raiz.dataset.plan !== "no";
  let tabla: { texto: string; leida: Tabla; donde: "obl" | "gas" } | null = null;
  let paso: Paso | null = null;
  let nueva: Sugerida | null = null;
  let editandoIngreso = false;
  let revision: Gasto[] = [];
  let revObl: FilaDicha[] = [];
  let grabando: { parar: () => void } | null = null;
  let escuchando = false;
  const entrar = raiz.dataset.entrar ?? "/v2/entrar";
  let despues = false;
  try { despues = localStorage.getItem(DESPUES) === "1"; } catch { /* sin almacenamiento */ }
  /** Lo anotado sin cuenta que espera que la persona diga si pasa a la suya. */
  let pendiente: Estado | null = null;
  let borrado: { mov: Movimiento; ligas: Liga[] } | null = null;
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

  /** Solo cambia lo que de verdad cambió, para no borrar lo que se esté escribiendo. Lo abierto sigue abierto. */
  const poner = (sel: string, html: string) => {
    const el = raiz.querySelector<HTMLElement>(sel);
    if (!el) return;
    el.hidden = !html;
    if (pintado.get(sel) === html) return;
    const abiertos = [...el.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.abre);
    el.innerHTML = html;
    pintado.set(sel, html);
    el.querySelectorAll<HTMLDetailsElement>("details[data-abre]").forEach((d) => { d.open = abiertos.includes(d.dataset.abre); });
  };
  const mostrar = (sel: string, si: boolean) => raiz.querySelectorAll<HTMLElement>(sel).forEach((el) => { el.hidden = !si; });

  const sinDatos = (e: Estado) => !e.movimientos.length && !e.obligaciones.length && !e.ingreso;
  /** La pestaña que se ve: la escogida o, al llegar, obligaciones si no hay nada y todo si ya hay. */
  const pestana = (): Paso => paso ?? (sinDatos(estado()) ? "obl" : "todo");

  const pintar = () => {
    const e = estado();
    const editable = !demo && modo !== "muestra";
    const mesHoy = hoy.slice(0, 7);
    const enCurso = mes === mesHoy;
    const sinNada = sinDatos(e);
    const ver = pestana();
    raiz.querySelectorAll<HTMLElement>("[data-tab]").forEach((el) => { el.hidden = el.dataset.tab !== ver; });
    raiz.querySelectorAll<HTMLButtonElement>("[data-paso]").forEach((b) => {
      if (b.dataset.paso === ver) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    mostrar("[data-mes-nav]", ver !== "obl");
    const nombre = nombreMes(mes);
    $("[data-mes]").textContent = nombre[0].toUpperCase() + nombre.slice(1);
    $<HTMLButtonElement>("[data-mes-siguiente]").disabled = mes >= mesHoy;
    mostrar("[data-avance-obl]", !e.obligaciones.length);
    mostrar("[data-avance-gas]", !e.movimientos.length);

    // Paso 1: obligaciones.
    poner("[data-nueva]", !editable ? "" : nueva ? formObligacion(hoy, undefined, nueva) : vistaSugeridas(e));
    poner("[data-rev-obl]", revObl.length ? vistaRevObligaciones(revObl) : "");
    poner("[data-lista-obl]", vistaObligaciones(e, hoy, editable));
    // Con un formulario o una revisión a medias no se muestra lo de abajo, para que haya un solo botón principal.
    poner("[data-resultado]", nueva || revObl.length ? "" : vistaResultado(e, hoy, {
      editando: editandoIngreso, editable, guardar: modo === "local" && !demo && !despues ? entrar : undefined,
    }));

    // Paso 2: gastos.
    poner("[data-revision]", revision.length ? vistaRevision(revision, e.obligaciones, hoy) : "");
    raiz.querySelectorAll("[data-hablar], [data-leer-gastos]").forEach((b) => b.toggleAttribute("data-suave", revision.length > 0));
    const filtro = $<HTMLSelectElement>("[data-filtro]");
    const usadas = [...new Set(e.movimientos.filter((m) => m.fecha.startsWith(mes)).map((m) => m.categoria))].sort();
    const elegida = usadas.includes(filtro.value) ? filtro.value : "";
    filtro.replaceChildren(new Option("Todas las categorías", ""), ...usadas.map((c) => new Option(c, c)));
    filtro.value = elegida;
    mostrar("[data-movimientos]", e.movimientos.length > 0);
    const busca = $<HTMLInputElement>("[data-buscar]").value;
    $("[data-lista]").innerHTML = vistaMovimientos(filtrar(e, mes, busca, elegida), cuantas,
      busca || elegida ? undefined : `Todavía no hay movimientos en ${nombreMes(mes).split(" ")[0]}.`);

    // Paso 3: todo el mes.
    mostrar("[data-vacio]", sinNada);
    poner("[data-resumen]", sinNada ? "" : vistaLibre(e, mes, hoy, editandoIngreso, editable));
    const hayPrincipal = !sinNada && (editandoIngreso || vistaLibre(e, mes, hoy, false, editable).includes("data-form=\"ingreso\""));
    // Lo anotado sin cuenta se pregunta arriba, se esté en la pestaña que se esté.
    poner("[data-importar-caja]", !demo && pendiente ? vistaImportar(Math.max(1, pendiente.movimientos.length + pendiente.obligaciones.length)) : "");
    const pendienteDe = demo || sinNada || !enCurso ? undefined : sigueDe(e, hoy);
    const sigue = pendienteDe ? vistaSigue(pendienteDe, !hayPrincipal) : "";
    poner("[data-sigue]", sigue);
    poner("[data-confirmar-caja]", sinNada || !editable || !enCurso ? "" : vistaConfirmar(e, mes, !hayPrincipal && !sigue));
    poner("[data-reparto]", sinNada ? "" : vistaReparto(e, mes, hoy));
    poner("[data-pagar]", sinNada ? "" : vistaPagar(e, mes, hoy, editable));
    poner("[data-cambian]", sinNada ? "" : vistaCambian(e, mes));
    poner("[data-liberar]", sinNada ? "" : vistaLiberar(e, mes));
    poner("[data-apartado]", sinNada ? "" : vistaApartado(e, mes));
    mostrar("[data-categorias], [data-cambios], [data-meses]", !sinNada && e.movimientos.length > 0);
    mostrar("[data-semana], [data-fijos]", !sinNada && enCurso && e.movimientos.length > 0);
    const tope = $("[data-categorias]").querySelector("details")?.open;
    $("[data-categorias]").innerHTML = vistaCategorias(e, mes);
    if (tope) $("[data-categorias]").querySelector("details")!.open = true;
    $("[data-semana]").innerHTML = vistaSemana(e, hoy);
    $("[data-cambios]").innerHTML = vistaCambios(e, mes, hoy);
    $("[data-fijos]").innerHTML = vistaFijos(e, hoy, editable);
    $("[data-meses]").innerHTML = vistaMeses(e, mes);

    $("[data-demo]").hidden = !demo;
    $("[data-volver]").hidden = modo === "muestra";
    const vacio = !mio.movimientos.length && !mio.obligaciones.length && !mio.ingreso;
    mostrar("[data-ver-ejemplo]", !demo && vacio);
    mostrar("[data-pie]", !demo && !vacio);
    mostrar("[data-solo-mio]", !demo);
  };

  const irPaso = (p: Paso) => {
    paso = p;
    nueva = null;
    editandoIngreso = false;
    if (p === "obl") mes = hoy.slice(0, 7);
    avisar("");
    pintar();
    window.scrollTo?.({ top: 0 });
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
    // Al guardar lo primero no se cambia de pestaña.
    paso = pestana();
    const primero = sinDatos(mio);
    const guardado = (agregados?: number) => {
      medir("alpeso_guardado", { accion: cuerpo.accion, modo, agregados, primero });
      // Para la entrada paso a paso de Premium Plus.
      document.dispatchEvent(new CustomEvent(EVENTO_ANOTADO));
    };
    if (demo) { demo = operar(demo, accion).estado; pintar(); return { agregados: 0, repetidos: 0 }; }
    if (ocupado) return undefined;
    ocupado = true;
    try {
      if (modo === "cuenta") {
        const d = await conCuenta(cuerpo);
        mio = d.estado;
        guardado(d.agregados);
        pintar();
        return d as { agregados: number; repetidos: number; noLeidos?: number };
      }
      const h = operar(mio, accion);
      mio = h.estado;
      guardado(h.agregados);
      guardarLocal();
      pintar();
      return h;
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "No pudimos guardar. Intenta de nuevo.";
      medir("alpeso_error", { donde: `guardar:${cuerpo.accion}`, mensaje: mensaje.slice(0, 160) });
      avisar(mensaje, true);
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

  const traer = async (campo: HTMLTextAreaElement, salida: HTMLElement) => {
    if (demo) { avisar("Estás en el ejemplo. Vuelve a lo tuyo para traer tus alertas.", true); return; }
    const texto = campo.value.trim();
    const leido = leerAlertas(texto);
    if (!leido.movimientos.length) {
      medir("alpeso_revisado", { que: "gastos", como: "alertas", encontrados: 0 });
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

  /** Lo que se dictó, escribió o pegó de los gastos: alertas, una tabla o frases. */
  const revisarGastos = () => {
    if (demo) return avisar("Estás en el ejemplo. Vuelve a lo tuyo para anotar.", true);
    const campo = $<HTMLTextAreaElement>("[data-texto-gastos]");
    const texto = campo.value.trim();
    const salida = $("[data-leido-gastos]");
    salida.textContent = "";
    tabla = null;
    revision = [];
    if (!texto) { avisar("Escribe o pega qué gastaste.", true); pintarTabla(); return pintar(); }
    const alertas = leerAlertas(texto).movimientos.length;
    if (alertas) {
      pintarTabla();
      pintar();
      medir("alpeso_revisado", { que: "gastos", como: "alertas", encontrados: alertas, permiso: permiso() });
      if (plan) return void traer(campo, salida);
      salida.innerHTML = `Las alertas del banco son parte del mes de Al Peso. <a href="#banco" data-abrir-banco class="font-bold text-v2-accion underline underline-offset-4">Actívalo aquí</a>.`;
      return;
    }
    if (esTabla(texto, hoy)) {
      const leida = leerTabla(texto, hoy)!;
      tabla = { texto, leida: { ...leida, como: "movimientos" }, donde: "gas" };
      medir("alpeso_revisado", { que: "gastos", como: "tabla", permiso: permiso() });
      pintar();
      pintarTabla();
      return irA('[data-tabla-vista="gas"]');
    }
    pintarTabla();
    const obligaciones = estado().obligaciones;
    const todos = leerGastos(texto, hoy);
    revision = todos.slice(0, MAX_GASTOS).map((g) => {
      const o = g.sentido === "sale" ? obligacionDe(g.detalle, obligaciones, g.fecha.slice(0, 7)) : undefined;
      return { ...g, categoria: categorizar({ sentido: g.sentido, detalle: g.detalle }, estado().reglas), obligacion: o?.id };
    });
    pintar();
    medir("alpeso_revisado", { que: "gastos", como: "frases", encontrados: todos.length });
    if (!revision.length) return avisar("No encontré valores. Di qué fue y cuánto.", true);
    if (todos.length > MAX_GASTOS) avisar(`Van los primeros ${MAX_GASTOS}. Para listas largas pega la tabla.`);
    irA("[data-revision]");
  };

  const guardarGastos = async () => {
    if (!revision.length) return;
    const items = revision;
    const h = await hacer({ accion: "gastos", items }, { accion: "gastos", items });
    if (!h) return;
    revision = [];
    $<HTMLTextAreaElement>("[data-texto-gastos]").value = "";
    mes = items.map((g) => g.fecha.slice(0, 7)).sort().at(-1)!;
    pintar();
    avisar(h.agregados === 1 ? "Guardado." : `Guardados ${h.agregados}.`);
  };

  const revisarObligaciones = () => {
    if (demo) return avisar("Estás en el ejemplo. Vuelve a lo tuyo para anotar.", true);
    const texto = $<HTMLTextAreaElement>("[data-texto-obl]").value.trim();
    tabla = null;
    revObl = [];
    if (texto && esTabla(texto, hoy)) {
      tabla = { texto, leida: { ...leerTabla(texto, hoy)!, como: "obligaciones" }, donde: "obl" };
    } else revObl = leerObligaciones(texto).slice(0, 30);
    if (texto) medir("alpeso_revisado", tabla ? { que: "obligaciones", como: "tabla", permiso: permiso() } : { que: "obligaciones", como: "frases", encontrados: revObl.length });
    pintar();
    pintarTabla();
    if (!tabla && !revObl.length) return avisar("No encontré valores. Escribe qué pagas y cuánto.", true);
    irA(tabla ? '[data-tabla-vista="obl"]' : "[data-rev-obl]");
  };

  const guardarRevObligaciones = async () => {
    const filas = revObl.map((f) => ({ ...f, cambia: /energia|agua|\bgas\b|tarjeta/i.test(f.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "")) }));
    const h = await obligar({ accion: "obligaciones", filas, mes: hoy.slice(0, 7) }, "Obligaciones guardadas.");
    if (!h) return;
    revObl = [];
    $<HTMLTextAreaElement>("[data-texto-obl]").value = "";
    pintar();
  };

  const confirmarValores = async () => {
    const campos = [...raiz.querySelectorAll<HTMLInputElement>("[data-valor]")];
    const e = estado();
    const valores = campos.map((c) => {
      const o = e.obligaciones.find((x) => x.id === c.dataset.valor);
      return o ? { id: o.id, monto: c.value.trim() ? valorDicho(c.value) || leerMonto(c.value) : o.monto } : undefined;
    });
    if (valores.some((v) => v && !v.monto)) return avisar("Revisa los valores, en pesos.", true);
    let n = 0;
    for (const v of valores) {
      if (!v) continue;
      const accion: Accion = { accion: "valor", id: v.id, mes, monto: v.monto };
      if (await hacer(accion, { ...accion })) n++;
    }
    if (n) avisar(n === 1 ? "Valor confirmado." : "Valores confirmados.");
  };

  /** Cambios de obligaciones: la misma acción sirve aquí y en el servidor. */
  const obligar = async (accion: Accion, aviso: string) => {
    const h = await hacer(accion, { ...accion });
    if (h) avisar(aviso);
    return h;
  };

  const guardarObligacion = async (form: HTMLFormElement) => {
    const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
    const valor = (n: string) => campo(n).value.trim();
    const nombre = valor("nombre");
    const monto = leerMonto(valor("monto")) || valorDicho(valor("monto"));
    const dia = Number(valor("dia"));
    const cada = Number(valor("cada")) || 1;
    const cuotas = campo("conCuotas").checked ? Number(valor("cuotas")) : 0;
    if (!nombre) return avisar("Escribe qué pagas.", true);
    if (!monto) return avisar("Escribe cuánto es, en pesos.", true);
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return avisar("El día va del 1 al 31.", true);
    if (campo("conCuotas").checked && (!Number.isInteger(cuotas) || cuotas < 1)) return avisar("Escribe cuántas cuotas faltan.", true);
    const id = form.dataset.id;
    // Se cierra el formulario para que al volver a pintar quede a la vista la lista.
    const abierto = form.closest("details");
    if (abierto) abierto.open = false;
    const antes = nueva;
    if (!id) nueva = null;
    const h = await obligar({
      accion: "obligacion", id, nombre, monto, dia, categoria: valor("categoria"), mes: hoy.slice(0, 7),
      cada, cambia: campo("cambia").checked, cuotas, toca: cada > 1 ? valor("toca") : undefined,
    }, id ? "Cambios guardados." : "Obligación guardada.");
    if (!h) { nueva = antes; if (abierto) abierto.open = true; }
  };

  const permiso = (): Permiso => (plan ? "plan" : modo !== "cuenta" ? "entrar" : mio.tablaUsada ? "pagar" : "gratis");

  const pintarTabla = () => {
    for (const donde of ["obl", "gas"] as const) {
      const caja = raiz.querySelector<HTMLElement>(`[data-tabla-vista="${donde}"]`);
      if (caja) caja.innerHTML = tabla?.donde === donde ? vistaTabla(tabla.leida, hoy, permiso(), entrar) : "";
    }
  };

  const guardarTabla = async () => {
    if (demo) return avisar("Estás en el ejemplo. Vuelve a lo tuyo para guardar.", true);
    if (!tabla) return;
    const { texto, leida, donde } = tabla;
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
    $<HTMLTextAreaElement>(donde === "obl" ? "[data-texto-obl]" : "[data-texto-gastos]").value = "";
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
    const texto = (form.elements.namedItem("monto") as HTMLInputElement).value;
    const monto = leerMonto(texto) || valorDicho(texto);
    if (!monto) return avisar("Escribe cuánto te entra, en pesos.", true);
    editandoIngreso = false;
    const accion: Accion = { accion: "ingreso", monto };
    const h = await hacer(accion, { ...accion });
    if (h) avisar(`Listo, te entran ${pesos(monto)} al mes.`);
    else { editandoIngreso = true; pintar(); }
  };

  /** Graba hasta un minuto, lo pasa a texto en el servidor y lo deja en el cuadro para revisarlo. */
  const hablar = async () => {
    if (grabando) return grabando.parar();
    if (escuchando) return;
    const boton = $<HTMLButtonElement>("[data-hablar]");
    let flujo: MediaStream;
    // Un segundo toque mientras el navegador pide permiso no abre otra grabación.
    escuchando = true;
    try { flujo = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { medir("alpeso_voz", { resultado: "sin_microfono" }); return avisar("No se pudo usar el micrófono. Usa el de tu teclado.", true); }
    finally { escuchando = false; }
    const tipo = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => window.MediaRecorder.isTypeSupported?.(t)) ?? "";
    const grabadora = new MediaRecorder(flujo, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32_000 });
    const trozos: Blob[] = [];
    grabadora.addEventListener("dataavailable", (ev) => { if (ev.data.size) trozos.push(ev.data); });
    const reloj = setTimeout(() => grabando?.parar(), MAX_SEGUNDOS * 1000);
    grabando = { parar: () => { clearTimeout(reloj); grabando = null; if (grabadora.state !== "inactive") grabadora.stop(); } };
    grabadora.addEventListener("stop", async () => {
      flujo.getTracks().forEach((t) => t.stop());
      escuchando = true;
      boton.textContent = "Pasando a texto";
      boton.disabled = true;
      try {
        const real = grabadora.mimeType || tipo || "audio/webm";
        const datos = new FormData();
        datos.append("audio", new Blob(trozos, { type: real }), `nota.${real.includes("mp4") ? "m4a" : real.includes("ogg") ? "ogg" : "webm"}`);
        const r = await fetch("/api/al-peso/voz", { method: "POST", body: datos });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.texto) throw new Error(d.error ?? "No pudimos escuchar el audio. Intenta de nuevo.");
        const campo = $<HTMLTextAreaElement>("[data-texto-gastos]");
        campo.value = campo.value.trim() ? `${campo.value.trim()}, ${d.texto}` : d.texto;
        medir("alpeso_voz", { resultado: "texto" });
        revisarGastos();
      } catch (e) {
        medir("alpeso_voz", { resultado: "error" });
        avisar(e instanceof Error ? e.message : "No pudimos escuchar el audio.", true);
      } finally {
        escuchando = false;
        boton.textContent = "Hablar";
        boton.disabled = false;
      }
    });
    grabadora.start();
    medir("alpeso_voz", { resultado: "grabando" });
    boton.textContent = "Listo, ya terminé";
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
    } else if (form.dataset.form === "alertas") void traer(form.elements.namedItem("texto") as HTMLTextAreaElement, $("[data-leido]"));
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
    else if (t.name === "cada") {
      const caja = t.form?.querySelector<HTMLElement>("[data-campo-toca]");
      if (caja) caja.hidden = t.value === "1";
    } else if (t.name === "conCuotas") {
      const caja = t.form?.querySelector<HTMLElement>("[data-campo-cuotas]");
      if (caja) caja.hidden = !(t as unknown as HTMLInputElement).checked;
    } else if (t.name === "cambia") {
      const rotulo = t.form?.querySelector("[data-rotulo-monto]");
      if (rotulo) rotulo.textContent = (t as unknown as HTMLInputElement).checked ? "Cuánto, más o menos" : "Cuánto";
    } else if (t.dataset.rv !== undefined) {
      // Sin volver a pintar, para que no se pierda el toque que sigue.
      const g = revision[Number(t.dataset.rv)];
      const monto = leerMonto(t.value) || valorDicho(t.value);
      if (g && monto) g.monto = monto;
      if (g) t.value = pesos(g.monto);
    } else if (t.dataset.rc !== undefined) {
      const g = revision[Number(t.dataset.rc)];
      if (g) g.categoria = t.value;
    }
    else if (t.dataset.categoria) void hacer({ accion: "categoria", id: t.dataset.categoria, categoria: t.value }, { accion: "categoria", id: t.dataset.categoria, categoria: t.value });
    else if (t.hasAttribute("data-filtro")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("input", (ev) => {
    if ((ev.target as HTMLElement).hasAttribute("data-buscar")) { cuantas = FILAS_A_LA_VISTA; pintar(); }
  });

  raiz.addEventListener("click", (ev) => {
    const destino = ev.target as HTMLElement;
    if (destino.closest("[data-abrir-banco]")) {
      const banco = raiz.querySelector<HTMLDetailsElement>("#banco details");
      if (banco) banco.open = true;
      return;
    }
    const enlace = destino.closest("a")?.getAttribute("href");
    if (enlace) {
      if (enlace === "/api/al-peso/pagar") medir("alpeso_pagar_tocado", { modo }, AL_SALIR);
      else if (enlace.startsWith(entrar)) medir("alpeso_entrar_tocado", { modo, con_datos: !sinDatos(mio) }, AL_SALIR);
      return;
    }
    const b = destino.closest("button");
    if (!b) return;
    const pestanaTocada = b.dataset.paso || b.dataset.ir;
    if (pestanaTocada) medir("alpeso_pestana", { pestana: pestanaTocada, ejemplo: Boolean(demo) });
    if (b.dataset.paso) irPaso(b.dataset.paso as Paso);
    else if (b.dataset.ir) irPaso(b.dataset.ir as Paso);
    else if (b.dataset.sugerida) {
      nueva = SUGERIDAS.find((x) => x.nombre === b.dataset.sugerida) ?? { nombre: "Otra" };
      pintar();
      const form = raiz.querySelector<HTMLFormElement>("[data-nueva] form");
      (form?.elements.namedItem(nueva.nombre === "Otra" ? "nombre" : "monto") as HTMLInputElement | null)?.focus();
    } else if (b.hasAttribute("data-cancelar")) { nueva = null; pintar(); }
    else if (b.hasAttribute("data-otro-ingreso")) {
      editandoIngreso = true;
      pintar();
      raiz.querySelector<HTMLInputElement>('[data-tab]:not([hidden]) [data-form="ingreso"] input')?.focus();
    } else if (b.hasAttribute("data-leer-gastos")) revisarGastos();
    else if (b.hasAttribute("data-leer-obl")) revisarObligaciones();
    else if (b.dataset.sacar !== undefined) { revision.splice(Number(b.dataset.sacar), 1); pintar(); }
    else if (b.dataset.soltar !== undefined) {
      const g = revision[Number(b.dataset.soltar)];
      if (g) g.obligacion = undefined;
      pintar();
    } else if (b.hasAttribute("data-guardar-gastos")) void guardarGastos();
    else if (b.dataset.sacarObl !== undefined) { revObl.splice(Number(b.dataset.sacarObl), 1); pintar(); }
    else if (b.hasAttribute("data-guardar-obl")) void guardarRevObligaciones();
    else if (b.hasAttribute("data-confirmar")) void confirmarValores();
    else if (b.hasAttribute("data-hablar")) void hablar();
    else if (b.dataset.borrar) void borrar(b.dataset.borrar);
    else if (b.hasAttribute("data-deshacer")) void deshacer();
    else if (b.hasAttribute("data-importar")) void pasarALaCuenta();
    else if (b.hasAttribute("data-descartar")) { olvidarLocal(); pintar(); }
    else if (b.hasAttribute("data-despues")) {
      despues = true;
      try { localStorage.setItem(DESPUES, "1"); } catch { /* sin almacenamiento */ }
      pintar();
    } else if (b.hasAttribute("data-ver-otros")) {
      paso = "gas";
      // El filtro se arma al pintar y luego se escoge.
      pintar();
      $<HTMLSelectElement>("[data-filtro]").value = "Otros";
      pintar();
      irA("[data-lista]");
    }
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
    else if (b.hasAttribute("data-ver-ejemplo")) { medir("alpeso_ejemplo_visto", { modo }); demo = ejemplo(hoy); mes = hoy.slice(0, 7); revision = []; revObl = []; tabla = null; pintarTabla(); irPaso("todo"); }
    else if (b.hasAttribute("data-volver")) { demo = null; mes = hoy.slice(0, 7); paso = null; irPaso(mio.movimientos.length || mio.obligaciones.length ? "todo" : "obl"); }
    else if (b.hasAttribute("data-descargar")) medir("alpeso_descargado", { que: "csv" }), descargar("\ufeff" + aCsv(mio.movimientos), "text/csv;charset=utf-8", `al-peso-${hoy}.csv`);
    else if (b.hasAttribute("data-calendario")) medir("alpeso_descargado", { que: "calendario" }), descargar(archivoCalendario(estado().obligaciones, hoy), "text/calendar;charset=utf-8", "al-peso-pagos.ics");
    else if (b.hasAttribute("data-tabla-guardar")) void guardarTabla();
    else if (b.hasAttribute("data-copiar-texto")) {
      const texto = raiz.querySelector(`[data-texto="${b.dataset.copiarTexto}"]`)?.textContent ?? "";
      navigator.clipboard?.writeText(texto.trim()).then(() => { b.textContent = "Copiado"; }, () => avisar("No se pudo copiar. Selecciona el texto y cópialo.", true));
    } else if (b.hasAttribute("data-borrar-todo")) {
      // Dos toques: el primero pide confirmar.
      if (b.dataset.seguro) {
        delete b.dataset.seguro;
        b.textContent = "Borrar todo";
        revision = [];
        revObl = [];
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
    // El micrófono solo donde el navegador deja grabar y hay dónde pasarlo a texto.
    const puedeHablar = raiz.dataset.voz === "si" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window.MediaRecorder === "function";
    mostrar("[data-hablar]", puedeHablar);
    mostrar("[data-sin-voz]", !puedeHablar);
    const ancla = location.hash;
    if (ancla === "#banco" || ancla === "#tabla" || ancla === "#gemini") paso = "gas";
    const fecha = raiz.querySelector<HTMLInputElement>('[name="fecha"]');
    if (fecha) fecha.value = hoy;
    let enNavegador: Estado | null = null;
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
      if (Array.isArray(guardado?.movimientos)) enNavegador = { ...estadoVacio(), ...guardado };
    } catch { /* lo guardado no sirve: se empieza de cero */ }
    if (modo === "local" && enNavegador) mio = enNavegador;
    pintar();
    const abierto = () => medir("alpeso_abierto", { modo, con_datos: !sinDatos(mio), con_plan: plan });
    if (modo !== "cuenta") abierto();
    if (modo === "cuenta") {
      try {
        const d = await conCuenta();
        mio = d.estado;
        plan = Boolean(d.plan);
        if (enNavegador && (enNavegador.movimientos.length || enNavegador.obligaciones.length || enNavegador.ingreso)) pendiente = enNavegador;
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
        abierto();
      } catch {
        medir("alpeso_error", { donde: "cargar" });
        avisar("No pudimos cargar lo guardado. Recarga la página.", true);
      }
    }
  };
  return arrancar();
};
