// Eventos del embudo (24 dic 2026): paso visto, registro iniciado, registro con UTM y paso, compra confirmada e internos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { datosDePaso } from "../src/lib/paso-info.ts";
import { visita } from "../src/lib/visita.ts";
import { cuerpoDeEvento } from "../src/lib/medicion.ts";
import { compraRegistrada, medirCompra, montoDe } from "../src/lib/pagos/medir-compra.ts";
import { escucharRegistro } from "../src/scripts/registro-iniciado.js";

test("cada paso dice su camino, su número en pantalla y si es de pago", () => {
  assert.deepEqual(datosDePaso("/camino/que-no-te-enganen/paso-2"), { camino: "que-no-te-enganen", paso: 2, premium: false });
  assert.deepEqual(datosDePaso("/recursos/presentaciones-con-ia"), { camino: "presentaciones", paso: 1, premium: false });
  assert.deepEqual(datosDePaso("/camino/presentaciones/paso-3/"), { camino: "presentaciones", paso: 3, premium: false });
  assert.deepEqual(datosDePaso("/ruta-product/paso-1"), { camino: "product-management", paso: 2, premium: false });
  assert.deepEqual(datosDePaso("/ruta-claude/paso-5"), { camino: "claude", paso: 5, premium: true });
  assert.deepEqual(datosDePaso("/ruta-evidencia/paso-2"), { camino: "evidencia", paso: 2, premium: true });
  assert.equal(datosDePaso("/ruta-web/paso-6").premium, true);
  for (const p of ["/", "/recursos", "/camino/carrera-profesional", "/camino/no-existe/paso-1", "/ruta-claude/kit", "/v2/entrar", ""]) {
    assert.equal(datosDePaso(p), undefined, p);
  }
});

test("los eventos del servidor no quedan como bot y el registro lleva UTM y paso", () => {
  const datos = { interno: true, utm_source: "correo", utm_campaign: "dic28", camino: "claude", paso: 1 };
  visita.run(datos, () => {
    const r = cuerpoDeEvento("registro_cuenta", "id-1").properties;
    assert.equal(r.$lib, "posthog-node");
    assert.equal(r.interno, true);
    assert.equal(r.utm_campaign, "dic28");
    assert.equal(r.camino, "claude");
    assert.equal(r.paso, 1);
    assert.equal(cuerpoDeEvento("canje_hecho", "id-1").properties.utm_source, undefined);
  });
  assert.equal(cuerpoDeEvento("registro_cuenta", "id-2").properties.interno, false);
});

test("el monto sale del aviso de cada proveedor", () => {
  assert.deepEqual(montoDe("polar", { data: { total_amount: 800, currency: "usd" } }), { valor: 8, moneda: "USD" });
  assert.deepEqual(montoDe("wompi", { data: { transaction: { amount_in_cents: 1600000, currency: "COP" } } }), { valor: 16000, moneda: "COP" });
  assert.deepEqual(montoDe("hotmart", {}), {});
});

test("la compra se mide una vez, sin correo, y un fallo no se propaga", async () => {
  const enviados = [];
  const antes = globalThis.fetch;
  globalThis.fetch = async (_url, o) => { enviados.push(JSON.parse(o.body)); return new Response("{}"); };
  process.env.MEDICION_FORZAR = "1";
  const evento = { tipo: "aprobada", email: "ana@ferreteria.co", transaccion: "t1", productoId: "p" };
  const base = { proveedor: "polar", evento, slug: "atajos-ia", cuerpo: { data: { total_amount: 500, currency: "usd" } }, estado: "desbloqueado", yaEstaba: false };
  const db = async () => [{ id: "u-1" }];
  try {
    await medirCompra(db, base);
    await medirCompra(db, { ...base, yaEstaba: true });
    await medirCompra(db, { ...base, premium: "repetido" });
    await medirCompra(db, { ...base, estado: "devuelta-antes" });
    await medirCompra(db, { ...base, evento: { ...evento, tipo: "revertida" } });
    assert.equal(enviados.length, 1);
    assert.equal(enviados[0].event, "compra_confirmada");
    assert.equal(enviados[0].distinct_id, "u-1");
    assert.equal(enviados[0].properties.valor, 5);
    assert.ok(!JSON.stringify(enviados).includes("ana@"));
    // La renovación de Premium es una orden nueva aunque la compra ya exista.
    await medirCompra(db, { ...base, yaEstaba: true, premium: "pago-anotado" });
    assert.equal(enviados.length, 2);
    const roto = async () => { throw new Error("sin base"); };
    await medirCompra(roto, base);
    assert.equal(await compraRegistrada(roto, "polar", evento, "atajos-ia"), false);
    assert.equal(enviados.length, 2);
  } finally {
    globalThis.fetch = antes;
    delete process.env.MEDICION_FORZAR;
  }
});

test("registro iniciado: Google o correo enviado, una vez cada uno", () => {
  const escuchas = {};
  const avisos = [];
  escucharRegistro({ addEventListener: (t, f) => { escuchas[t] = f; } }, (m) => avisos.push(m));
  const google = { target: { closest: (s) => s.includes("__google") } };
  escuchas.click({ target: { closest: () => null } });
  escuchas.click(google);
  escuchas.click(google);
  escuchas.submit({ target: { querySelector: () => ({ value: "" }) } });
  escuchas.submit({ target: { querySelector: () => null } });
  escuchas.submit({ target: { querySelector: () => ({ value: "alguien@correo.co" }) } });
  assert.deepEqual(avisos, ["google", "correo"]);
});
