// Al Peso: lectura de las alertas (con datos inventados), categorías que aprenden, cuentas del mes y el tablero.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerAlertas, leerValor } from "../src/lib/alpeso/alertas.ts";
import { ejemplo } from "../src/lib/alpeso/ejemplo.ts";
import { archivoCalendario, enlaceGoogle, repeticion, siguienteVence } from "../src/lib/alpeso/calendario.ts";
import { leerTabla, movimientosDeTabla, obligacionesDeTabla } from "../src/lib/alpeso/tabla.ts";
import { aCsv, cambiosDePrecio, estadoVacio, libreDe, ligasDe, sigueDe, limpiarDetalle, obligacionesDe, operar, pagosFijos, repartoDe, resumenMes, semana, tipoDe } from "../src/lib/alpeso/movimientos.ts";
import { leerMonto, vistaApartado, vistaCambian, vistaCambios, vistaConfirmar, vistaLiberar, vistaLibre, vistaReparto, vistaResultado, vistaSigue, vistaMovimientos, vistaObligaciones } from "../src/lib/alpeso/vista.ts";
import { esTabla, leerGastos, leerObligaciones, obligacionDe } from "../src/lib/alpeso/dictado.ts";

// La forma de cada frase es la del banco. Nombres, valores y números son inventados.
const ALERTAS = `
¡Listo! Todo salió bien con tus movimientos Bancolombia: Compraste $238.505,00 en ESTACION EDS NORTE con tu T.Deb *1111, el 24/12/2026 a las 15:18. Si tienes dudas, llamanos al 6045109095.
Compraste COP69.880,48 en ANTHROPIC* CLAUDE SU, el 22/12/2026 a las 08:00. Esta compra esta asociada a T.Cred *2222.
PEPE, transferiste $12000.00 a la llave 3000000000 desde tu cuenta *3333 a JUANA PRUEBA LOPEZ el 21/12/26 a las 10:05. Con Bre-b es de una.
PEPE PEREZ pagaste $18500.00 por codigo QR desde tu cuenta *3333 a la llave 0099887766 el 20/12/2026 a las 12:30. Con codigo QR es facil.
Transferiste $500,000 desde tu cuenta *3333 a la cuenta *00012345678 el 19/12/2026 a las 09:00. ¿Dudas?
Notificación Transaccional Bancolombia: Transferiste $99000.00 por Boton Bancolombia a Wompi SAS desde producto *3333. 18/12/2026 11:22:33 ¿Dudas?
Pagaste $320000.00 a ENLACE OPERATIVO SA desde tu producto 3333 el 17/12/2026 07:00:00. ¿Dudas?
Recibiste una transferencia por $1.000.000 de JUANA PRUEBA en tu cuenta **3333, el 16/12/2026 a las 14:00.
PEPE, recibiste una transferencia de Pepe Perez por $45000.00 en tu cuenta *3333 conectada a la llave @pepe123 el 15/12/26 a las 16:00.
Recibiste un pago PROVEEDOR de EMPRESA DE PRUEBA por $2500000.00 en tu cuenta de Ahorros el 14/12/2026 a las 06:00.
Hiciste un avance de $400000 en tu SUC VIRTUAL el 13:45 12/12/2026 desde tu T.Credito *2222 a la cuenta *3333. ¿Dudas?
Retiraste $700000.00 de tu cuenta de inversión *4444 del fondo de inversión colectiva Fidurenta el 2026/12/11 a las 10:00:00.
`;

test("lee cada forma de alerta sin guardar números", () => {
  const { movimientos, noLeidos } = leerAlertas(ALERTAS);
  assert.equal(movimientos.length, 12);
  assert.equal(noLeidos, 0);
  assert.deepEqual(movimientos.map((m) => [m.fecha, m.hora, m.monto, m.sentido, m.detalle]), [
    ["2026-12-24", "15:18", 238505, "sale", "ESTACION EDS NORTE"],
    ["2026-12-22", "08:00", 69880, "sale", "ANTHROPIC* CLAUDE SU"],
    ["2026-12-21", "10:05", 12000, "sale", "JUANA PRUEBA LOPEZ"],
    ["2026-12-20", "12:30", 18500, "sale", "Pago por código QR"],
    ["2026-12-19", "09:00", 500000, "sale", "Transferencia a otra cuenta"],
    ["2026-12-18", "11:22", 99000, "sale", "Wompi SAS"],
    ["2026-12-17", "07:00", 320000, "sale", "ENLACE OPERATIVO SA"],
    ["2026-12-16", "14:00", 1000000, "entra", "JUANA PRUEBA"],
    ["2026-12-15", "16:00", 45000, "entra", "Pepe Perez"],
    ["2026-12-14", "06:00", 2500000, "entra", "EMPRESA DE PRUEBA"],
    ["2026-12-12", "13:45", 400000, "entra", "Avance de tarjeta de crédito"],
    ["2026-12-11", "10:00", 700000, "entra", "Retiro de inversión"],
  ]);
  assert.equal(movimientos[0].medio, "Tarjeta débito");
  assert.equal(movimientos[1].medio, "Tarjeta de crédito");
  const guardado = JSON.stringify(movimientos);
  for (const numero of ["1111", "2222", "3333", "4444", "3000000000", "0099887766", "00012345678"]) assert.equal(guardado.includes(numero), false, numero);
});

