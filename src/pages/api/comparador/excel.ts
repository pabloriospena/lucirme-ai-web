// Descarga en Excel de un comparativo ya abierto, solo para quien lo creó.
import type { APIRoute } from "astro";
import * as XLSX from "xlsx";
import { hayAutoservicio, leerResultado } from "../../../lib/autoservicio/resultados.ts";
import type { Comparativo } from "../../../lib/comparador/comparativo.ts";
import { libroDe } from "../../../lib/comparador/excel.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

const no = (status: number) => new Response("No encontramos ese comparativo.", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export const GET: APIRoute = async ({ locals, url }) => {
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona || !hayBaseDeDatos()) return no(401);
  const db = sql();
  if (!(await hayAutoservicio(db))) return no(404);
  const fila = await leerResultado(db, await usuarioId(persona), "comparativo", url.searchParams.get("c") ?? "");
  if (!fila?.desbloqueado_por) return no(404);
  return new Response(XLSX.write(libroDe(fila.resultado as Comparativo), { type: "buffer", bookType: "xlsx" }), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="comparativo.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
};
