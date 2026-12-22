// LuciRMe Descubre: enviar una vez, filtros que congelan, cupo, corrección, canje con mínimo de invitados y revocación.
// Contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { canjear, faltan, leerSaldo, minimoInvitacion, repartir, SIN_SALDO } from "../src/lib/puntos.ts";
import { enlaceDeProyecto } from "../src/data/pruebas.ts";
import { lugarDeEntrada, propsDeMedicion } from "../src/lib/pruebas-medicion.ts";
import { quitarDeAvisos, sincronizarAviso } from "../src/lib/mailerlite-pruebas.ts";
import { idDeMedicion } from "../src/lib/identidad.ts";
import { pendientes, resolver } from "../src/lib/atipicos.ts";
import { canjearMesPremium } from "../src/lib/premium-puntos.ts";
import { borrarDatosDeCuenta, exportarDatos } from "../src/lib/cuenta-datos.ts";
import * as P from "../src/lib/pruebas.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/030_pruebas.sql", "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const letras = (k) => { let t = ""; k += 27; while (k > 0) { t = String.fromCharCode(97 + (k % 26)) + t; k = Math.floor(k / 26); } return t; };
  const usuario = async (clerkUserId) => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${`${letras(n++)}@correo.co`}) returning id`)[0].id,
  });
  const invitar = async (aliado, cuantos) => {
    for (let i = 0; i < cuantos; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_i${n}`);
      await db`update usuarios set created_at = now() - interval '20 days' where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - interval '20 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, now() - interval '9 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'prompt:1', 'prompt', null, current_date, 5, now() - interval '8 days')`;
    }
  };
  const proyecto = async (extra = {}) => {
    const campos = {
      nombre: "Agenda " + n++, linea: "Arma agendas.", enlace: "https://ejemplo.co/agenda", pasos: "Pega tus notas.", minutos: "5", cupo: "30",
      estado: "abierto", tipo: "tuyo", ...extra,
    };
    const r = await P.guardarPrueba(db, new Map(Object.entries(campos)));
    assert.equal(r.ok, true, r.error);
    return (await P.listarPruebas(db)).find((p) => p.id === r.id);
  };
  const respuestas = (quien, extra = {}) => {
    const t = (x) => `${x} contado por ${quien} con suficiente detalle para que pase el mínimo de largo.`;
    return { paraQue: t("Para qué"), logrado: "a-medias", freno: t("El freno"), esperabas: t("Lo esperado"), afecta: "poco", cinco: t("El cinco"), propias: [], ...extra };
  };
  // Toca Probar hace 5 minutos y envía.
  const probar = async (prueba, u, r = respuestas(u.clerkUserId), extra = {}) => {
    await P.empezar(db, prueba.id, u.id, "La última vez fue el lunes y lo hice a mano en una hoja de cálculo.");
    await db`update prueba_inicios set empezada_at = now() - interval '5 minutes' where prueba_id = ${prueba.id} and usuario_id = ${u.id}`;
    return P.enviar(db, { prueba, usuarioId: u.id, nombre: u.clerkUserId, respuestas: r, nota: 4, ...extra });
  };
  return { db, usuario, invitar, proyecto, probar, respuestas };
};

test("una respuesta buena da 100 puntos una sola vez", async () => {
  const { db, usuario, proyecto, probar } = await base();
  const ana = await usuario("ana");
  const p = await proyecto();
  assert.equal(await probar(p, ana), "ganados");
  assert.equal(await probar(p, ana), "ya-enviada");
  const s = await leerSaldo(db, "ana");
  assert.deepEqual([s.pruebas, s.total, s.invitacion], [100, 100, 0]);
  assert.equal((await P.listarPruebas(db))[0].tomados, 1);
});

test("sin tocar Probar no se envía, y lo cerrado o vencido no recibe respuestas", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const ana = await usuario("ana");
  const p = await proyecto();
  assert.equal(await P.enviar(db, { prueba: p, usuarioId: ana.id, nombre: "", respuestas: respuestas("ana"), nota: 4 }), "sin-empezar");
  assert.equal(await probar(await proyecto({ estado: "cerrado" }), ana), "cerrada");
  assert.equal(await probar(await proyecto({ cierra: "2020-01-01" }), ana), "cerrada");
});