test("un valor que no se entiende se cuenta y no se inventa", () => {
  assert.deepEqual(leerAlertas("Tu extracto está listo. Saldo $ 1.200.000"), { movimientos: [], noLeidos: 1 });
  assert.deepEqual(leerAlertas("<p>Compraste <b>$10.000</b> en TIENDA D1 con tu T.Deb *1, el 01/12/2026 a las 10:00.</p>").movimientos.map((m) => m.monto), [10000]);
  assert.deepEqual(["238.505,00", "12000.00", "10.000", "1,234,567.00", "400000"].map(leerValor), [238505, 12000, 10000, 1234567, 400000]);
});

const conAlertas = () => operar(estadoVacio(), { accion: "agregar", nuevos: leerAlertas(ALERTAS).movimientos }).estado;
const de = (e, detalle) => e.movimientos.find((m) => m.detalle === detalle);

test("categorías de entrada, neutros fuera de las cuentas y sin repetir al pegar dos veces", () => {
  const e = conAlertas();
  assert.equal(de(e, "ESTACION EDS NORTE").categoria, "Transporte");
  assert.equal(de(e, "ANTHROPIC* CLAUDE SU").categoria, "Suscripciones");
  assert.equal(de(e, "ENLACE OPERATIVO SA").categoria, "Salud");
  assert.equal(de(e, "EMPRESA DE PRUEBA").categoria, "Sueldo y pagos");
  assert.equal(tipoDe(de(e, "Avance de tarjeta de crédito")), "neutro");
  assert.equal(tipoDe(de(e, "Retiro de inversión")), "neutro");
  const r = resumenMes(e.movimientos, "2026-12");
  assert.equal(r.entro, 1000000 + 45000 + 2500000);
  assert.equal(r.salio, 238505 + 69880 + 12000 + 18500 + 500000 + 99000 + 320000);
  const dos = operar(e, { accion: "agregar", nuevos: leerAlertas(ALERTAS).movimientos });
  assert.equal(dos.agregados, 0);
  assert.equal(dos.repetidos, 12);
});

test("una corrección se aprende para el mismo sitio y no para lo genérico", () => {
  let e = conAlertas();
  e = operar(e, { accion: "categoria", id: de(e, "Wompi SAS").id, categoria: "Educación" }).estado;
  const otro = "Transferiste $1000.00 por Boton Bancolombia a Wompi SAS desde producto *9. 25/12/2026 11:00:00";
  e = operar(e, { accion: "agregar", nuevos: leerAlertas(otro).movimientos }).estado;
  assert.deepEqual(e.movimientos.filter((m) => m.detalle === "Wompi SAS").map((m) => m.categoria), ["Educación", "Educación"]);
  e = operar(e, { accion: "categoria", id: de(e, "Transferencia a otra cuenta").id, categoria: "Entre mis cuentas" }).estado;
  assert.equal(Object.keys(e.reglas).length, 1);
  // Una categoría de ingreso no se le puede poner a un gasto.
  assert.equal(operar(e, { accion: "categoria", id: de(e, "Wompi SAS").id, categoria: "Sueldo y pagos" }).estado, e);
});

