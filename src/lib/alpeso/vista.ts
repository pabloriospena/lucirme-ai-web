// El HTML de las partes del tablero que cambian. Funciones puras para poder probarlas sin navegador.
import {
  activa, cambiosDePrecio, categoriasDe, cuotasDe, diaCorto, libreDe, moverDias, moverMes, nombreMes, obligacionesDe, pagosFijos, pesos, repartoDe, resumenMes, semana, sinTildes, tipoDe, tocaEn, valorMes, variablesDe,
  CADA, CATEGORIAS_GASTO, CATEGORIAS_INGRESO, CATEGORIAS_OBLIGACION, type Clase, type DelMes, type Estado, type Gasto, type Movimiento, type Obligacion, type Sentido, type Sigue,
} from "./movimientos.ts";
import { enlaceGoogle } from "./calendario.ts";
import { categoriaObligacion, type FilaDicha } from "./dictado.ts";
import { movimientosDeTabla, obligacionesDeTabla, type Campo, type Tabla } from "./tabla.ts";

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

const PRINCIPAL = "inline-flex min-h-[48px] cursor-pointer items-center justify-center self-start rounded-full bg-v2-accion px-6 text-base font-bold text-v2-accion-texto hover:bg-v2-accion-hover";
const TINTE = "rounded-[20px] border-[0.8px] border-v2-marca-borde bg-v2-marca-tinte p-4 sm:p-5 flex flex-col gap-2";

// Con título arriba, el rótulo queda solo para lectores de pantalla y no se repite.
const formIngreso = (actual = 0, conTitulo = false) => `<form data-form="ingreso" class="flex flex-col gap-2" novalidate>
  <label class="${ROTULO}"><span${conTitulo ? ' class="sr-only"' : ""}>Cuánto te entra al mes</span><input name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0" value="${actual ? pesos(actual) : ""}" class="${CAMPO}" /></label>
  <button class="${PRINCIPAL}">Ver cuánto me queda</button>
</form>`;

/** Lo que queda libre, en grande. Sin ingreso, pide ese número. */
export const vistaLibre = (e: Estado, mes: string, hoy: string, editando = false, editable = true) => {
  const r = libreDe(e, mes, hoy);
  if (!r.entra || editando) {
    return `<div class="${TINTE}">
      ${r.salio ? `<p class="${SUAVE}">${r.actual ? "Llevas gastado" : "Gastaste"} <strong class="text-v2-texto">${pesos(r.salio)}</strong> en ${nombreMes(mes).split(" ")[0]}.</p>` : ""}
      <h2 class="${H2}">${editando ? "Lo que te entra" : "Falta lo que te entra al mes"}</h2>
      ${editable ? formIngreso(e.ingreso) : `<p class="${SUAVE}">Con ese dato ves cuánto te queda libre.</p>`}
    </div>`;
  }
  const previo = moverMes(mes, -1);
  // Del mes en curso se compara hasta el mismo día, no contra el mes anterior completo.
  const corte = r.actual ? hoy.slice(8, 10) : "31";
  const antes = resumenMes(e.movimientos.filter((m) => m.fecha.slice(8, 10) <= corte), previo).salio;
  const d = r.salio - antes;
  const nombre = nombreMes(previo).split(" ")[0];
  const comparado = !antes ? ""
    : !d ? `Gastas igual que en ${nombre}${r.actual ? " a esta fecha" : ""}.`
    : `Has pagado ${pesos(Math.abs(d))} ${d > 0 ? "más" : "menos"} que en ${nombre}${r.actual ? " a esta fecha" : ""}.`;
  const [titulo, valor, color, nota] = r.libre >= 0
    ? [r.actual ? "Te queda libre" : "Te quedó", r.libre, "text-v2-texto",
      r.porDia ? `Son ${pesos(r.porDia)} por día ${r.dias === 1 ? "para hoy" : `en los ${r.dias} días que faltan`}.` : ""]
    : [r.actual ? "Te faltan" : "Salió de más", -r.libre, "text-v2-error",
      r.faltaGasto ? "Para cubrir lo que falta por pagar este mes." : "Salió más de lo que entra."];
  const dato = (t: string, v: number, c: string) =>
    `<div class="flex min-w-0 flex-col"><span class="text-[13px] text-v2-suave">${t}</span><span class="truncate text-[15px] font-bold tabular-nums ${c}">${pesos(v)}</span></div>`;
  return `<div class="${TARJETA} flex flex-col gap-1">
    <p class="text-sm font-semibold text-v2-suave">${titulo}</p>
    <p class="text-[36px] font-extrabold leading-tight tabular-nums ${color}">${pesos(valor)}</p>
    ${nota ? `<p class="${SUAVE}">${nota}</p>` : ""}
    <div class="mt-2 grid grid-cols-3 gap-2 border-t-[0.8px] border-v2-borde pt-3">
      ${dato("Entra", r.entra, "text-v2-exito")}${dato("Obligaciones", r.obligado, "text-v2-texto")}${dato("Gastos", r.sueltos, "text-v2-texto")}
    </div>
    ${comparado ? `<p class="text-[13px] text-v2-suave">${comparado}</p>` : ""}
    ${editable && e.ingreso ? `<button type="button" data-otro-ingreso class="${ENLACE} self-start">Cambiar lo que entra</button>` : ""}
  </div>`;
};

