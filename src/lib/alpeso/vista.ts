// El HTML de las partes del tablero que cambian. Funciones puras para poder probarlas sin navegador.
import {
  categoriasDe, diaCorto, moverMes, nombreMes, pagosFijos, pesos, resumenMes, semana, sinTildes, tipoDe,
  CATEGORIAS_GASTO, CATEGORIAS_INGRESO, type Estado, type Movimiento, type Sentido,
} from "./movimientos.ts";

export const esc = (t: unknown) =>
  String(t).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const TARJETA = "rounded-[20px] border-[0.8px] border-v2-borde bg-v2-fondo p-4 sm:p-5";
const H2 = "text-lg font-bold text-v2-texto";
const SUAVE = "text-sm leading-5 text-v2-cuerpo";
const ENLACE = "inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-v2-accion underline underline-offset-4";

/** Cambio contra el mes anterior, en palabras. */
const contra = (ahora: number, antes: number, mes: string) => {
  if (!antes) return "";
  const d = ahora - antes;
  if (!d) return `Igual que en ${nombreMes(mes).split(" ")[0]}`;
  return `${pesos(Math.abs(d))} ${d > 0 ? "más" : "menos"} que en ${nombreMes(mes).split(" ")[0]}`;
};

export const vistaResumen = (e: Estado, mes: string) => {
  const r = resumenMes(e.movimientos, mes);
  const previo = moverMes(mes, -1);
  const a = resumenMes(e.movimientos, previo);
  const caja = (titulo: string, valor: string, nota: string, color: string) =>
    `<div class="${TARJETA} flex flex-col gap-1"><p class="text-sm font-semibold text-v2-suave">${titulo}</p>` +
    `<p class="text-[26px] font-extrabold tabular-nums leading-tight ${color}">${valor}</p><p class="text-[13px] text-v2-suave">${nota}</p></div>`;
  return (
    caja("Entró", pesos(r.entro), contra(r.entro, a.entro, previo), "text-v2-exito") +
    caja("Salió", pesos(r.salio), contra(r.salio, a.salio, previo), "text-v2-texto") +
    caja("Te queda", pesos(r.queda), r.entro ? (r.queda >= 0 ? `Guardas ${Math.round((r.queda / r.entro) * 100)} de cada 100 pesos` : "Salió más de lo que entró") : "", r.queda < 0 ? "text-v2-error" : "text-v2-texto")
  );
};

export const vistaCategorias = (e: Estado, mes: string) => {
  const r = resumenMes(e.movimientos, mes);
  const gastado = new Map(r.porCategoria);
  const filas = [...gastado.keys(), ...Object.keys(e.topes).filter((c) => !gastado.has(c))];
  const mayor = Math.max(1, ...gastado.values());
  const lista = filas.map((c) => {
    const v = gastado.get(c) ?? 0;
    const tope = e.topes[c];
    const parte = tope ? Math.min(100, (v / tope) * 100) : (v / mayor) * 100;
    const alerta = tope && v > tope ? "pasado" : tope && v >= tope * 0.8 ? "cerca" : "";
    const color = alerta === "pasado" ? "bg-v2-error" : alerta === "cerca" ? "bg-v2-pago-boton" : "bg-v2-accion";
    const nota = tope
      ? alerta === "pasado" ? `Te pasaste ${pesos(v - tope)} del tope de ${pesos(tope)}` : `${alerta ? "Ya casi, " : ""}quedan ${pesos(tope - v)} de ${pesos(tope)}`
      : "";
    return `<li class="flex flex-col gap-1">
      <div class="flex items-baseline justify-between gap-3"><span class="text-[15px] font-semibold text-v2-texto">${esc(c)}</span><span class="text-[15px] tabular-nums text-v2-texto">${pesos(v)}</span></div>
      <div class="h-2.5 overflow-hidden rounded-full bg-v2-barra-fondo"><div class="h-full rounded-full ${color}" style="width:${parte.toFixed(1)}%"></div></div>
      ${nota ? `<p class="text-[13px] ${alerta === "pasado" ? "font-semibold text-v2-error" : "text-v2-suave"}">${nota}</p>` : ""}
    </li>`;
  }).join("");
  const opciones = CATEGORIAS_GASTO.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  return `<h2 class="${H2}">En qué se va</h2>
    ${lista ? `<ul class="flex flex-col gap-3">${lista}</ul>` : `<p class="${SUAVE}">No hay gastos en ${esc(nombreMes(mes))}.</p>`}
    <details><summary class="${ENLACE}">Poner un tope por categoría</summary>
      <form data-form="tope" class="flex flex-wrap items-end gap-2 pt-1">
        <label class="flex flex-col gap-1 text-[13px] font-bold text-v2-texto">Categoría<select name="categoria" class="min-h-11 rounded-[14px] border-[0.8px] border-v2-control bg-v2-fondo px-3 text-base text-v2-texto">${opciones}</select></label>
        <label class="flex flex-col gap-1 text-[13px] font-bold text-v2-texto">Tope al mes<input name="monto" inputmode="numeric" placeholder="0 lo quita" class="min-h-11 w-36 rounded-[14px] border-[0.8px] border-v2-control bg-v2-fondo px-3 text-base text-v2-texto" /></label>
        <button class="min-h-11 cursor-pointer rounded-full border-[0.8px] border-v2-control bg-v2-fondo px-5 text-base font-bold text-v2-accion">Guardar tope</button>
      </form>
    </details>`;
};