test("anotar a mano, topes, borrar y lo que no sirve", () => {
  const mov = { fecha: "2026-12-20", hora: "", monto: 5000, sentido: "sale", categoria: "Ocio", detalle: "Ocio", medio: "Efectivo", origen: "mano" };
  let h = operar(estadoVacio(), { accion: "agregar", nuevos: [mov, mov, { ...mov, monto: -1 }, { ...mov, fecha: "2026-02-31" }] });
  assert.equal(h.agregados, 2);
  h = operar(h.estado, { accion: "tope", categoria: "Ocio", monto: 8000 });
  assert.deepEqual(h.estado.topes, { Ocio: 8000 });
  assert.deepEqual(operar(h.estado, { accion: "tope", categoria: "Ocio", monto: 0 }).estado.topes, {});
  assert.equal(operar(h.estado, { accion: "borrar", id: h.estado.movimientos[0].id }).estado.movimientos.length, 1);
  assert.deepEqual(operar(h.estado, { accion: "borrarTodo" }).estado, estadoVacio());
  assert.equal(limpiarDetalle("Pago 123456789 cuenta *4321 <b>"), "Pago cuenta b");
  assert.deepEqual(["45.000", "$ 45000", "45.000,00", "", "abc", "-3"].map(leerMonto), [45000, 45000, 45000, 0, 0, 0]);
});

test("el ejemplo tiene pagos que vienen y una semana con gasto", () => {
  const e = ejemplo("2026-12-26");
  const fijos = pagosFijos(e.movimientos, "2026-12-26").map((f) => f.detalle);
  assert.ok(fijos.includes("Arriendo apartamento") && fijos.includes("Netflix"), fijos.join(", "));
  assert.ok(!fijos.includes("Supermercado La Esquina"));
  assert.ok(semana(e.movimientos, "2026-12-26").gasto > 0);
  assert.ok(semana(ejemplo("2027-01-01").movimientos, "2027-01-01").gasto > 0);
});

test("lo que escribe la persona no se vuelve HTML ni fórmula", () => {
  const e = operar(estadoVacio(), { accion: "agregar", nuevos: [{ fecha: "2026-12-20", hora: "", monto: 1, sentido: "sale", detalle: '=1+1 "x" & y', medio: "", origen: "mano" }] }).estado;
  const html = vistaMovimientos(e.movimientos);
  assert.ok(html.includes("&quot;x&quot; &amp; y") && !html.includes('"x"'));
  assert.ok(aCsv(e.movimientos).includes(`"'=1+1 ""x"" & y"`));
});

const HOY = "2026-12-20";
const nueva = (e, datos = {}) => operar(e, { accion: "obligacion", nombre: "Arriendo", monto: 1_000_000, dia: 5, categoria: "Vivienda", mes: "2026-12", ...datos }, HOY).estado;
const delBanco = (datos = {}) => ({ fecha: "2026-12-06", hora: "10:00", monto: 1_000_000, sentido: "sale", detalle: "Juana Prueba", medio: "Cuenta", origen: "banco", categoria: "Transferencias", ...datos });
const hacer = (e, a) => operar(e, a, HOY).estado;

test("una obligación se marca pagada una sola vez y al desmarcarla se va lo que anotó", () => {
  let e = nueva(estadoVacio());
  const [{ id }] = e.obligaciones;
  assert.equal(obligacionesDe(e, "2026-12", HOY).filas[0].estado, "vencida");
  e = hacer(e, { accion: "pagada", id, mes: "2026-12" });
  e = hacer(e, { accion: "pagada", id, mes: "2026-12" });
  assert.equal(e.movimientos.length, 1);
  assert.equal(resumenMes(e.movimientos, "2026-12").salio, 1_000_000);
  assert.equal(obligacionesDe(e, "2026-12", HOY).falta, 0);
  e = hacer(e, { accion: "noPagada", id, mes: "2026-12" });
  assert.equal(e.movimientos.length, 0);
  // Antes de su primer mes y después del actual no aplica.
  assert.equal(hacer(e, { accion: "pagada", id, mes: "2026-11" }), e);
  assert.equal(hacer(e, { accion: "pagada", id, mes: "2027-01" }), e);
  assert.equal(obligacionesDe(e, "2026-11", HOY).filas.length, 0);
});

test("la alerta de un pago no se cuenta dos veces", () => {
  // Primero la alerta y después la marca: se usa el movimiento del banco.
  let e = hacer(nueva(estadoVacio()), { accion: "agregar", nuevos: [delBanco()] });
  const [{ id }] = e.obligaciones;
  const { candidato } = obligacionesDe(e, "2026-12", HOY).filas[0];
  assert.equal(candidato.monto, 1_000_000);
  e = hacer(e, { accion: "pagada", id, mes: "2026-12", mov: candidato.id });
  assert.equal(e.movimientos.length, 1);
  assert.equal(e.movimientos[0].categoria, "Vivienda");
  e = hacer(e, { accion: "noPagada", id, mes: "2026-12" });
  assert.equal(e.movimientos.length, 1, "lo del banco no se borra");

  // Primero la marca y después la alerta: queda solo la del banco.
  let f = hacer(nueva(estadoVacio()), { accion: "pagada", id: "no-existe", mes: "2026-12" });
  f = hacer(f, { accion: "pagada", id: f.obligaciones[0].id, mes: "2026-12" });
  f = hacer(f, { accion: "agregar", nuevos: [delBanco()] });
  assert.equal(f.movimientos.length, 1);
  assert.equal(f.movimientos[0].origen, "banco");
  assert.equal(f.obligaciones[0].pagos["2026-12"].mov, f.movimientos[0].id);
  // Borrar el movimiento la deja otra vez por pagar.
  f = hacer(f, { accion: "borrar", id: f.movimientos[0].id });
  assert.deepEqual(f.obligaciones[0].pagos, {});
});