test("los cupos con puntos no se pasan, y después se responde sin puntos", async () => {
  const { db, usuario, proyecto, probar } = await base();
  const p = await proyecto({ cupo: "1" });
  assert.equal(await probar(p, await usuario("ana")), "ganados");
  const luz = await usuario("luz");
  assert.equal(await probar(p, luz), "sin-cupo");
  assert.equal((await leerSaldo(db, "luz")).total, 0);
  assert.equal((await P.listarPruebas(db))[0].tomados, 1);
  // La respuesta queda guardada, con cero puntos, y no se puede repetir.
  assert.equal((await P.leerMia(db, p.id, luz.id)).respuesta.puntos, 0);
  assert.equal(await probar(p, luz), "ya-enviada");
});

test("se congela lo enviado muy rápido, el texto repetido y el copiado de otra cuenta, y Pablo decide", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const rapida = await usuario("rapida");
  const p = await proyecto();
  await P.empezar(db, p.id, rapida.id, "antes");
  assert.equal(await P.enviar(db, { prueba: p, usuarioId: rapida.id, nombre: "", respuestas: respuestas("rapida"), nota: 5 }), "en-revision");
  const repetida = await usuario("repetida");
  const mismo = "Siempre el mismo texto largo pegado en todas las preguntas del formulario.";
  assert.equal(await probar(p, repetida, respuestas("repetida", { paraQue: mismo, freno: mismo })), "en-revision");
  const ana = await usuario("ana");
  assert.equal(await probar(p, ana), "ganados");
  const copia = await usuario("copia");
  assert.equal(await probar(p, copia, respuestas("ana")), "en-revision");
  // La original también queda en revisión.
  assert.equal((await leerSaldo(db, "ana")).total, 0);
  assert.equal((await leerSaldo(db, "ana")).congelados, 100);
  const lista = await pendientes(db);
  assert.equal(lista.length, 4);
  assert.ok(lista.every((x) => x.puntos === 100 && x.origen === "prueba"));
  const deAna = lista.find((x) => x.usuarioId === ana.id);
  await resolver(db, deAna.id, "liberar");
  assert.equal((await leerSaldo(db, "ana")).total, 100);
  const deCopia = lista.find((x) => x.usuarioId === copia.id);
  await resolver(db, deCopia.id, "revocar");
  assert.equal((await leerSaldo(db, "copia")).total, 0);
  assert.equal((await P.leerMia(db, p.id, copia.id)).respuesta.estado, "anulada");
});

test("quitar puntos deja corregir una sola vez", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const ana = await usuario("ana");
  const p = await proyecto();
  await probar(p, ana);
  const { id } = (await P.leerMia(db, p.id, ana.id)).respuesta;
  await P.anular(db, id, "Las respuestas no hablan del proyecto.");
  assert.equal((await leerSaldo(db, "ana")).total, 0);
  assert.equal(await P.enviar(db, { prueba: p, usuarioId: ana.id, nombre: "", respuestas: respuestas("ana dos"), nota: 3 }), "ganados");
  assert.equal((await leerSaldo(db, "ana")).total, 100);
  await P.anular(db, id, "Otra vez.");
  assert.equal(await P.enviar(db, { prueba: p, usuarioId: ana.id, nombre: "", respuestas: respuestas("ana tres"), nota: 3 }), "ya-enviada");
});

test("las cuentas que administran no ganan puntos", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const jefe = await usuario("jefe");
  assert.equal(await probar(await proyecto(), jefe, respuestas("jefe"), { esAdmin: true }), "sin-puntos");
  assert.equal((await leerSaldo(db, "jefe")).total, 0);
});