export const vistaFijos = (e: Estado, hoy: string) => {
  const fijos = pagosFijos(e.movimientos, hoy);
  const filas = fijos.map((f) => `<li class="flex items-baseline justify-between gap-3 py-2">
      <span class="min-w-0"><span class="block truncate text-[15px] font-semibold text-v2-texto">${esc(f.detalle)}</span>
      <span class="text-[13px] ${f.fecha < hoy ? "font-semibold text-v2-pago-texto" : "text-v2-suave"}">${f.fecha < hoy ? "No lo vemos desde el " : "Hacia el "}${diaCorto(f.fecha)}</span></span>
      <span class="shrink-0 text-[15px] tabular-nums text-v2-texto">${pesos(f.monto)}</span></li>`).join("");
  return `<h2 class="${H2}">Pagos que vienen</h2>
    ${filas ? `<ul class="flex flex-col divide-y divide-v2-borde">${filas}</ul>` : `<p class="${SUAVE}">Cuando un pago se repita dos meses seguidos, aparece aquí con su fecha probable.</p>`}`;
};

export const vistaSemana = (e: Estado, hoy: string) => {
  const s = semana(e.movimientos, hoy);
  const d = s.gasto - s.anterior;
  const cambio = !s.anterior ? "" : !d ? "Lo mismo que la semana anterior." : `${pesos(Math.abs(d))} ${d > 0 ? "más" : "menos"} que la semana anterior.`;
  return `<h2 class="${H2}">Tu semana</h2>
    <p class="text-[26px] font-extrabold tabular-nums text-v2-texto">${pesos(s.gasto)}</p>
    <p class="${SUAVE}">Gastado del ${diaCorto(s.desde)} al ${diaCorto(hoy)}. ${cambio}</p>
    ${s.mayor ? `<p class="${SUAVE}">Lo que más pesó fue <strong class="text-v2-texto">${esc(s.mayor.categoria)}</strong>, ${pesos(s.mayor.monto)}.</p>` : ""}`;
};

export const vistaMeses = (e: Estado, mes: string) => {
  const meses = [5, 4, 3, 2, 1, 0].map((n) => moverMes(mes, -n)).map((m) => ({ m, ...resumenMes(e.movimientos, m) }));
  const mayor = Math.max(1, ...meses.flatMap((x) => [x.entro, x.salio]));
  const barra = (v: number, color: string) => `<span class="block w-3 rounded-t sm:w-5 ${color}" style="height:${((v / mayor) * 100).toFixed(1)}%"></span>`;
  return `<h2 class="${H2}">Últimos 6 meses</h2>
    <div class="flex h-36 items-end justify-between gap-2" aria-hidden="true">
      ${meses.map((x) => `<div class="flex h-full flex-1 items-end justify-center gap-0.5">${barra(x.entro, "bg-v2-neutro")}${barra(x.salio, "bg-v2-accion")}</div>`).join("")}
    </div>
    <div class="flex justify-between gap-2" aria-hidden="true">${meses.map((x) => `<span class="flex-1 text-center text-[13px] text-v2-suave">${nombreMes(x.m).slice(0, 3)}</span>`).join("")}</div>
    <p class="text-[13px] text-v2-suave"><span class="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-v2-neutro"></span>Entró <span class="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-v2-accion"></span>Salió</p>
    <ul class="sr-only">${meses.map((x) => `<li>${nombreMes(x.m)}: entró ${pesos(x.entro)}, salió ${pesos(x.salio)}</li>`).join("")}</ul>`;
};

