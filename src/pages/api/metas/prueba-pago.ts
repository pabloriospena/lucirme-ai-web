// SOLO PRUEBA. Vive en la rama prueba-wompi y nunca se une a main. Recorre el pago de Metas con el sandbox de Wompi en
// la vista previa, donde no se puede entrar con cuenta. Usa una cuenta inventada y las mismas funciones del cobro real.
// No hace nada si no es vista previa, si las llaves no son de prueba o si la base no es la de vista previa.
import { createHash } from "node:crypto";
import type { APIRoute } from "astro";
import { sql } from "../../../lib/db.ts";
import { urlCobroMetas, verificarPagoMetas } from "../../../lib/metas/cobro.ts";
import { activarBorradores, guardarBorradores, leerEstado } from "../../../lib/metas/datos.ts";
import { hoyColombia } from "../../../lib/metas/hoy.ts";

export const prerender = false;

const RUTA = "/api/metas/prueba-pago";
const BASE_DE_PRUEBA = "78e840e1d021e18c47666a441acf503290621e1a35764d2e511f2e57c2aa4986";
const CLERK = "prueba_wompi";
const CORREO = "prueba@lucirme.test";

const env = (n: string) => (process.env[n] || "").trim();
const baseEsDePrueba = () => {
  try {
    const equipo = new URL(env("DATABASE_URL")).hostname.split(".")[0].replace(/-pooler$/, "");
    return createHash("sha256").update(equipo).digest("hex") === BASE_DE_PRUEBA;
  } catch { return false; }
};
const llavesDePrueba = () => env("WOMPI_LLAVE_PUBLICA").startsWith("pub_test_") && env("WOMPI_SECRETO_INTEGRIDAD").startsWith("test_integrity_");

const pagina = (...partes: string[]) => new Response(
  `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Prueba de pago</title>
<body style="font:18px/1.5 system-ui;max-width:480px;margin:0 auto;padding:24px"><h1>Prueba de pago, sin plata real</h1>${partes.join("")}</body></html>`,
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
const boton = (href: string, texto: string) =>
  `<p><a href="${href}" style="display:block;background:#0F3D3A;color:#fff;border-radius:99px;padding:16px;text-align:center;text-decoration:none">${texto}</a></p>`;

const cuentaDePrueba = async () => (await sql()`insert into usuarios (clerk_user_id, email) values (${CLERK}, ${CORREO})
  on conflict (clerk_user_id) do update set email = excluded.email returning id`)[0].id as string;

export const GET: APIRoute = async ({ url, redirect }) => {
  if (env("VERCEL_ENV") !== "preview") return new Response("No existe", { status: 404 });
  if (!baseEsDePrueba()) return pagina("<p>La base no es la de vista previa. No se guardó nada.</p>");
  if (!llavesDePrueba()) return pagina("<p>Base de vista previa, bien. Faltan las llaves de prueba de Wompi.</p>");

  const modo = url.searchParams.get("pagar");
  if (modo === "codigo" || modo === "normal") {
    const id = await cuentaDePrueba();
    // Cada intento empieza de cero, sin plan y con una meta armada sin pagar.
    await sql()`delete from metas_miembros where usuario_id = ${id}`;
    await sql()`delete from metas_items where usuario_id = ${id}`;
    await guardarBorradores(sql(), id, [{ tipo: "leer", titulo: "Meta de prueba", meta: 12, porSemana: 0, dias: [1], hora: "070000" }]);
    const destino = urlCobroMetas({ plan: "personal", regalo: false, usuarioId: id, email: CORREO, volver: new URL(RUTA, url.origin).href, codigo: modo === "codigo" });
    return destino ? redirect(destino) : pagina("<p>El cobro no se pudo armar. El código puede haber vencido.</p>");
  }

  const transaccion = url.searchParams.get("id");
  if (transaccion) {
    const id = await cuentaDePrueba();
    const r = await verificarPagoMetas(sql(), transaccion);
    if (r.usuarioId !== id || (r.estado !== "aplicado" && r.estado !== "repetido")) {
      return pagina(`<p>El pago no quedó aplicado. Estado: ${r.estado}.</p>`, boton(url.pathname + url.search, "Revisar otra vez"), boton(RUTA, "Volver"));
    }
    await activarBorradores(sql(), id, hoyColombia());
    const e = await leerEstado(sql(), id, hoyColombia());
    const [pase] = await sql()`select p.centavos from metas_miembros x join metas_pases p on p.id = x.pase_id where x.usuario_id = ${id}`;
    return pagina(`<p><b>Pago aprobado y aplicado.</b></p>
<p>Cobrado: ${Number(pase?.centavos ?? 0) / 100} COP.</p>
<p>Plan: ${e.plan?.id ?? "ninguno"}.</p>
<p>Metas guardadas: ${e.items.length}.</p>`, boton(RUTA, "Probar otra vez"));
  }

  return pagina("<p>Se paga en el sandbox de Wompi. No sale plata.</p>",
    boton(`${RUTA}?pagar=codigo`, "Pagar con METAS50, 14.950 COP"),
    boton(`${RUTA}?pagar=normal`, "Pagar sin código, 29.900 COP"));
};