test("el canje pide al menos 2 invitados para una guía y 4 para Premium", () => {
  assert.equal(minimoInvitacion(500), 200);
  assert.equal(minimoInvitacion(1200), 400);
  const s = (invitacion, pruebas) => ({ invitacion, pruebas, aprendizaje: 0, redes: 0 });
  // Solo probando no se canjea.
  assert.equal(repartir(500, s(0, 5000)), null);
  assert.equal(faltan(500, s(0, 5000)), 200);
  assert.equal(repartir(500, s(100, 5000)), null);
  assert.deepEqual(repartir(500, s(200, 300)), { invitacion: 200, pruebas: 300, aprendizaje: 0, redes: 0 });
  assert.equal(repartir(1200, s(300, 2000)), null);
  assert.deepEqual(repartir(1200, s(400, 800)), { invitacion: 400, pruebas: 800, aprendizaje: 0, redes: 0 });
  // Quien solo invita paga igual que antes.
  assert.deepEqual(repartir(1200, s(1200, 0)), { invitacion: 1200, pruebas: 0, aprendizaje: 0, redes: 0 });
});

test("canjear gasta lo de probar aparte, y quitarlo después retira el acceso", async () => {
  const { db, usuario, invitar, proyecto, probar, respuestas } = await base();
  await db`insert into contenido_pago (slug, titulo, secciones, publicado) values ('atajos-ia', 'Atajos de IA', '[]', true)`;
  const ana = await usuario("ana");
  await invitar(ana, 2);
  const ids = [];
  for (let i = 0; i < 3; i++) {
    const p = await proyecto();
    assert.equal(await probar(p, ana, respuestas(`ana proyecto ${i}`)), "ganados");
    ids.push((await P.leerMia(db, p.id, ana.id)).respuesta.id);
  }
  assert.equal(await canjear(db, ana, "atajos-ia"), "canjeado");
  const s = await leerSaldo(db, "ana");
  assert.deepEqual([s.invitacion, s.pruebas, s.total], [0, 0, 0]);
  const r = await P.anular(db, ids[0], "No probó el proyecto.");
  assert.deepEqual(r.canjesRevocados, ["atajos-ia"]);
});

test("si a quien le sobran puntos de invitar se le quita una prueba ya gastada, no pierde el acceso", async () => {
  const { db, usuario, invitar, proyecto, probar, respuestas } = await base();
  await db`insert into contenido_pago (slug, titulo, secciones, publicado) values ('atajos-ia', 'Atajos de IA', '[]', true)`;
  const ana = await usuario("ana");
  await invitar(ana, 4);
  const p = await proyecto();
  await probar(p, ana, respuestas("ana"));
  assert.equal(await canjear(db, ana, "atajos-ia"), "canjeado");
  // Gastó los 100 de probar y los 400 de invitar. Con una persona invitada más le sobran 100 de invitar.
  await invitar(ana, 1);
  const { id } = (await P.leerMia(db, p.id, ana.id)).respuesta;
  const r = await P.anular(db, id, "No probó el proyecto.");
  assert.deepEqual(r.canjesRevocados, []);
  assert.equal((await leerSaldo(db, "ana")).total, 0);
});

test("un mes de Premium con 4 invitados y 8 pruebas", async () => {
  const { db, usuario, invitar, proyecto, probar, respuestas } = await base();
  const ana = await usuario("ana");
  await invitar(ana, 4);
  for (let i = 0; i < 8; i++) await probar(await proyecto(), ana, respuestas(`ana mes ${i}`));
  const r = await canjearMesPremium(db, ana, "2026-12-22");
  assert.equal(r.resultado, "canjeado");
  assert.deepEqual([r.reparto.invitacion, r.reparto.pruebas], [400, 800]);
  assert.equal((await leerSaldo(db, "ana")).total, 0);
});