export const FILAS_A_LA_VISTA = 60;

export const filtrar = (e: Estado, mes: string, busca: string, categoria: string): Movimiento[] => {
  const q = sinTildes(busca).trim();
  return e.movimientos
    .filter((m) => m.fecha.slice(0, 7) === mes && (!categoria || m.categoria === categoria))
    .filter((m) => !q || sinTildes(`${m.detalle} ${m.categoria} ${m.medio} ${m.monto}`).includes(q))
    .sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
};

export const vistaMovimientos = (filas: Movimiento[], cuantas = FILAS_A_LA_VISTA) => {
  if (!filas.length) return `<p class="${SUAVE} py-3">No hay movimientos con ese filtro.</p>`;
  const lista = filas.slice(0, cuantas).map((m) => {
    const tipo = tipoDe(m);
    const signo = m.sentido === "entra" ? "+ " : "- ";
    const color = tipo === "ingreso" ? "text-v2-exito" : tipo === "neutro" ? "text-v2-suave" : "text-v2-texto";
    const opciones = categoriasDe(m.sentido).map((c) => `<option${c === m.categoria ? " selected" : ""}>${esc(c)}</option>`).join("");
    return `<li class="flex flex-col gap-1.5 py-3">
      <div class="flex items-baseline justify-between gap-3">
        <span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(m.detalle)}</span>
        <span class="shrink-0 text-[15px] font-bold tabular-nums ${color}">${signo}${pesos(m.monto)}</span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-[13px] text-v2-suave">${diaCorto(m.fecha)}${m.medio ? ` · ${esc(m.medio)}` : ""}${tipo === "neutro" ? " · No cuenta" : ""}</span>
        <span class="flex items-center gap-1">
          <select data-categoria="${esc(m.id)}" aria-label="Categoría de ${esc(m.detalle)}" class="min-h-11 max-w-[11rem] rounded-[12px] border-[0.8px] border-v2-borde bg-v2-fondo px-2 text-sm text-v2-texto">${opciones}</select>
          <button type="button" data-borrar="${esc(m.id)}" aria-label="Borrar ${esc(m.detalle)}" class="h-11 w-11 cursor-pointer rounded-full text-xl text-v2-suave hover:bg-v2-superficie">×</button>
        </span>
      </div>
    </li>`;
  }).join("");
  const faltan = filas.length - cuantas;
  return `<ul class="flex flex-col divide-y divide-v2-borde">${lista}</ul>
    ${faltan > 0 ? `<button type="button" data-ver-mas class="${ENLACE}">Ver ${faltan} más</button>` : ""}`;
};

/** Las categorías como botones: tocar una guarda el movimiento. Las que no cuentan no se anotan a mano. */
export const vistaChips = (sentido: Sentido) =>
  (sentido === "sale" ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO).map((c) =>
    `<button type="submit" name="categoria" value="${esc(c)}" class="min-h-11 cursor-pointer rounded-full border-[0.8px] border-v2-control bg-v2-fondo px-4 text-sm font-semibold text-v2-texto hover:border-v2-accion hover:text-v2-accion">${esc(c)}</button>`).join("");

/** Lo que se escribe a mano: "45.000", "45000" o "$ 45.000". Si no es un valor, 0. */
export const leerMonto = (t: string) => {
  const limpio = t.replace(/[\s$]/g, "").replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "");
  return /^\d{1,12}$/.test(limpio) ? Number(limpio) : 0;
};