/** Tarjeta de aviso. El botón de color solo si no hay otro en la pantalla. */
const tarjetaSigue = (titulo: string, texto: string, cuerpo: string) => `<div class="${TINTE}">
  <p class="text-[13px] font-bold text-v2-cuerpo">Lo que sigue</p>
  <h2 class="${H2}">${titulo}</h2>
  ${texto ? `<p class="${SUAVE}">${texto}</p>` : ""}
  ${cuerpo}
</div>`;

export const vistaSigue = (s: Sigue, principal = true) => {
  const boton = (texto: string, atributos: string) => `<button type="button" ${atributos} class="${principal ? PRINCIPAL : `${BOTON} self-start`}">${texto}</button>`;
  if (s.tipo === "vencida") {
    const { obligacion: o, candidato, estado, vence } = s.fila;
    return tarjetaSigue(`${esc(o.nombre)}, ${pesos(o.monto)}`, estado === "hoy" ? "Vence hoy." : `Venció el ${diaCorto(vence)}.`,
      candidato
        ? `<p class="${SUAVE}">Hay un movimiento de ${pesos(candidato.monto)} el ${diaCorto(candidato.fecha)}, ${esc(candidato.detalle)}.</p>${boton("Es ese pago", `data-pagada="${esc(o.id)}" data-mov="${esc(candidato.id)}"`)}`
        : boton("Marcar pagada", `data-pagada="${esc(o.id)}"`));
  }
  return tarjetaSigue(s.cuantos === 1 ? "1 movimiento quedó en Otros" : `${s.cuantos} movimientos quedaron en Otros`, "Ponles categoría para saber en qué se va la plata.", boton("Ver los de Otros", "data-ver-otros"));
};

/** Lo anotado sin cuenta que todavía está en este navegador. */
export const vistaImportar = (cuantos: number) => tarjetaSigue(
  cuantos === 1 ? "Tienes 1 anotación sin guardar" : `Tienes ${cuantos} anotaciones sin guardar`,
  "Las hiciste sin cuenta en este navegador.",
  `<button type="button" data-importar class="${PRINCIPAL}">Pasarlas a mi cuenta</button>
   <button type="button" data-descartar class="${ENLACE} self-start">No son mías, borrarlas</button>
   <p class="text-[13px] leading-5 text-v2-suave">Al pasarlas autorizas a LuciRMe AI a guardarlas para armar tu tablero. <a href="/privacidad" class="underline">Política de privacidad</a>.</p>`);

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

const CAMPO = "min-h-11 w-full rounded-[14px] border-[0.8px] border-v2-control bg-v2-fondo px-3 text-base text-v2-texto";
const ROTULO = "flex min-w-0 flex-col gap-1 text-[13px] font-bold text-v2-texto";
const BOTON = "min-h-11 cursor-pointer rounded-full border-[0.8px] border-v2-control bg-v2-fondo px-5 text-base font-bold text-v2-accion";

const CADA_TEXTO: Record<number, string> = { 1: "Cada mes", 2: "Cada 2 meses", 3: "Cada 3 meses", 6: "Cada 6 meses", 12: "Cada año" };
const tipoObligacion = (o: Obligacion) => (o.ultima ? "Por cuotas" : o.cada && o.cada > 1 ? CADA_TEXTO[o.cada] : o.cambia ? "Cambia" : "Fija");

export interface Sugerida { nombre: string; cambia?: boolean; cuotas?: boolean; cada?: number }
export const SUGERIDAS: Sugerida[] = [
  { nombre: "Arriendo" }, { nombre: "Energía", cambia: true }, { nombre: "Agua", cambia: true }, { nombre: "Gas", cambia: true },
  { nombre: "Internet" }, { nombre: "Celular" }, { nombre: "Cuota del carro", cuotas: true }, { nombre: "Tarjeta de crédito", cambia: true },
  { nombre: "Colegio" }, { nombre: "Gimnasio" }, { nombre: "Netflix" }, { nombre: "SOAT", cada: 12 }, { nombre: "Predial", cambia: true, cada: 12 }, { nombre: "Otra" },
];

/** Las que se pagan casi siempre, para no empezar con la hoja en blanco. */
export const vistaSugeridas = (e: Estado) => {
  const ya = new Set(e.obligaciones.map((o) => sinTildes(o.nombre)));
  return `<div class="flex flex-wrap gap-2">${SUGERIDAS.filter((x) => !ya.has(sinTildes(x.nombre))).map((x) =>
    `<button type="button" data-sugerida="${esc(x.nombre)}" class="min-h-11 cursor-pointer rounded-full border-[0.8px] border-v2-control bg-v2-fondo px-4 text-sm font-semibold text-v2-texto hover:border-v2-accion hover:text-v2-accion">${esc(x.nombre)}</button>`).join("")}</div>`;
};