test("lo que no es válido no entra y el texto de la obligación no se vuelve HTML", () => {
  const e = estadoVacio();
  for (const mal of [{ nombre: "" }, { monto: 0 }, { dia: 32 }, { dia: 1.5 }, { categoria: "Entre mis cuentas" }]) assert.equal(nueva(e, mal).obligaciones.length, 0);
  const x = nueva(e, { nombre: '"><img src=x>' });
  assert.ok(!vistaObligaciones(x, HOY).includes("<img"));
  assert.equal(x.obligaciones[0].dia, 5);
});

test("el ejemplo trae obligaciones pagadas y por pagar", () => {
  const e = ejemplo("2026-12-12");
  const { filas, falta } = obligacionesDe(e, "2026-12", "2026-12-12");
  const estados = Object.fromEntries(filas.map((f) => [f.obligacion.nombre, f.estado]));
  assert.equal(estados["Arriendo apartamento"], "pagada");
  assert.equal(estados["Claro internet"], "pendiente");
  assert.ok(falta > 0);
  assert.ok(!vistaObligaciones(e, "2026-12-12", false).includes("<form"));
});


test("reconoce las columnas de una tabla pegada de Excel", () => {
  const t = leerTabla("Fecha\tDescripción\tValor\tSaldo\n01/12/2026\tArriendo\t-1.350.000\t900.000\n03/12/2026\tNómina\t4.200.000\t5.100.000\n5 dic\tCompra 123456789012\t-45.000\t1", HOY);
  assert.deepEqual(t.columnas, { fecha: 0, detalle: 1, valor: 2 });
  assert.equal(t.como, "movimientos");
  const { movimientos, omitidas } = movimientosDeTabla(t, HOY);
  assert.equal(omitidas, 0);
  assert.deepEqual(movimientos.map((m) => [m.fecha, m.monto, m.sentido, m.detalle]), [
    ["2026-12-01", 1350000, "sale", "Arriendo"],
    ["2026-12-03", 4200000, "entra", "Nómina"],
    ["2026-12-05", 45000, "sale", "Compra"],
  ]);
});

test("lee la tabla que entrega Gemini y los extractos con débito y crédito", () => {
  const g = leerTabla("| Fecha | Detalle | Valor | Tipo |\n|---|---|---|---|\n| **12/12/2026** | Netflix | $ 44.900 | Gasto |\n| 15 de diciembre | Transferencia recibida | 100000 | ingreso |", HOY);
  assert.deepEqual(movimientosDeTabla(g, HOY).movimientos.map((m) => [m.fecha, m.monto, m.sentido]), [["2026-12-12", 44900, "sale"], ["2026-12-15", 100000, "entra"]]);
  const e = leerTabla("Fecha;Concepto;Débito;Crédito\n2026-12-01;Retiro cajero;200.000,00;\n2026-12-02;Consignación;;500.000,00", HOY);
  assert.deepEqual(movimientosDeTabla(e, HOY).movimientos.map((m) => [m.monto, m.sentido]), [[200000, "sale"], [500000, "entra"]]);
});

test("una lista de pagos sin fecha se guarda como obligaciones", () => {
  const t = leerTabla("Arriendo\t1350000\t5\nEPM\t210000\t18\nTotal\t1560000\t", HOY);
  assert.equal(t.como, "obligaciones");
  const l = obligacionesDeTabla(t, HOY);
  assert.deepEqual(l.obligaciones.map((o) => [o.nombre, o.monto, o.dia]), [["Arriendo", 1350000, 5], ["EPM", 210000, 18]]);
  const h = operar(estadoVacio(), { accion: "obligaciones", filas: l.obligaciones, mes: "2026-12" }, HOY);
  assert.equal(h.agregados, 2);
  const otra = operar(h.estado, { accion: "obligaciones", filas: [{ nombre: "arriendo", monto: 1400000, dia: 5, categoria: "Vivienda" }], mes: "2026-12" }, HOY);
  assert.deepEqual([otra.agregados, otra.repetidos, otra.estado.obligaciones.length], [0, 1, 2]);
  assert.equal(leerTabla("hola", HOY), undefined);
});

