// Aviso por correo de una solicitud de patrocinio: solo lo mínimo, nunca en vista previa y sin romper el formulario.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisarSolicitud } from "../src/lib/aviso-solicitud.ts";

test("avisa con lo mínimo y aguanta los fallos", async () => {
  const antes = { ...process.env };
  const enviados = [];
  const pedir = async (url, o) => (enviados.push([url, JSON.parse(o.body)]), { ok: true });
  const solicitud = { clase: "camino", marca: "Café Ruiz", detalle: "Tus cifras.", correo: "marta@cafe.co" };
  try {
    delete process.env.SOLICITUDES_WEBHOOK_URL;
    delete process.env.VERCEL_ENV;
    assert.equal(await avisarSolicitud(solicitud, pedir), false, "sin la variable no se envía");
    process.env.SOLICITUDES_WEBHOOK_URL = "https://hook.example/abc";
    process.env.VERCEL_ENV = "preview";
    assert.equal(await avisarSolicitud(solicitud, pedir), false, "en vista previa no se envía");
    assert.equal(enviados.length, 0);
    process.env.VERCEL_ENV = "production";
    assert.equal(await avisarSolicitud(solicitud, pedir), true);
    assert.deepEqual(enviados[0][1], {
      tipo: "solicitud_patrocinio", clase: "camino", marca: "Café Ruiz", detalle: "Tus cifras.", panel: "https://lucirme.com/equipo/patrocinios",
    });
    assert.equal(await avisarSolicitud(solicitud, async () => { throw new Error("sin red"); }), false);
    assert.equal(await avisarSolicitud(solicitud, async () => ({ ok: false, status: 500 })), false);
  } finally {
    process.env = antes;
  }
});

test("Los primeros 10 y la Convocatoria llevan a su parte del panel y sin contactos", async () => {
  const antes = { ...process.env };
  const enviados = [];
  const pedir = async (url, o) => (enviados.push(JSON.parse(o.body)), { ok: true });
  try {
    process.env.SOLICITUDES_WEBHOOK_URL = "https://hook.example/abc";
    process.env.VERCEL_ENV = "production";
    for (const clase of ["impulsor", "convocatoria"]) {
      assert.equal(await avisarSolicitud({ clase, marca: "Café Ruiz", detalle: "Detalle.", asunto: "Asunto", titular: "Titular.", correo: "marta@cafe.co" }, pedir), true);
    }
    assert.deepEqual(enviados.map((e) => [e.tipo, e.clase, e.panel]), [
      ["solicitud_patrocinio", "impulsor", "https://lucirme.com/sesiones/admin#impulsores"],
      ["solicitud_patrocinio", "convocatoria", "https://lucirme.com/sesiones/admin#convocatoria"],
    ]);
    assert.doesNotMatch(JSON.stringify(enviados), /marta@cafe.co/);
  } finally {
    process.env = antes;
  }
});