const CASILLA = "flex min-h-11 items-center gap-2.5 text-sm font-semibold text-v2-texto";

export const formObligacion = (hoy: string, o?: Obligacion, pre?: Sugerida) => {
  const mes = hoy.slice(0, 7);
  const nombre = o?.nombre ?? (pre && pre.nombre !== "Otra" ? pre.nombre : "");
  const categoria = o?.categoria ?? (nombre ? categoriaObligacion(nombre) : "Servicios");
  const cada = o?.cada ?? pre?.cada ?? 1;
  const cambia = o?.cambia ?? pre?.cambia ?? false;
  const cuotas = o ? cuotasDe(o, mes) : 0;
  const conCuotas = o ? Boolean(o.ultima) : Boolean(pre?.cuotas);
  const toca = o?.toca ?? mes;
  const opciones = CATEGORIAS_OBLIGACION.map((c) => `<option${c === categoria ? " selected" : ""}>${esc(c)}</option>`).join("");
  const cuandoToca = Array.from({ length: 12 }, (_, i) => moverMes(mes, i)).map((m) =>
    `<option value="${m}"${cada > 1 && tocaEn({ cada, toca, desde: toca } as Obligacion, m) && m >= mes && m < moverMes(mes, cada) ? " selected" : ""}>${nombreMes(m)}</option>`).join("");
  return `<form data-form="obligacion"${o ? ` data-id="${esc(o.id)}"` : ""} class="grid gap-2 pt-1 sm:grid-cols-2" novalidate>
    <label class="${ROTULO}">Qué pagas<input name="nombre" maxlength="40" autocomplete="off" placeholder="Arriendo" value="${esc(nombre)}" class="${CAMPO}" /></label>
    <label class="${ROTULO}"><span data-rotulo-monto>${cambia ? "Cuánto, más o menos" : "Cuánto"}</span><input name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0" value="${o ? pesos(o.monto) : ""}" class="${CAMPO}" /></label>
    <label class="${ROTULO}">Día del mes en que vence<input name="dia" inputmode="numeric" autocomplete="off" placeholder="5" maxlength="2" value="${o?.dia ?? ""}" class="${CAMPO}" /></label>
    <label class="${ROTULO}">Cada cuánto<select name="cada" class="${CAMPO}">${CADA.map((n) => `<option value="${n}"${n === cada ? " selected" : ""}>${CADA_TEXTO[n]}</option>`).join("")}</select></label>
    <label class="${ROTULO}" data-campo-toca${cada > 1 ? "" : " hidden"}>En qué mes toca<select name="toca" class="${CAMPO}">${cuandoToca}</select></label>
    <label class="${ROTULO}">Categoría<select name="categoria" class="${CAMPO}">${opciones}</select></label>
    <label class="${CASILLA}"><input type="checkbox" name="cambia" class="h-5 w-5"${cambia ? " checked" : ""} />El valor cambia de un mes a otro</label>
    <label class="${CASILLA}"><input type="checkbox" name="conCuotas" class="h-5 w-5"${conCuotas ? " checked" : ""} />Tiene última cuota</label>
    <label class="${ROTULO}" data-campo-cuotas${conCuotas ? "" : " hidden"}>Cuántas cuotas faltan<input name="cuotas" inputmode="numeric" autocomplete="off" maxlength="3" value="${cuotas || ""}" class="${CAMPO}" /></label>
    <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
      <button class="${o ? BOTON : PRINCIPAL}">${o ? "Guardar cambios" : "Guardar obligación"}</button>
      ${o ? `<button type="button" data-quitar-obligacion="${esc(o.id)}" class="${ENLACE}">Quitar obligación</button>`
    : `<button type="button" data-cancelar class="${ENLACE}">Cancelar</button>`}
    </div>
  </form>`;
};

const botonPago = (texto: string, atributos: string) => `<button type="button" ${atributos} class="${BOTON} !text-sm">${texto}</button>`;