test("pegar la misma tabla dos veces, o la alerta después, no duplica", () => {
  const t = leerTabla("Fecha,Detalle,Valor\n2026-12-22,Claude,\"69,880\"\n2026-12-22,Claude,\"69,880\"", HOY);
  const nuevos = movimientosDeTabla(t, HOY).movimientos;
  const uno = operar(estadoVacio(), { accion: "agregar", nuevos }, HOY);
  assert.equal(uno.agregados, 2);
  const dos = operar(uno.estado, { accion: "agregar", nuevos }, HOY);
  assert.deepEqual([dos.agregados, dos.repetidos], [0, 2]);
  const alerta = leerAlertas("Compraste COP69.880,00 en ANTHROPIC* CLAUDE SU, el 22/12/2026 a las 08:00. Esta compra esta asociada a T.Cred *2222.").movimientos;
  assert.equal(operar(uno.estado, { accion: "agregar", nuevos: alerta }, HOY).agregados, 0);
});

test("recordatorios de calendario para las obligaciones", () => {
  const e = operar(estadoVacio(), { accion: "obligacion", nombre: "Arriendo, apto", monto: 1350000, dia: 31, categoria: "Vivienda", mes: "2026-12" }, HOY).estado;
  const o = e.obligaciones[0];
  assert.equal(siguienteVence(o, HOY), "2026-12-31");
  assert.equal(siguienteVence({ ...o, dia: 5 }, HOY), "2027-01-05");
  assert.equal(repeticion(5), "FREQ=MONTHLY;BYMONTHDAY=5");
  assert.equal(repeticion(30), "FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1");
  const url = new URL(enlaceGoogle(o, HOY));
  assert.equal(url.searchParams.get("dates"), "20261231/20270101");
  assert.equal(url.searchParams.get("recur"), "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1");
  const ics = archivoCalendario(e.obligaciones, HOY);
  assert.match(ics, /BEGIN:VEVENT[\s\S]*DTSTART;VALUE=DATE:20261231[\s\S]*SUMMARY:Pagar Arriendo\\, apto \$ 1\.350\.000[\s\S]*BEGIN:VALARM/);
  assert.ok(ics.split("\r\n").every((l) => l.length <= 62));
});

test("cambios de precio frente al mes anterior", () => {
  const gasto = (fecha, detalle, monto) => ({ fecha, hora: "", monto, sentido: "sale", detalle, medio: "", origen: "banco" });
  const e = operar(estadoVacio(), { accion: "agregar", nuevos: [
    gasto("2026-11-08", "NETFLIX", 38900), gasto("2026-12-08", "NETFLIX", 44900),
    gasto("2026-11-02", "GIMNASIO", 89000), gasto("2026-12-02", "GIMNASIO", 89000),
    gasto("2026-11-03", "TIENDA", 10000), gasto("2026-11-09", "TIENDA", 12000), gasto("2026-12-04", "TIENDA", 30000),
  ] }, HOY).estado;
  const c = cambiosDePrecio(e, "2026-12", HOY);
  assert.deepEqual(c.cambios, [{ nombre: "NETFLIX", antes: 38900, ahora: 44900 }]);
  assert.equal(c.iguales, 1);
  assert.match(vistaCambios(e, "2026-12", HOY), /NETFLIX[\s\S]*Subió \$ 6\.000[\s\S]*De \$ 38\.900 a \$ 44\.900/);
  assert.match(vistaCambios(estadoVacio(), "2026-12", HOY), /Cuando tengas dos meses/);
});

const mov = (fecha, monto, sentido, detalle, categoria) => ({ fecha, hora: "", monto, sentido, detalle, medio: "", origen: "mano", categoria });

