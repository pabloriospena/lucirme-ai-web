// Acciones de las sugerencias con progreso (Plan con IA, cortes 3 y 4, 19 dic 2026): Agregar a mi plan, Ahora no con
// motivo, La usé, la etapa de un conector y Quitar (POST), y Abrir (GET, que anota que se abrió y lleva a la pieza).
// Personas: solo la cuenta dueña. Teams: solo el Administrador del equipo con el acceso vigente. Lo ajeno responde
// igual que lo inexistente. Vuelve siempre a una página de la web, nunca a otra dirección.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { idClerk, RUTA_ENTRAR, RUTA_MI_CUENTA } from "../../lib/cuenta-v2.ts";
import { personaPortal } from "../../lib/portal-sesion.ts";
import { accesoEquipo, iniciarProyecto } from "../../lib/equipos.ts";
import { actuar, catalogoPersonas, direccionDe, slugDe, usuarioDe, type Accion, type EspacioSugerencia } from "../../lib/sugerencias.ts";
import { capturar, capturarTeams } from "../../lib/medicion.ts";
import { catalogoCompleto, CATALOGO } from "../../data/catalogo.ts";

const local = (v: unknown, defecto: string) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") ? s : defecto;
};

type Dueno = { espacio: EspacioSugerencia; id: string; correo?: string; persona?: { email: string }; volver: string };

// Quién es el dueño de lo que se toca. undefined si no tiene sesión o no tiene permiso.
const dueno = async (locals: any, espacio: unknown, equipo: unknown): Promise<Dueno | "entrar" | undefined> => {
  if (!hayBaseDeDatos()) return undefined;
  const db = sql();
  if (espacio === "empresas") {
    const p = await personaPortal(locals);
    if (!p) return "entrar";
    if (typeof equipo !== "string") return undefined;
    const a = await accesoEquipo(db, p, equipo);
    if (!a || a.rol !== "lider" || a.vencido) return undefined;
    return { espacio: "empresas", id: a.id, correo: p.email, persona: p, volver: `/equipo/${a.id}#para-seguir` };
  }
  const clerk = idClerk(locals);
  if (!clerk) return "entrar";
  const id = await usuarioDe(db, clerk);
  if (!id) return undefined;
  const u = await locals.currentUser?.().catch?.(() => undefined);
  return { espacio: "personas", id, correo: u?.primaryEmailAddress?.emailAddress, volver: `${RUTA_MI_CUENTA}#para-seguir` };
};

const EVENTO: Partial<Record<Accion, "sugerencia_agregada" | "sugerencia_descartada" | "sugerencia_avance">> = {
  agregar: "sugerencia_agregada", descartar: "sugerencia_descartada", abrir: "sugerencia_avance", usada: "sugerencia_avance", etapa: "sugerencia_avance",
};

const medir = async (d: Dueno, accion: Accion, pieza: string, extra: Record<string, unknown> = {}) => {
  const evento = EVENTO[accion];
  if (!evento) return;
  const props = { pieza, tipo: pieza.split(":")[0], accion, ...extra };
  if (d.espacio === "empresas") await capturarTeams(evento, d.id, props, d.correo);
  else await capturar(evento, d.id, { producto: "personas", ...props }, d.correo);
};

export const POST: APIRoute = async ({ locals, request, redirect }) => {
  const f = await request.formData();
  const espacio = f.get("espacio"), equipo = f.get("equipo");
  const d = await dueno(locals, espacio, equipo).catch(() => undefined);
  if (d === "entrar") return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(RUTA_MI_CUENTA)}`, 303);
  const volverPedido = local(f.get("volver"), "");
  if (!d) return redirect(`${volverPedido || RUTA_MI_CUENTA}${volverPedido.includes("?") ? "&" : "?"}sugerencia=error`, 303);
  const volver = volverPedido || d.volver;
  const accion = String(f.get("accion")) as Accion;
  const motivo = f.get("motivo");
  try {
    const r = await actuar(sql(), d.espacio, d.id, f.get("id"), accion, motivo);
    if (!r) throw new Error("sin cambio");
    // Agregar un proyecto guiado a su plan lo inicia en el equipo, como el botón de la biblioteca.
    if (accion === "agregar" && d.espacio === "empresas" && r.pieza_id.startsWith("proyecto-guiado:") && d.persona) {
      await iniciarProyecto(sql(), d.persona, d.id, slugDe(r.pieza_id));
    }
    await medir(d, accion, r.pieza_id, accion === "descartar" ? { motivo } : accion === "etapa" ? { etapa: r.etapa } : {});
  } catch (e) {
    console.warn("No se pudo cambiar la sugerencia", e);
    const [ruta, ancla = ""] = volver.split("#");
    return redirect(`${ruta}${ruta!.includes("?") ? "&" : "?"}sugerencia=error${ancla ? `#${ancla}` : ""}`, 303);
  }
  return redirect(volver, 303);
};

// Abrir: anota que se abrió (primer tramo de guías y recursos) y lleva a la pieza. Un proyecto guiado lleva al proyecto
// dentro del equipo.
export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const d = await dueno(locals, url.searchParams.get("espacio"), url.searchParams.get("equipo")).catch(() => undefined);
  if (d === "entrar") return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(RUTA_MI_CUENTA)}`, 303);
  if (!d) return redirect(RUTA_MI_CUENTA, 303);
  const id = url.searchParams.get("id");
  try {
    const db = sql();
    const cat = d.espacio === "empresas" ? await catalogoCompleto(db).catch(() => CATALOGO) : catalogoPersonas();
    const destino = await direccionDe(db, d.espacio, d.id, id, cat);
    if (!destino) return redirect(d.volver, 303);
    const r = await actuar(db, d.espacio, d.id, id, "abrir");
    if (r) await medir(d, "abrir", r.pieza_id);
    if (r?.pieza_id.startsWith("proyecto-guiado:")) {
      const [x] = await db`select id from equipo_proyectos where equipo_id = ${d.id} and plantilla_slug = ${slugDe(r.pieza_id)}`;
      if (x) return redirect(`/equipo/${d.id}/${x.id}`, 303);
    }
    return redirect(destino, 303);
  } catch (e) {
    console.warn("No se pudo abrir la sugerencia", e);
    return redirect(d.volver, 303);
  }
};