const filaPago = (f: DelMes, mes: string, hoy: string, editable: boolean) => {
  const o = f.obligacion;
  const pagada = f.estado === "pagada";
  const cuando = pagada
    ? `Pagada el ${diaCorto(f.pago!.fecha)}`
    : f.estado === "hoy" ? "Vence hoy" : `${f.estado === "vencida" ? (f.vence.slice(0, 7) < hoy.slice(0, 7) ? "Sin marcar, vencía" : "Venció") : "Vence"} el ${diaCorto(f.vence)}`;
  const color = pagada ? "text-v2-exito font-semibold" : f.estado === "vencida" || f.estado === "hoy" ? "text-v2-pago-texto font-semibold" : "text-v2-suave";
  const botones = !editable ? ""
    : pagada ? `<button type="button" data-no-pagada="${esc(o.id)}" class="${ENLACE}">Desmarcar</button>`
    : f.candidato ? botonPago("Es ese pago", `data-pagada="${esc(o.id)}" data-mov="${esc(f.candidato.id)}"`) + botonPago("Es otro pago", `data-pagada="${esc(o.id)}"`)
    : botonPago("Marcar pagada", `data-pagada="${esc(o.id)}"`);
  return `<li class="flex flex-col gap-1.5 py-3">
    <div class="flex items-baseline justify-between gap-3">
      <span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(o.nombre)}</span>
      <span class="shrink-0 text-[15px] font-bold tabular-nums text-v2-texto">${pesos(f.pago?.monto ?? o.valores?.[mes] ?? o.monto)}</span>
    </div>
    <span class="text-[13px] ${color}">${cuando}</span>
    ${f.candidato && editable ? `<p class="text-[13px] leading-5 text-v2-cuerpo">Hay un movimiento de ${pesos(f.candidato.monto)} el ${diaCorto(f.candidato.fecha)}, ${esc(f.candidato.detalle)}.</p>` : ""}
    ${botones ? `<div class="flex flex-wrap items-center gap-2">${botones}</div>` : ""}
  </li>`;
};

/** Lo que toca pagar en el mes, para marcarlo. */
export const vistaPagar = (e: Estado, mes: string, hoy: string, editable = true) => {
  const { filas, falta, total } = obligacionesDe(e, mes, hoy);
  if (!filas.length) return "";
  return `<h2 class="${H2}">Lo que hay que pagar</h2>
    <p class="${SUAVE}">${falta ? `Te falta pagar <strong class="text-v2-texto">${pesos(falta)}</strong> de ${pesos(total)}.` : `Todo pagado, ${pesos(total)} en ${nombreMes(mes).split(" ")[0]}.`}</p>
    <ul class="flex flex-col divide-y divide-v2-borde">${filas.map((f) => filaPago(f, mes, hoy, editable)).join("")}</ul>`;
};

/** Las obligaciones que se anotan una vez, para corregirlas. */
export const vistaObligaciones = (e: Estado, hoy: string, editable = true) => {
  const mes = hoy.slice(0, 7);
  const lista = e.obligaciones.filter((o) => activa(o, mes)).sort((a, b) => a.dia - b.dia);
  if (!lista.length) return "";
  const total = lista.reduce((t, o) => t + valorMes(o, mes), 0);
  const filas = lista.map((o) => {
    const extra = o.ultima ? `, ${cuotasDe(o, mes) === 1 ? "es la última" : `faltan ${cuotasDe(o, mes)}`}` : o.cada && o.cada > 1 ? `, ${pesos(valorMes(o, mes))} al mes` : "";
    return `<li class="flex flex-col gap-1 py-3">
      <div class="flex items-baseline justify-between gap-3">
        <span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(o.nombre)}</span>
        <span class="shrink-0 text-[15px] font-bold tabular-nums text-v2-texto">${o.cambia ? "aprox. " : ""}${pesos(o.monto)}</span>
      </div>
      <p class="text-[13px] text-v2-suave"><span class="mr-1 rounded-full border-[0.8px] border-v2-borde bg-v2-superficie px-2 py-0.5 text-[12px] font-bold text-v2-cuerpo">${tipoObligacion(o)}</span> Día ${o.dia}${extra}</p>
      ${editable ? `<details data-abre="${esc(o.id)}"><summary class="${ENLACE}">Editar</summary>${formObligacion(hoy, o)}
        <a href="${esc(enlaceGoogle(o, hoy))}" target="_blank" rel="noopener noreferrer" class="${ENLACE}">Recordar en Google Calendar</a></details>` : ""}
    </li>`;
  }).join("");
  return `<div class="flex items-baseline justify-between gap-3"><h2 class="${H2}">Al mes</h2><span class="text-lg font-bold tabular-nums text-v2-texto">${pesos(total)}</span></div>
    <ul class="flex flex-col divide-y divide-v2-borde">${filas}</ul>
    ${editable ? `<div class="flex flex-col items-start gap-1">
      <button type="button" data-calendario class="${BOTON} !text-sm">Todas a mi calendario</button>
      <p class="text-[13px] leading-5 text-v2-suave">Descarga un archivo que abre en Apple, Outlook o Google Calendar, con un aviso el día anterior.</p>
    </div>` : ""}`;
};