test("sin ingreso no sale en rojo, y con ingreso dice lo que queda libre por día", () => {
  let e = operar(estadoVacio(), { accion: "agregar", nuevos: [mov("2026-12-10", 50000, "sale", "Almuerzo", "Restaurantes")] }, HOY).estado;
  assert.match(vistaLibre(e, "2026-12", "2026-12-20"), /Llevas gastado[\s\S]*\$ 50\.000/);
  assert.doesNotMatch(vistaLibre(e, "2026-12", "2026-12-20"), /text-v2-error/);
  e = operar(e, { accion: "agregar", nuevos: [mov("2026-12-01", 1000000, "entra", "Sueldo", "Sueldo y pagos")] }, HOY).estado;
  e = operar(e, { accion: "obligacion", nombre: "Arriendo", monto: 500000, dia: 28, categoria: "Vivienda", mes: "2026-12" }, "2026-12-20").estado;
  const l = libreDe(e, "2026-12", "2026-12-20");
  assert.deepEqual([l.libre, l.dias, l.porDia], [450000, 12, 37500]);
  assert.match(vistaLibre(e, "2026-12", "2026-12-20"), /Te queda libre[\s\S]*\$ 450\.000[\s\S]*\$ 37\.500 por día/);
});

test("lo que sigue: solo lo pendiente", () => {
  const hoy = "2026-12-20";
  let e = estadoVacio();
  assert.equal(sigueDe(e, hoy), undefined);
  e = operar(e, { accion: "agregar", nuevos: [mov("2026-12-10", 50000, "sale", "Algo raro", "Otros")] }, hoy).estado;
  assert.deepEqual(sigueDe(e, hoy), { tipo: "otros", cuantos: 1 });
  e = operar(e, { accion: "obligacion", nombre: "Arriendo", monto: 500000, dia: 5, categoria: "Vivienda", mes: "2026-12" }, hoy).estado;
  assert.equal(sigueDe(e, hoy).tipo, "vencida");
  assert.match(vistaSigue(sigueDe(e, hoy)), /Lo que sigue[\s\S]*Arriendo[\s\S]*Marcar pagada/);
  e = operar(e, { accion: "pagada", id: e.obligaciones[0].id, mes: "2026-12" }, hoy).estado;
  assert.equal(sigueDe(e, hoy).tipo, "otros");
});

test("editar y deshacer un borrado, sin perder la obligación pagada ni repetir la alerta", () => {
  const texto = "Compraste COP69.880,00 en CLARO, el 22/12/2026 a las 08:00. Esta compra esta asociada a T.Cred *2222.";
  let e = operar(estadoVacio(), { accion: "agregar", nuevos: leerAlertas(texto).movimientos }, HOY).estado;
  const id = e.movimientos[0].id;
  e = operar(e, { accion: "editar", id, monto: 70000, fecha: "2026-12-23", detalle: "Internet" }, HOY).estado;
  assert.deepEqual([e.movimientos[0].monto, e.movimientos[0].fecha, e.movimientos[0].detalle], [70000, "2026-12-23", "Internet"]);
  assert.equal(operar(e, { accion: "agregar", nuevos: leerAlertas(texto).movimientos }, HOY).agregados, 0);
  e = operar(e, { accion: "obligacion", nombre: "Internet", monto: 70000, dia: 23, categoria: "Servicios", mes: "2026-12" }, HOY).estado;
  e = operar(e, { accion: "pagada", id: e.obligaciones[0].id, mes: "2026-12", mov: id }, HOY).estado;
  const antes = { mov: e.movimientos[0], ligas: ligasDe(e, id) };
  const sin = operar(e, { accion: "borrar", id }, HOY).estado;
  assert.deepEqual(sin.obligaciones[0].pagos, {});
  const vuelta = operar(sin, { accion: "restaurar", ...antes }, HOY).estado;
  assert.deepEqual(vuelta.movimientos[0], e.movimientos[0]);
  assert.deepEqual(vuelta.obligaciones[0].pagos, e.obligaciones[0].pagos);
  assert.equal(operar(vuelta, { accion: "restaurar", ...antes }, HOY).estado, vuelta);
});

test("la primera tabla es gratis una sola vez", () => {
  const nuevos = movimientosDeTabla(leerTabla("Fecha,Detalle,Valor\n2026-12-02,Tienda,30000", HOY), HOY).movimientos;
  const uno = operar(estadoVacio(), { accion: "agregar", nuevos, gratis: true }, HOY);
  assert.deepEqual([uno.agregados, uno.estado.tablaUsada], [1, true]);
  const vaciado = operar(uno.estado, { accion: "borrarTodo" }, HOY).estado;
  assert.equal(vaciado.tablaUsada, true);
  assert.equal(operar(vaciado, { accion: "agregar", nuevos, gratis: true }, HOY).agregados, 0);
  assert.equal(operar(vaciado, { accion: "agregar", nuevos }, HOY).agregados, 1);
});