test("las preguntas piden detalle, y el freno es opcional si lo logró", () => {
  const largo = "Una respuesta con suficiente detalle para pasar el mínimo de caracteres.";
  const f = (extra) => new Map(Object.entries({ paraQue: largo, logrado: "si", freno: "", esperabas: largo, afecta: "nada", nota: "5", cinco: largo, ...extra }));
  const prueba = { preguntas: [], tipo: "tuyo", codigo: null };
  assert.equal(P.leerRespuestas(f({}), prueba).bien, true);
  assert.ok(P.leerRespuestas(f({ logrado: "no" }), prueba).errores.freno);
  assert.ok(P.leerRespuestas(f({ paraQue: "corto" }), prueba).errores.paraQue);
  assert.ok(P.leerRespuestas(f({ nota: "6" }), prueba).errores.nota);
  const marca = { preguntas: ["¿Qué usas hoy?"], tipo: "patrocinado", codigo: "ABC12" };
  assert.deepEqual(Object.keys(P.leerRespuestas(f({ codigo: "mal" }), marca).errores).sort(), ["codigo", "propia0"]);
  assert.equal(P.leerRespuestas(f({ codigo: " abc12 ", propia0: largo }), marca).bien, true);
});

test("el panel pide lo necesario según el tipo, y el promedio sale desde la quinta nota", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const malo = await P.guardarPrueba(db, new Map(Object.entries({ nombre: "x", linea: "y", enlace: "https://a.co", pasos: "uno", minutos: "5", tipo: "patrocinado" })));
  assert.equal(malo.ok, false);
  assert.equal((await P.guardarPrueba(db, new Map(Object.entries({ nombre: "x", linea: "y", enlace: "javascript:alert(1)", pasos: "uno", minutos: "5" })))).ok, false);
  const p = await proyecto();
  for (let i = 0; i < 4; i++) await probar(p, await usuario(`u${i}`), respuestas(`persona ${i}`));
  assert.equal((await P.listarPruebas(db))[0].promedio, null);
  await probar(p, await usuario("u5"), respuestas("persona cinco"));
  assert.equal((await P.listarPruebas(db))[0].promedio, 4);
  const lista = await P.respuestasDe(db, p.id);
  const texto = P.comoTexto(p, lista);
  assert.doesNotMatch(texto, /@correo\.co/);
  const informe = P.informeDeEmpresa(p, lista, 2);
  assert.match(informe, /Empezaron 7\. Enviaron 5/);
  assert.doesNotMatch(informe, /contado por/);
});

test("las respuestas salen en la descarga de datos y se borran con la cuenta", async () => {
  const { db, usuario, proyecto, probar } = await base();
  const ana = await usuario("ana");
  await probar(await proyecto(), ana);
  assert.equal((await exportarDatos(db, "ana", [])).pruebas.length, 1);
  await borrarDatosDeCuenta(db, "ana");
  assert.equal((await db`select count(*)::int as n from prueba_respuestas`)[0].n, 0);
  assert.equal((await db`select count(*)::int as n from prueba_inicios`)[0].n, 0);
});

test("el promedio y el informe cuentan las mismas respuestas, sin las de administración ni las que están en revisión", async () => {
  const { db, usuario, proyecto, probar, respuestas } = await base();
  const p = await proyecto({ cupo: "5" });
  const jefe = await usuario("jefe");
  await db`insert into portal_admins (email) select email from usuarios where id = ${jefe.id}`;
  assert.equal(await probar(p, jefe, respuestas("jefe"), { esAdmin: true, nota: 1 }), "sin-puntos");
  assert.equal((await P.listarPruebas(db))[0].tomados, 0);
  for (let i = 0; i < 5; i++) await probar(p, await usuario(`u${i}`), respuestas(`persona ${i}`));
  // Una sexta, sin cupo: cuenta en el promedio, marcada sin puntos. Y una copiada, que queda en revisión y no cuenta.
  assert.equal(await probar(p, await usuario("sexta"), respuestas("sexta"), { nota: 1 }), "sin-cupo");
  let [fila] = await P.listarPruebas(db);
  assert.deepEqual([fila.notas, fila.promedio], [6, 3.5]);
  await probar(p, await usuario("copia"), respuestas("persona 0"), { nota: 1 });
  [fila] = await P.listarPruebas(db);
  assert.deepEqual([fila.notas, fila.promedio], [5, 3.4]);
  const lista = await P.respuestasDe(db, p.id);
  assert.equal(lista.filter(P.cuentaRespuesta).length, 5);
  const informe = P.informeDeEmpresa(p, lista, await P.sinEnviar(db, p.id));
  assert.match(informe, /Empezaron 7\. Enviaron 7\. Respuestas válidas 5\./);
  assert.match(informe, /3,4/);
});