/** Al final de las obligaciones: el ingreso, lo que ya tiene dueño y la cuenta para guardarlo. */
export const vistaResultado = (e: Estado, hoy: string, o: { editando?: boolean; editable?: boolean; guardar?: string } = {}) => {
  const mes = hoy.slice(0, 7);
  if (!e.obligaciones.length) return "";
  const r = libreDe(e, mes, hoy);
  const editable = o.editable !== false;
  const cuerpo = !r.entra || o.editando
    ? `<div class="${TINTE}"><h2 class="${H2}">Cuánto te entra al mes</h2><p class="${SUAVE}">Con un solo número ves cuánto te queda libre.</p>${editable ? formIngreso(e.ingreso, true) : ""}</div>`
    : `<div class="${TINTE}">
      <h2 class="${H2}">De ${pesos(r.entra)} ya tienen dueño ${pesos(r.obligado)}</h2>
      <p class="${SUAVE}">${r.entra >= r.obligado ? `Te quedan ${pesos(r.entra - r.obligado)} para vivir el mes, unos ${pesos(Math.floor((r.entra - r.obligado) / 30))} por día.` : `Te faltan ${pesos(r.obligado - r.entra)} para cubrirlas.`}</p>
      <button type="button" data-ir="gas" class="${PRINCIPAL}">Seguir con mis gastos</button>
      ${editable && e.ingreso ? `<button type="button" data-otro-ingreso class="${ENLACE} self-start">Cambiar lo que entra</button>` : ""}
    </div>`;
  const cuenta = o.guardar ? `<div class="${TARJETA} flex flex-col gap-2">
    <h2 class="${H2}">Guarda tus obligaciones</h2>
    <p class="${SUAVE}">Entra con Google o con un código al correo y no tienes que volver a escribirlas.</p>
    <a href="${esc(o.guardar)}" class="${BOTON} inline-flex items-center self-start">Entrar y guardar</a>
    <button type="button" data-despues class="${ENLACE} self-start">Seguir sin cuenta por ahora</button>
    <p class="text-[13px] leading-5 text-v2-suave">Al entrar eliges si lo anotado pasa a tu cuenta.</p>
  </div>` : "";
  return cuerpo + cuenta;
};

/** Lo reconocido en lo que se dictó o pegó de las obligaciones. */
export const vistaRevObligaciones = (filas: FilaDicha[]) => `<div class="${TINTE}">
  <h2 class="${H2}">Reconocí ${filas.length}</h2>
  <ul class="flex flex-col divide-y divide-v2-borde">${filas.map((f, i) => `<li class="flex flex-col py-2">
    <span class="flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(f.nombre)}</span><span class="shrink-0 text-[15px] font-bold tabular-nums text-v2-texto">${pesos(f.monto)}</span></span>
    <span class="flex items-center justify-between gap-3"><span class="text-[13px] text-v2-suave">Día ${f.dia}</span><button type="button" data-sacar-obl="${i}" class="${ENLACE}">Sacar</button></span></li>`).join("")}</ul>
  <button type="button" data-guardar-obl class="${PRINCIPAL}">Guardar ${filas.length}</button>
  <p class="text-[13px] leading-5 text-v2-suave">Revisa el valor y el día de cada una después de guardar.</p>
</div>`;

/** Lo reconocido en lo que se dictó o escribió de los gastos, antes de guardar. */
export const vistaRevision = (items: Gasto[], obligaciones: Obligacion[], hoy: string) => `<div class="${TINTE}">
  <h2 class="${H2}">Reconocí ${items.length}</h2>
  <ul class="flex flex-col divide-y divide-v2-borde">${items.map((g, i) => {
    const o = g.obligacion ? obligaciones.find((x) => x.id === g.obligacion) : undefined;
    const dia = g.fecha === hoy ? "Hoy" : g.fecha === moverDias(hoy, -1) ? "Ayer" : diaCorto(g.fecha);
    const opciones = categoriasDe(g.sentido).map((c) => `<option${c === g.categoria ? " selected" : ""}>${esc(c)}</option>`).join("");
    return `<li class="flex flex-col gap-1 py-2">
      <span class="flex items-center justify-between gap-3"><span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(g.detalle)}</span>
        <input data-rv="${i}" inputmode="numeric" autocomplete="off" aria-label="Valor de ${esc(g.detalle)}" value="${pesos(g.monto)}" class="${CAMPO} max-w-[9.5rem] text-right font-bold" /></span>
      <span class="flex flex-wrap items-center justify-between gap-2">
        ${o ? `<span class="text-[13px] font-semibold text-v2-texto">${dia}. Es tu pago de ${esc(o.nombre)}.</span><button type="button" data-soltar="${i}" class="${ENLACE}">No es ese pago</button>`
      : `<span class="flex items-center gap-2"><span class="text-[13px] text-v2-suave">${dia}${g.sentido === "entra" ? ", ingreso" : ""}</span><select data-rc="${i}" aria-label="Categoría de ${esc(g.detalle)}" class="min-h-11 max-w-[11rem] rounded-[12px] border-[0.8px] border-v2-borde bg-v2-fondo px-2 text-sm text-v2-texto">${opciones}</select></span>`}
        <button type="button" data-sacar="${i}" class="${ENLACE}">Sacar</button>
      </span></li>`;
  }).join("")}</ul>
  <button type="button" data-guardar-gastos class="${PRINCIPAL}">Guardar ${items.length}</button>
</div>`;