test("lo anotado sin cuenta pasa a la cuenta sin repetirse", () => {
  let local = operar(estadoVacio(), { accion: "agregar", nuevos: [mov("2026-12-10", 50000, "sale", "Almuerzo", "Restaurantes")] }, HOY).estado;
  local = operar(local, { accion: "obligacion", nombre: "Arriendo", monto: 500000, dia: 5, categoria: "Vivienda", mes: "2026-12" }, HOY).estado;
  local = operar(local, { accion: "pagada", id: local.obligaciones[0].id, mes: "2026-12" }, HOY).estado;
  const uno = operar(estadoVacio(), { accion: "importar", estado: local }, HOY);
  assert.deepEqual([uno.agregados, uno.estado.movimientos.length, uno.estado.obligaciones.length], [2, 2, 1]);
  const pago = uno.estado.obligaciones[0].pagos["2026-12"];
  assert.ok(uno.estado.movimientos.some((m) => m.id === pago.mov));
  const dos = operar(uno.estado, { accion: "importar", estado: local }, HOY);
  assert.deepEqual([dos.agregados, dos.estado.movimientos.length, dos.estado.obligaciones.length], [0, 2, 1]);
  assert.equal(operar(estadoVacio(), { accion: "importar", estado: { movimientos: [{ monto: -1 }], topes: { Nada: 5 } } }, HOY).agregados, 0);
});

test("lee lo dictado, escrito o pegado sin inventar", () => {
  const hoy = "2026-12-29";
  const g = leerGastos("Almuerzo 18 mil, gasolina 60.000 y ayer mercado 230.000. Me pagaron 2 millones y medio", hoy);
  assert.deepEqual(g.map((x) => [x.detalle, x.monto, x.sentido, x.fecha]), [
    ["Almuerzo", 18000, "sale", hoy], ["Gasolina", 60000, "sale", hoy], ["Mercado", 230000, "sale", "2026-12-28"], ["Ingreso", 2500000, "entra", hoy],
  ]);
  assert.deepEqual(leerGastos("Gasté 20 mil en taxi", hoy).map((x) => [x.detalle, x.monto]), [["Taxi", 20000]]);
  assert.deepEqual(leerGastos("yuca 5 mil", hoy).map((x) => x.detalle), ["Yuca"]);
  assert.deepEqual(leerGastos("no hay valores aquí", hoy), []);
  assert.deepEqual(leerObligaciones("Arriendo 1.200.000 el 5 y internet 90 mil el 15, tarjeta de crédito millón y medio el día 20").map((f) => [f.nombre, f.monto, f.dia, f.categoria]), [
    ["Arriendo", 1200000, 5, "Vivienda"], ["Internet", 90000, 15, "Servicios"], ["Tarjeta de crédito", 1500000, 20, "Pago de tarjeta"],
  ]);
  assert.ok(esTabla("Fecha\tDetalle\tValor\n2026-12-02\tTienda\t30000", hoy));
  assert.ok(!esTabla("Almuerzo 18 mil, taxi 9 mil\nMercado 50 mil, gas 30 mil", hoy));
});

test("la e antes de i separa como la y", () => {
  assert.deepEqual(leerObligaciones("Arriendo 1.200.000 el 5, energía 160 mil el 18 e internet 90 mil el 15").map((f) => [f.nombre, f.monto, f.dia]), [
    ["Arriendo", 1_200_000, 5], ["Energía", 160_000, 18], ["Internet", 90_000, 15],
  ]);
  assert.deepEqual(leerObligaciones("Agua e higiene 50 mil").map((f) => [f.nombre, f.monto]), [["Agua e higiene", 50_000]]);
  assert.deepEqual(leerGastos("almuerzo 18 mil e internet 90 mil", "2026-12-29").map((g) => [g.detalle, g.monto]), [["Almuerzo", 18_000], ["Internet", 90_000]]);
  assert.deepEqual(leerGastos("20 mil en taxi e impuestos 30 mil", "2026-12-29").map((g) => g.detalle), ["Taxi", "Impuestos"]);
});

