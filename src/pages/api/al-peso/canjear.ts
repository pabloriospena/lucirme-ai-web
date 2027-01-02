// Canjear un mes de Al Peso con puntos desde el tablero. Vuelve al tablero con el resultado.
import type { APIRoute } from "astro";
import { canjearMesAlPeso, PUNTOS_MES_ALPESO } from "../../../lib/alpeso/canje.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

const VOLVER = "/al-peso/tablero";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(VOLVER)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${VOLVER}?canje=error`, 303);
  const vistosTexto = String((await request.formData()).get("vistos") ?? "");
  if (!/^\d{1,4}$/.test(vistosTexto)) return redirect(`${VOLVER}?canje=error`, 303);
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    const r = await canjearMesAlPeso(sql(), { id, clerkUserId: persona.clerkUserId }, Number(vistosTexto));
    if (r === "canjeado") await capturar("suscripcion_canjeada", id, { producto: "alpeso", meses: 1, puntos: PUNTOS_MES_ALPESO }, persona.email);
    return redirect(`${VOLVER}?canje=${r}`, 303);
  } catch (e) {
    console.warn("[al-peso] No se pudo canjear con Luquitas", e);
    return redirect(`${VOLVER}?canje=error`, 303);
  }
};