/** Las que cambian y todavía no tienen el valor del mes. */
export const vistaConfirmar = (e: Estado, mes: string, principal = false) => {
  const faltan = e.obligaciones.filter((o) => o.cambia && (!o.cada || o.cada === 1) && activa(o, mes) && !o.pagos[mes] && !o.valores?.[mes]);
  if (!faltan.length) return "";
  return `<div class="${TINTE}">
    <h2 class="${H2}">${faltan.length === 1 ? "Confirma este valor" : `Confirma estos ${faltan.length} valores`}</h2>
    <p class="${SUAVE}">Cambian cada mes. Mientras tanto cuento lo aproximado.</p>
    <ul class="flex flex-col gap-2">${faltan.map((o) => `<li class="flex items-center justify-between gap-3">
      <span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(o.nombre)}</span>
      <input data-valor="${esc(o.id)}" inputmode="numeric" autocomplete="off" aria-label="Valor de ${esc(o.nombre)} este mes" placeholder="${pesos(o.monto)}" class="${CAMPO} max-w-[9.5rem] text-right" /></li>`).join("")}</ul>
    <button type="button" data-confirmar class="${principal ? PRINCIPAL : `${BOTON} self-start`}">Confirmar</button>
  </div>`;
};

const CLASES: Record<Clase, [string, string]> = {
  fijas: ["Fijas", "bg-v2-accion"], cambian: ["Que cambian", "bg-amber-500"], cuotas: ["Cuotas", "bg-indigo-500"],
  apartado: ["Apartado", "bg-violet-400"], gastos: ["Gastos", "bg-slate-500"], libre: ["Libre", "bg-emerald-200"],
};

export const vistaReparto = (e: Estado, mes: string, hoy: string) => {
  const r = repartoDe(e, mes, hoy);
  if (!r.entra || (!r.obligado && !r.sueltos)) return "";
  const de100 = (v: number) => Math.round((v / r.entra) * 100);
  const base = Math.max(r.entra, r.obligado + r.sueltos);
  const tarjeta = e.obligaciones.some((o) => o.categoria === "Pago de tarjeta" && activa(o, mes));
  return `<h2 class="${H2}">De cada 100 pesos, ${de100(r.obligado)} ya tienen dueño</h2>
    <div class="flex h-3 overflow-hidden rounded-full bg-v2-barra-fondo" aria-hidden="true">${r.partes.map(([c, v]) => `<span class="block h-full ${CLASES[c][1]}" style="width:${((v / base) * 100).toFixed(1)}%"></span>`).join("")}</div>
    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-v2-cuerpo">${r.partes.map(([c, v]) => `<li><span class="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${CLASES[c][1]}"></span>${CLASES[c][0]} ${de100(v)}</li>`).join("")}</ul>
    ${tarjeta ? `<p class="text-[13px] leading-5 text-v2-suave">El pago de la tarjeta no se resta aquí. Anota lo que compras con ella y queda en tus gastos.</p>` : ""}`;
};

const lista = (filas: [string, string, string][]) => `<ul class="flex flex-col divide-y divide-v2-borde">${filas.map(([a, b, c]) => `<li class="flex flex-col py-2">
  <span class="flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(a)}</span><span class="shrink-0 text-[15px] tabular-nums text-v2-texto">${b}</span></span>
  <span class="text-[13px] leading-5 text-v2-suave">${c}</span></li>`).join("")}</ul>`;

export const vistaCambian = (e: Estado, mes: string) => {
  const filas = variablesDe(e, mes).map(({ obligacion: o, ahora, promedio }): [string, string, string] => {
    const dif = ahora && promedio ? ahora - promedio : 0;
    const nota = !promedio ? "Desde el segundo mes ves si sube o baja."
      : !ahora ? `Tu promedio es ${pesos(promedio)}.`
      : Math.abs(dif) < promedio * 0.03 ? "Igual que tu promedio."
      : `${pesos(Math.abs(dif))} ${dif > 0 ? "más" : "menos"} que tu promedio de ${pesos(promedio)}.`;
    return [o.nombre, ahora ? pesos(ahora) : "Sin confirmar", nota];
  });
  return filas.length ? `<h2 class="${H2}">Las que cambian</h2>${lista(filas)}` : "";
};

export const vistaLiberar = (e: Estado, mes: string) => {
  const filas = e.obligaciones.filter((o) => o.ultima && activa(o, mes)).map((o): [string, string, string] => {
    const n = cuotasDe(o, mes), cada = valorMes(o, mes);
    return [o.nombre, pesos(o.monto), `${n === 1 ? "Es la última." : `Faltan ${n}.`} Terminas en ${nombreMes(o.ultima!)} y te quedan libres ${pesos(cada)} al mes.`];
  });
  return filas.length ? `<h2 class="${H2}">Lo que vas a liberar</h2>${lista(filas)}` : "";
};

