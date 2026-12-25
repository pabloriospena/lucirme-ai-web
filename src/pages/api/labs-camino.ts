// Guarda la ficha de evidencia de un laboratorio de camino. Pide cuenta y Premium, o que su equipo lo incluya.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { frenarAbuso } from "../../lib/ia.ts";
import { esPremium } from "../../lib/sesiones.ts";
import { abreMiEquipo } from "../../lib/acceso-equipo.ts";
import { patrocinioDe } from "../../lib/patrocinio-vista.ts";
import { enVistaPrevia } from "../../data/en-venta.ts";
import { labCaminoVisible } from "../../data/labs-camino.ts";
import { guardarFicha, laboratoriosHechos, leerFicha, leerLabCamino } from "../../lib/labs-camino.ts";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
  const freno = await frenarAbuso(request, "laboratorios");
  if (freno) return freno;
  const cuerpo = await request.json().catch(() => ({}));
  const camino = String(cuerpo.camino ?? "");
  if (!labCaminoVisible(camino)) return json({ error: "no-disponible" }, 404);
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return json({ error: "sin-sesion" }, 401);
  const db = sql();
  const uid = await usuarioId(persona);
  if (!enVistaPrevia() && !(await esPremium(db, uid)) && !(await abreMiEquipo(db, locals, camino)) && !(await patrocinioDe(camino))?.activo) return json({ error: "bloqueado" }, 403);
  const lab = await leerLabCamino(db, camino);
  if (!lab) return json({ error: "no-disponible" }, 404);
  const ficha = leerFicha(cuerpo.ficha);
  if (!ficha) return json({ error: "vacia" }, 400);
  await guardarFicha(db, uid, camino, lab.titulo, ficha);
  return json({ guardado: true, llevas: await laboratoriosHechos(db, uid) });
};