test("los cuatro tipos de obligación y lo que queda libre", () => {
  const hoy = "2026-12-20";
  let e = operar(estadoVacio(), { accion: "ingreso", monto: 4000000 }, hoy).estado;
  const nueva = (x) => { e = operar(e, { accion: "obligacion", dia: 5, mes: "2026-12", categoria: "Servicios", ...x }, hoy).estado; };
  nueva({ nombre: "Arriendo", monto: 1000000, categoria: "Vivienda" });
  nueva({ nombre: "Energía", monto: 150000, cambia: true });
  nueva({ nombre: "Cuota del carro", monto: 600000, cuotas: 3, categoria: "Pago de deuda" });
  nueva({ nombre: "SOAT", monto: 600000, cada: 12, toca: "2027-03", categoria: "Transporte" });
  nueva({ nombre: "Tarjeta de crédito", monto: 700000, categoria: "Pago de tarjeta" });
  assert.equal(e.obligaciones[2].ultima, "2027-02");
  // La tarjeta no se resta y lo anual se reparte.
  let r = repartoDe(e, "2026-12", hoy);
  assert.deepEqual([r.obligado, r.libre], [1800000, 2200000]);
  assert.deepEqual(Object.fromEntries(r.partes), { fijas: 1000000, cambian: 150000, cuotas: 600000, apartado: 50000, libre: 2200000 });
  // El gasto que paga la que cambia toma su lugar y no se cuenta dos veces, aunque el valor sea otro.
  const energia = e.obligaciones[1];
  assert.equal(obligacionDe("la energía", e.obligaciones, "2026-12")?.id, energia.id);
  e = operar(e, { accion: "gastos", items: [
    { detalle: "Energía", monto: 214000, fecha: hoy, sentido: "sale", obligacion: energia.id },
    { detalle: "Almuerzo", monto: 20000, fecha: hoy, sentido: "sale" },
  ] }, hoy).estado;
  assert.ok(e.obligaciones[1].pagos["2026-12"]);
  assert.equal(e.movimientos[0].categoria, "Servicios");
  r = repartoDe(e, "2026-12", hoy);
  assert.deepEqual([r.obligado, r.sueltos, r.libre], [1864000, 20000, 2116000]);
  // El siguiente mes la última cuota todavía pesa, el SOAT no toca pagarlo y la energía vuelve a lo aproximado.
  assert.deepEqual(obligacionesDe(e, "2027-01", "2027-01-02").filas.map((f) => f.obligacion.nombre).sort(), ["Arriendo", "Cuota del carro", "Energía", "Tarjeta de crédito"]);
  assert.ok(obligacionesDe(e, "2027-03", "2027-03-02").filas.some((f) => f.obligacion.nombre === "SOAT"));
  assert.ok(!obligacionesDe(e, "2027-03", "2027-03-02").filas.some((f) => f.obligacion.nombre === "Cuota del carro"));
  assert.match(vistaLiberar(e, "2026-12"), /Faltan 3\. Terminas en febrero 2027 y te quedan libres \$ 600\.000 al mes\./);
  assert.match(vistaApartado(e, "2026-12"), /Cada año, la próxima en marzo 2027\. Aparta \$ 50\.000 al mes\./);
  e = operar(e, { accion: "valor", id: energia.id, mes: "2027-01", monto: 171000 }, "2027-01-02").estado;
  assert.match(vistaCambian(e, "2027-01"), /Energía[\s\S]*\$ 43\.000 menos que tu promedio de \$ 214\.000/);
  assert.equal(vistaConfirmar(e, "2027-01"), "");
  assert.match(vistaConfirmar(e, "2027-02"), /Confirma este valor[\s\S]*Energía/);
  assert.match(vistaReparto(e, "2026-12", hoy), /De cada 100 pesos, 47 ya tienen dueño[\s\S]*El pago de la tarjeta no se resta/);
});

test("sin ingreso se pide ese número y lo dictado sin cuenta pasa completo", () => {
  const hoy = "2026-12-20";
  let e = operar(estadoVacio(), { accion: "obligaciones", mes: "2026-12", filas: [{ nombre: "Agua", monto: 90000, dia: 8, categoria: "Servicios", cambia: true }] }, hoy).estado;
  assert.match(vistaResultado(e, hoy), /Cuánto te entra al mes[\s\S]*data-form="ingreso"/);
  e = operar(e, { accion: "ingreso", monto: 1000000 }, hoy).estado;
  assert.match(vistaResultado(e, hoy, { guardar: "/v2/entrar" }), /De \$ 1\.000\.000 ya tienen dueño \$ 90\.000[\s\S]*Guarda tus obligaciones/);
  e = operar(e, { accion: "valor", id: e.obligaciones[0].id, mes: "2026-12", monto: 95000 }, hoy).estado;
  const cuenta = operar(estadoVacio(), { accion: "importar", estado: e }, hoy).estado;
  assert.deepEqual([cuenta.ingreso, cuenta.obligaciones[0].cambia, cuenta.obligaciones[0].valores["2026-12"]], [1000000, true, 95000]);
});