export const vistaApartado = (e: Estado, mes: string) => {
  const filas = e.obligaciones.filter((o) => o.cada && o.cada > 1 && activa(o, mes)).map((o): [string, string, string] => {
    let m = mes;
    while (!tocaEn(o, m) || o.pagos[m]) m = moverMes(m, 1);
    return [o.nombre, pesos(o.monto), `${CADA_TEXTO[o.cada!]}, la próxima en ${nombreMes(m)}. Aparta ${pesos(valorMes(o, mes))} al mes.`];
  });
  return filas.length ? `<h2 class="${H2}">Lo que no llega cada mes</h2>${lista(filas)}` : "";
};

export const vistaFijos = (e: Estado, hoy: string, editable = true) => {
  const fijos = pagosFijos(e.movimientos, hoy, e.obligaciones);
  const filas = fijos.map((f, i) => `<li class="flex flex-col py-2">
      <span class="flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(f.detalle)}</span>
      <span class="shrink-0 text-[15px] tabular-nums text-v2-texto">${pesos(f.monto)}</span></span>
      <span class="text-[13px] ${f.fecha < hoy ? "font-semibold text-v2-pago-texto" : "text-v2-suave"}">${f.fecha < hoy ? "No lo vemos desde el " : "Hacia el "}${diaCorto(f.fecha)}</span>
      ${editable ? `<button type="button" data-fijo="${i}" class="${ENLACE} self-start">Añadir a obligaciones</button>` : ""}</li>`).join("");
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

export const vistaMovimientos = (filas: Movimiento[], cuantas = FILAS_A_LA_VISTA, vacio = "No hay movimientos con ese filtro.") => {
  if (!filas.length) return `<p class="${SUAVE} py-3">${vacio}</p>`;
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
        <span class="text-[13px] text-v2-suave">${diaCorto(m.fecha)}${m.medio ? `, ${esc(m.medio)}` : ""}${tipo === "neutro" ? ", no cuenta" : ""}</span>
        <span class="flex items-center gap-1">
          <select data-categoria="${esc(m.id)}" aria-label="Categoría de ${esc(m.detalle)}" class="min-h-11 max-w-[11rem] rounded-[12px] border-[0.8px] border-v2-borde bg-v2-fondo px-2 text-sm text-v2-texto">${opciones}</select>
          <button type="button" data-borrar="${esc(m.id)}" aria-label="Borrar ${esc(m.detalle)}" class="h-11 w-11 cursor-pointer rounded-full text-xl text-v2-suave hover:bg-v2-superficie">×</button>
        </span>
      </div>
      <details data-edita="${esc(m.id)}"><summary class="${ENLACE}">Editar</summary>
        <form data-form="editar" data-id="${esc(m.id)}" class="grid gap-2 pt-1 sm:grid-cols-3" novalidate>
          <label class="${ROTULO}">Cuánto<input name="monto" inputmode="numeric" autocomplete="off" value="${pesos(m.monto)}" class="${CAMPO}" /></label>
          <label class="${ROTULO}">En qué<input name="detalle" maxlength="80" value="${esc(m.detalle)}" class="${CAMPO}" /></label>
          <label class="${ROTULO}">Fecha<input name="fecha" type="date" value="${esc(m.fecha)}" class="${CAMPO}" /></label>
          <button class="${BOTON} justify-self-start">Guardar cambios</button>
        </form>
      </details>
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

/** Lo que subió o bajó frente al mes anterior. */
export const vistaCambios = (e: Estado, mes: string, hoy: string) => {
  const c = cambiosDePrecio(e, mes, hoy);
  const antes = nombreMes(c.anterior).split(" ")[0];
  const fila = (x: { nombre: string; antes: number; ahora: number }) => {
    const sube = x.ahora > x.antes;
    return `<li class="flex flex-col py-2">
      <span class="flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-[15px] font-semibold text-v2-texto">${esc(x.nombre)}</span>
      <span class="shrink-0 text-[15px] font-bold tabular-nums ${sube ? "text-v2-error" : "text-v2-exito"}">${sube ? "Subió" : "Bajó"} ${pesos(Math.abs(x.ahora - x.antes))}</span></span>
      <span class="text-[13px] text-v2-suave">De ${pesos(x.antes)} a ${pesos(x.ahora)}, ${Math.round((Math.abs(x.ahora - x.antes) / x.antes) * 100)} de cada 100 ${sube ? "más" : "menos"}</span></li>`;
  };
  const lista = (filas: string) => `<ul class="flex flex-col divide-y divide-v2-borde">${filas}</ul>`;
  const sub = "text-[15px] font-bold text-v2-texto";
  if (!c.hayAnterior) return `<h2 class="${H2}">Cambios de precio</h2><p class="${SUAVE}">Cuando tengas dos meses, aquí ves qué subió y qué bajó.</p>`;
  return `<h2 class="${H2}">Cambios de precio</h2>
    <p class="${SUAVE}">Frente a ${antes}${c.parcial ? ", hasta el mismo día" : ""}.</p>
    <h3 class="${sub}">Lo que pagas una vez al mes</h3>
    ${c.cambios.length ? lista(c.cambios.map(fila).join("")) : `<p class="${SUAVE}">Nada ha cambiado de precio.</p>`}
    ${c.iguales ? `<p class="text-[13px] text-v2-suave">${c.iguales === 1 ? "1 pago sigue igual" : `${c.iguales} pagos siguen igual`}.</p>` : ""}
    ${c.categorias.length ? `<h3 class="${sub}">En qué gastaste distinto</h3>${lista(c.categorias.map(fila).join(""))}` : ""}`;
};

const ETIQUETAS: Record<Tabla["como"], [Campo, string][]> = {
  movimientos: [["fecha", "Fecha"], ["detalle", "Detalle"], ["valor", "Valor"], ["cargo", "Salida"], ["abono", "Entrada"], ["tipo", "Tipo"], ["categoria", "Categoría"]],
  obligaciones: [["detalle", "Nombre"], ["valor", "Valor"], ["dia", "Día en que vence"], ["fecha", "Fecha"], ["categoria", "Categoría"]],
};

/** plan: tiene el mes. gratis: su primera tabla. entrar: no ha entrado. */
export type Permiso = "plan" | "gratis" | "entrar" | "pagar";
/** Lo que se reconoció en la tabla pegada, para corregir antes de guardar. */
export const vistaTabla = (t: Tabla, hoy: string, permiso: Permiso, entrar = "") => {
  const esMov = t.como === "movimientos";
  const leido = esMov ? movimientosDeTabla(t, hoy) : obligacionesDeTabla(t, hoy);
  const filas = "movimientos" in leido
    ? leido.movimientos.map((m) => [`${diaCorto(m.fecha)}, ${m.detalle || "sin detalle"}`, `${m.sentido === "entra" ? "+ " : "- "}${pesos(m.monto)}`])
    : leido.obligaciones.map((o) => [`${o.nombre}, día ${o.dia}`, pesos(o.monto)]);
  const n = filas.length;
  const opciones = (actual: number | undefined) => `<option value="">No está</option>` +
    t.encabezado.map((titulo, i) => `<option value="${i}"${actual === i ? " selected" : ""}>${esc(titulo || `Columna ${i + 1}`)}</option>`).join("");
  const selectores = ETIQUETAS[t.como].map(([campo, nombre]) =>
    `<label class="${ROTULO}">${nombre}<select data-columna="${campo}" class="${CAMPO}">${opciones(t.columnas[campo])}</select></label>`).join("");
  const queEs = esMov ? (n === 1 ? "movimiento" : "movimientos") : (n === 1 ? "obligación" : "obligaciones");
  return `<div class="flex flex-col gap-3 border-t-[0.8px] border-v2-borde pt-3">
    <label class="${ROTULO}">Guardar como<select data-como class="${CAMPO}">
      <option value="movimientos"${esMov ? " selected" : ""}>Movimientos</option>
      <option value="obligaciones"${esMov ? "" : " selected"}>Obligaciones del mes</option></select></label>
    <p class="text-sm font-bold text-v2-texto">Esto reconocí en cada columna</p>
    <div class="grid gap-2 sm:grid-cols-3">${selectores}</div>
    <p role="status" class="text-sm font-semibold text-v2-texto">${n} ${queEs} para guardar${leido.omitidas ? `, ${leido.omitidas} ${leido.omitidas === 1 ? "fila sin los datos" : "filas sin los datos"}` : ""}.</p>
    <ul class="flex flex-col divide-y divide-v2-borde">${filas.slice(0, 5).map(([a, b]) =>
      `<li class="flex items-baseline justify-between gap-3 py-2 text-[15px] text-v2-texto"><span class="min-w-0 truncate">${esc(a)}</span><span class="shrink-0 tabular-nums">${b}</span></li>`).join("")}</ul>
    ${n > 5 ? `<p class="text-[13px] text-v2-suave">Y ${n - 5} más.</p>` : ""}
    ${esMov && permiso === "pagar"
      ? `<p class="${SUAVE}">Tu primera tabla ya la guardaste. Las siguientes son parte del mes de Al Peso. <a href="#banco" data-abrir-banco class="font-bold text-v2-accion underline underline-offset-4">Actívalo aquí</a>. Las obligaciones sí las guardas gratis.</p>`
      : esMov && permiso === "entrar"
        ? `<p class="${SUAVE}">Para guardar estos movimientos <a href="${esc(entrar)}" class="font-bold text-v2-accion underline underline-offset-4">entra con tu cuenta</a>. Tu primera tabla es gratis.</p>`
        : n ? `${esMov && permiso === "gratis" ? `<p class="${SUAVE}">Esta primera tabla es gratis.</p>` : ""}<button type="button" data-tabla-guardar class="${BOTON} self-start">Guardar ${n} ${queEs}</button>` : ""}
  </div>`;
};