test("junto a los puntos se dice cuántas personas faltan por invitar", () => {
  const s = (invitacion, pruebas) => ({ ...SIN_SALDO, invitacion, pruebas, total: invitacion + pruebas });
  assert.equal(P.siguienteDesbloqueo(s(0, 500)).invitados, "Para ese canje te falta invitar a 2 personas.");
  assert.equal(P.siguienteDesbloqueo(s(100, 0)).invitados, "Para ese canje te falta invitar a 1 persona.");
  assert.equal(P.siguienteDesbloqueo(s(200, 0)).invitados, "");
  assert.equal(P.siguienteDesbloqueo(s(200, 1000)).invitados, "Para ese canje te falta invitar a 2 personas.");
});

test("el enlace al proyecto sale con etiquetas y el lugar de entrada se recuerda", () => {
  assert.equal(
    enlaceDeProyecto("https://ejemplo.co/app?plan=1", "agenda"),
    "https://ejemplo.co/app?plan=1&utm_source=lucirme&utm_medium=descubre&utm_campaign=agenda",
  );
  const guardadas = new Map();
  const cookies = { get: (n) => (guardadas.has(n) ? { value: guardadas.get(n) } : undefined), set: (n, v) => guardadas.set(n, v) };
  assert.equal(lugarDeEntrada(new URL("https://lucirme.com/descubre"), cookies), "directo");
  assert.equal(lugarDeEntrada(new URL("https://lucirme.com/descubre?desde=menu"), cookies), "menu");
  assert.equal(lugarDeEntrada(new URL("https://lucirme.com/descubre/agenda"), cookies), "menu");
  assert.equal(lugarDeEntrada(new URL("https://lucirme.com/descubre?desde=otra"), cookies), "menu");
  const props = propsDeMedicion({ prueba: { slug: "agenda", tipo: "tuyo" }, lugar: "menu" });
  assert.deepEqual([props.origen, props.lugar, "cuenta_nueva" in props], ["directo", "menu", false]);
});

test("la casilla de avisos solo envía a MailerLite cuando el grupo está configurado", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const llamadas = [];
  const enviar = async (url, o) => (llamadas.push([url, o]), { ok: true, status: 200, json: async () => ({ data: { id: "7" } }) });
  delete process.env.MAILERLITE_GROUP_PRUEBAS;
  assert.equal(await sincronizarAviso(db, { usuarioId: ana.id, email: "ana@correo.co" }, enviar), "sin-config");
  assert.equal(await quitarDeAvisos("ana@correo.co", enviar), "sin-config");
  assert.equal(llamadas.length, 0);
  process.env.MAILERLITE_API_KEY = "clave-de-prueba";
  process.env.MAILERLITE_GROUP_PRUEBAS = "123";
  assert.equal(await sincronizarAviso(db, { usuarioId: ana.id, email: "ana@correo.co", proyecto: "agenda" }, enviar), "enviado");
  assert.deepEqual(JSON.parse(llamadas[0][1].body), { email: "ana@correo.co", groups: ["123"], fields: { proyecto_prueba: "agenda" } });
  assert.equal(await quitarDeAvisos("ana@correo.co", enviar), "quitado");
  assert.equal(llamadas.at(-1)[1].method, "DELETE");
  delete process.env.MAILERLITE_GROUP_PRUEBAS;
  delete process.env.MAILERLITE_API_KEY;
});

test("la cuenta se identifica por su id y sin correo", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  assert.equal(await idDeMedicion(db, "ana"), ana.id);
  assert.equal(await idDeMedicion(db, "nadie"), "");
});
