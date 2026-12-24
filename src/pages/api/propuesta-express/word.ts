// Descarga en Word de una propuesta abierta, con la marca de la persona. En vista previa también sin cuenta, para probar.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { hayAutoservicio, leerResultado } from "../../../lib/autoservicio/resultados.ts";
import { normalizar, SERVICIO, type Propuesta } from "../../../lib/propuesta/propuesta.ts";
import { documentoWord, normalizarMarca, type Marca } from "../../../lib/propuesta/word.ts";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
  const cuerpo = await request.json().catch(() => ({}));
  const persona = await personaDe(locals).catch(() => undefined);
  let propuesta: Propuesta | null = null;
  let marca: Marca = normalizarMarca(cuerpo.marca);
  if (persona && hayBaseDeDatos() && (await hayAutoservicio(sql()))) {
    const db = sql();
    const uid = await usuarioId(persona);
    const fila = await leerResultado(db, uid, SERVICIO, String(cuerpo.id ?? ""));
    if (!fila?.desbloqueado_por) return new Response("No disponible", { status: 403 });
    propuesta = normalizar(fila.resultado);
    const [m] = await db`select datos from servicio_marca where usuario_id = ${uid}`;
    marca = normalizarMarca(m?.datos);
  } else if (enVistaPrevia()) {
    propuesta = normalizar(cuerpo.propuesta);
  }
  if (!propuesta) return new Response("No disponible", { status: 403 });
  const archivo = await documentoWord(propuesta, marca);
  return new Response(new Uint8Array(archivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="propuesta.docx"',
      "Cache-Control": "no-store",
    },
  });
};
