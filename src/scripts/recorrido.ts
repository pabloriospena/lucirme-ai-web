// La tarjeta del recorrido guiado. No oscurece ni bloquea la página, y en celular abre el menú solo cuando el paso está ahí.
// La misma tarjeta lleva los pasos 2 y 3 de la entrada de Premium Plus (lib/recorrido-plus.ts).
import { CLAVE_GUARDADO, CLAVE_VISITA, ESPERA_MS, PREGUNTA, conVista, leerGuardado, pasosDe, seOfrece, type Guardado, type Opcion, type Zona } from "../lib/recorrido.ts";
import { CLAVE_PLUS, HERRAMIENTAS, TOTAL_PASOS, guiaEn, leerGuia, type GuiaPlus, type Herramienta } from "../lib/recorrido-plus.ts";

const raiz = document.getElementById("recorrido");
if (raiz) iniciar(raiz);

function iniciar(raiz: HTMLElement) {
  const tarjeta = raiz.querySelector<HTMLElement>(".rec")!;
  const texto = raiz.querySelector<HTMLElement>(".rec-texto")!;
  const saltar = raiz.querySelector<HTMLButtonElement>(".rec-saltar")!;
  const cuenta = raiz.querySelector<HTMLElement>(".rec-cuenta")!;
  const seguir = raiz.querySelector<HTMLButtonElement>(".rec-seguir")!;
  const zonaSola = raiz.dataset.zona as Zona | "" | undefined;
  const zonaPedida = raiz.dataset.manual as Zona;
  const conCuenta = raiz.dataset.conCuenta === "1";

  let zona: Zona = zonaPedida;
  let pasos: Opcion[] = [];
  /** -1 es la pregunta, antes del primer paso. */
  let i = -1;
  let marcado: HTMLElement | null = null;
  /** true mientras el menú del celular lo abrió el recorrido, y mientras el recorrido toca el botón. */
  let menuMio = false;
  let tocando = false;
  /** La entrada de Premium Plus, mientras esté en la tarjeta. */
  let plus: GuiaPlus | null = null;

  const abierta = () => !tarjeta.hidden;
  const medir = (evento: string, extra: Record<string, unknown> = {}) => (window as any).posthog?.capture(evento, { zona, ...extra });

  // Si el navegador no deja guardar, el recorrido no sale solo.
  const leer = (): Guardado | null => {
    try { return leerGuardado(localStorage.getItem(CLAVE_GUARDADO)); } catch { return null; }
  };
  const guardar = (g: Guardado) => {
    try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(g)); return true; } catch { return false; }
  };
  const marcarVista = () => { const g = leer(); if (g) guardar(conVista(g, zona)); };

  const botonMenu = () => document.querySelector<HTMLElement>("[data-menu-movil-boton]");
  const menuAbierto = () => botonMenu()?.getAttribute("aria-expanded") === "true";
  const ponerMenu = (abrir: boolean) => {
    const b = botonMenu();
    if (!b || menuAbierto() === abrir) return;
    tocando = true;
    b.click();
    tocando = false;
  };

  const seVe = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  /** El elemento del paso para esta persona: el que se ve en la página o, si no, el del menú del celular. */
  function buscar(clave: string): HTMLElement | undefined {
    const todos = Array.from(document.querySelectorAll<HTMLElement>(clave.startsWith("#") ? clave : `[data-recorrido="${clave}"]`));
    const enMenu = (el: Element) => Boolean(el.closest("#menu-movil"));
    const boton = botonMenu();
    return todos.find((el) => !enMenu(el) && seVe(el)) ?? (boton && seVe(boton) ? todos.find(enMenu) : undefined);
  }
  const armar = (z: Zona) => pasosDe(z, conCuenta).map((p) => p.find((o) => buscar(o.clave))).filter((o): o is Opcion => Boolean(o));

  // La tarjeta queda encima de lo que ya flota abajo: la barra de Continuar, la del equipo y, en celular, Lucki.
  function colocar() {
    if (!abierta()) return;
    const flotantes = ["[data-barra-continuar]", "nav[data-barra-equipo]", ...(window.innerWidth < 640 ? [".chat-c__abrir"] : [])];
    let tope = window.innerHeight;
    for (const el of document.querySelectorAll(flotantes.join(","))) {
      const r = el.getBoundingClientRect();
      if (seVe(el) && r.height && r.bottom > window.innerHeight - 160 && r.top < tope) tope = r.top;
    }
    const abajo = Math.max(12, window.innerHeight - tope + 8);
    tarjeta.style.bottom = `${abajo}px`;
    document.body.style.paddingBottom = `${tarjeta.offsetHeight + abajo}px`;
  }

  /** Mueve la página solo si la tarjeta o el borde tapan lo marcado. */
  function mostrar(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    const c = tarjeta.getBoundingClientRect();
    const tapado = r.top < c.bottom && r.bottom > c.top && r.left < c.right && r.right > c.left;
    if (!tapado && r.top >= 0 && r.bottom <= window.innerHeight) return;
    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const margen = document.querySelector("nav[data-barra-equipo]") ? 80 : 16;
    window.scrollBy?.({ top: r.top - margen, behavior: sinMovimiento ? "instant" : "smooth" });
  }

  const desmarcar = () => { marcado?.classList.remove("rec-marca"); marcado = null; };

  function pintar(enfocar: boolean) {
    desmarcar();
    const actual = pasos[i];
    const ultimo = i === pasos.length - 1;
    tarjeta.hidden = false;
    texto.textContent = actual ? actual.texto : PREGUNTA[zona];
    seguir.textContent = !actual ? "Mostrarme" : ultimo ? "Listo" : "Siguiente";
    saltar.hidden = Boolean(actual) && ultimo;
    cuenta.textContent = actual ? `${i + 1} de ${pasos.length}` : "";
    const el = actual ? buscar(actual.clave) : undefined;
    const enMenu = Boolean(el?.closest("#menu-movil"));
    if (enMenu) { if (!menuAbierto()) menuMio = true; ponerMenu(true); }
    else if (menuMio) { ponerMenu(false); menuMio = false; }
    colocar();
    if (el) {
      marcado = el;
      el.classList.add("rec-marca");
      mostrar(el);
      // El botón de Lucki se corre con la página: se vuelve a medir cuando termina de moverse.
      window.setTimeout(colocar, 450);
    }
    if (enfocar) seguir.focus({ preventScroll: true });
  }

  // ---------- entrada de Premium Plus ----------
  const medirPlus = (evento: string) => (window as any).posthog?.capture(evento, { herramienta: plus?.herramienta, paso: plus?.paso });
  const guardarPlus = (g: GuiaPlus | null) => {
    try { g ? localStorage.setItem(CLAVE_PLUS, JSON.stringify(g)) : localStorage.removeItem(CLAVE_PLUS); } catch {}
  };
  const pasoPlus = () => (HERRAMIENTAS[plus!.herramienta] as Herramienta).pasos![plus!.paso];
  const marcaPlus = () => pasoPlus().marca.map((s) => document.querySelector<HTMLElement>(s)).find((el) => el && seVe(el)) ?? undefined;

  function pintarPlus(llevar: boolean) {
    if (!plus) return;
    desmarcar();
    tarjeta.hidden = false;
    texto.textContent = pasoPlus().texto;
    cuenta.textContent = `Paso ${plus.paso} de ${TOTAL_PASOS}`;
    seguir.textContent = plus.paso === TOTAL_PASOS ? "Listo" : "Mostrarme";
    saltar.hidden = plus.paso === TOTAL_PASOS;
    colocar();
    const el = marcaPlus();
    if (el) {
      marcado = el;
      el.classList.add("rec-marca");
      if (llevar) mostrar(el);
    }
  }

  function avanzarPlus() {
    if (!plus || plus.paso !== 2) return;
    plus = { ...plus, paso: 3 };
    guardarPlus(plus);
    medirPlus("plus_recorrido_paso");
    // La herramienta vuelve a pintar la pantalla al guardar.
    window.setTimeout(() => pintarPlus(true), 150);
  }

  function empezarPlus() {
    let g: GuiaPlus | null = null;
    try { g = guiaEn(leerGuia(localStorage.getItem(CLAVE_PLUS)), location.pathname); } catch {}
    if (!g) return false;
    plus = g;
    medirPlus("plus_recorrido_paso");
    const hecho = (HERRAMIENTAS[g.herramienta] as Herramienta).pasos!.hecho;
    if ("evento" in hecho) document.addEventListener(hecho.evento, avanzarPlus);
    // El tablero se pinta después de cargar: se espera un momento antes de marcar.
    window.setTimeout(() => {
      if (!plus) return;
      if ("selector" in hecho && document.querySelector(hecho.selector)) return avanzarPlus();
      pintarPlus(false);
    }, 600);
    return true;
  }

  function cerrar(cerrarMenu = true) {
    if (menuMio && cerrarMenu) ponerMenu(false);
    menuMio = false;
    desmarcar();
    tarjeta.hidden = true;
    document.body.style.paddingBottom = "";
    i = -1;
  }

  function saltarTodo() {
    medir("recorrido_saltado", { paso: i + 1 });
    const g = leer();
    if (g) guardar({ ...conVista(g, zona), saltado: true });
    cerrar();
  }

  function empezar() {
    marcarVista();
    medir("recorrido_iniciado");
    i = 0;
    pintar(true);
  }

  seguir.addEventListener("click", () => {
    if (plus) {
      if (plus.paso === TOTAL_PASOS) { medirPlus("plus_recorrido_terminado"); guardarPlus(null); plus = null; return cerrar(); }
      return pintarPlus(true);
    }
    if (i < 0) return empezar();
    if (i >= pasos.length - 1) { medir("recorrido_terminado"); return cerrar(); }
    i++;
    pintar(true);
  });
  function saltarPlus() {
    medirPlus("plus_recorrido_saltado");
    guardarPlus({ ...plus!, saltado: true });
    plus = null;
    cerrar();
  }
  saltar.addEventListener("click", () => (plus ? saltarPlus() : saltarTodo()));

  // Ver recorrido, en el pie y al final del menú. Repite el de la zona, o el general.
  document.addEventListener("click", (e) => {
    const t = e.target as Element;
    if (tocando) return;
    if (t.closest("[data-ver-recorrido]")) {
      // Ver recorrido manda. La entrada de Plus sigue guardada y vuelve al recargar.
      plus = null;
      if (abierta()) cerrar();
      ponerMenu(false);
      zona = zonaPedida;
      pasos = armar(zona);
      if (!pasos.length) { zona = "general"; pasos = armar(zona); }
      if (pasos.length) empezar();
      return;
    }
    // Si la persona abre o cierra el menú o abre a Lucki, la tarjeta se quita y no vuelve en esta visita.
    if (abierta() && t.closest("[data-menu-movil-boton], .chat-c__abrir")) {
      if (t.closest("[data-menu-movil-boton]")) menuMio = false;
      cerrar(false);
    }
  }, true);

  const lucki = () => document.querySelector("#chat-c-panel:not([hidden])");
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && abierta() && !lucki() && !document.querySelector("dialog[open]")) plus ? saltarPlus() : saltarTodo();
  });

  let pendiente = 0;
  const recolocar = () => { if (!pendiente && abierta()) pendiente = window.setTimeout(() => { pendiente = 0; colocar(); }, 100); };
  window.addEventListener("scroll", recolocar, { passive: true });
  window.addEventListener("resize", recolocar);

  // ---------- ofrecerlo solo ----------
  const enPantalla = (selector: string, cumple: (el: Element) => boolean = () => true) =>
    Array.from(document.querySelectorAll(selector)).some((el) => {
      const r = el.getBoundingClientRect();
      return cumple(el) && seVe(el) && r.bottom > 0 && r.top < window.innerHeight;
    });
  /** Con algo abierto o la persona escribiendo, la tarjeta espera. */
  const ocupado = () =>
    document.hidden ||
    menuAbierto() ||
    Boolean(lucki()) ||
    Boolean(document.querySelector("dialog[open], [data-chat-reiniciar]:not([hidden])")) ||
    Boolean(document.activeElement?.matches("input, textarea, select, [contenteditable='true']")) ||
    enPantalla("[data-cita]:not([hidden]), [data-compartir-logro]") ||
    enPantalla("[data-aviso]", (el) => Boolean(el.textContent?.trim()));

  function ofrecer(intentos: number) {
    const z = zonaSola as Zona;
    const g = leer();
    if (!g || !seOfrece(g, z) || abierta()) return;
    try { if (sessionStorage.getItem(CLAVE_VISITA)) return; } catch { return; }
    if (ocupado()) { if (intentos > 0) window.setTimeout(() => ofrecer(intentos - 1), ESPERA_MS); return; }
    zona = z;
    pasos = armar(z);
    if (!pasos.length) return;
    // Una sola oferta por visita. Se anota antes de mostrarla: si no se puede, no sale.
    try { sessionStorage.setItem(CLAVE_VISITA, "1"); } catch { return; }
    if (!guardar(g)) return;
    i = -1;
    pintar(false);
    medir("recorrido_ofrecido");
  }
  if (!empezarPlus() && zonaSola) window.setTimeout(() => ofrecer(30), ESPERA_MS);
}
