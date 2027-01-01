// Hagámoslo juntos (1 ene 2027, Notion, Product · Qué falta para lanzar LuciRMe). La página vive en /comunidad.
// Los pedidos de qué aprender van al registro de formularios (db/032). Compartidos, votos y propuestas van en db/049.
// Los números salen solos de la web y no se escriben a mano. Sin imports de servidor, para poder probarlo solo.
import type { Db } from "./cuenta-datos.ts";
import { EJEMPLOS_RETO } from "./ideas.ts";

export const RUTA_JUNTOS = "/comunidad";
export const FORMULARIO_PEDIDO = "juntos-pedido";
export const LARGO_PEDIDO = 200;
export const LARGO_PROPUESTA = 60;
export const MENSAJE_JUNTOS = "Aquí aprendes IA gratis y pides lo que quieres aprender. Te puede servir.";
export const COOKIE_JUNTOS = "lucirme_juntos";
/** Desde cuántos se muestra el número. Antes sale la opción o el proyecto sin cifra. */
export const MINIMO_VOTOS = 5;
export const MINIMO_VISTAS = 10;

/** Categorías y no marcas, para no dar a entender alianzas que no existen. */
export const OPCIONES: Record<string, string> = {
  cursos: "Cursos",
  sesion: "Una sesión conmigo",
  herramientas: "Herramientas de IA",
  libros: "Libros",
  mercado: "Mercado",
  cafe: "Café",
  cine: "Cine",
};

export interface Proyecto { slug: string; nombre: string; ruta: string; frase: string }
/** Lo construido: la misma lista de /proyectos/reto. */
export const PROYECTOS: Proyecto[] = EJEMPLOS_RETO.map((p) => ({ slug: p.ruta.slice(1), ...p }));
/** Direcciones que suman a las vistas de un proyecto. Las tarjetas de mamá y papá son dos páginas. */
export const direccionesDe = (ruta: string) => (ruta === "/dia-de-la-madre" ? [ruta, "/dia-del-padre"] : [ruta]);

const ID = /^p:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** El pedido en una sola línea y sin pasarse del largo. Vacío si no escribió nada. */
export const limpiarPedido = (v: unknown, largo = LARGO_PEDIDO): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, largo) : "";

export interface Pedido { fecha: string | Date; email: string; pedido: string }

/** Lo último que han pedido, lo más nuevo primero. */
export const leerPedidos = async (db: Db, cuantos = 100): Promise<Pedido[]> =>
  (await db`
    select e.fecha, c.email, e.detalle->>'pedido' as pedido
    from eventos_funnel e join contactos c on c.id = e.contacto_id
    where e.detalle->>'formulario' = ${FORMULARIO_PEDIDO}
    order by e.fecha desc limit ${cuantos}`) as Pedido[];

const hayTabla = async (db: Db, nombre: string) => (await db`select to_regclass(${nombre}) is not null as hay`)[0]?.hay === true;
/** Sin db/049 no salen los contadores ni los votos. */
export const hayJuntos = (db: Db) => hayTabla(db, "juntos_marcas");

export type TipoMarca = "compartio" | "proyecto" | "voto";

/** Una clave que de verdad existe para ese tipo. Los votos a una propuesta piden que esté aprobada. */
export const claveValida = async (db: Db, tipo: unknown, clave: unknown): Promise<string | undefined> => {
  const c = typeof clave === "string" ? clave : "";
  if (tipo === "compartio") return "";
  if (tipo === "proyecto") return PROYECTOS.some((p) => p.slug === c) ? c : undefined;
  if (tipo !== "voto") return undefined;
  if (Object.hasOwn(OPCIONES, c)) return c;
  if (!ID.test(c)) return undefined;
  const [f] = await db`select 1 as hay from juntos_propuestas where id = ${c.slice(2)} and estado = 'aprobada'`;
  return f ? c : undefined;
};

/** Una marca por persona, tipo y clave. Devuelve cuántas personas van. */
export const marcar = async (db: Db, tipo: TipoMarca, clave: string, persona: string, usuarioId?: string): Promise<number> => {
  await db`insert into juntos_marcas (tipo, clave, persona, usuario_id) values (${tipo}, ${clave}, ${persona}, ${usuarioId ?? null})
    on conflict do nothing`;
  const [f] = await db`select count(*)::int as n from juntos_marcas where tipo = ${tipo} and clave = ${clave}`;
  return (f?.n as number) ?? 0;
};

export interface Opcion { clave: string; texto: string; votos: number }

/** Las categorías y las propuestas aprobadas, con sus votos. */
export const leerOpciones = async (db: Db | undefined): Promise<Opcion[]> => {
  const base = Object.entries(OPCIONES).map(([clave, texto]) => ({ clave, texto, votos: 0 }));
  if (!db) return base;
  const [propuestas, votos] = await Promise.all([
    db`select id, texto from juntos_propuestas where estado = 'aprobada' order by created_at limit 30`,
    db`select clave, count(*)::int as n from juntos_marcas where tipo = 'voto' group by clave`,
  ]);
  const n = new Map(votos.map((v: any) => [v.clave as string, v.n as number]));
  return [...base, ...propuestas.map((p: any) => ({ clave: `p:${p.id}`, texto: p.texto as string, votos: 0 }))]
    .map((o) => ({ ...o, votos: n.get(o.clave) ?? 0 }));
};

export interface Cifras { compartieron: number; invitados: number; vistas: Record<string, number> }

/** Lo que llevamos. Cada cifra se lee aparte: si una tabla falta, esa queda en cero. */
export const leerCifras = async (db: Db | undefined): Promise<Cifras> => {
  const cifras: Cifras = { compartieron: 0, invitados: 0, vistas: {} };
  if (!db) return cifras;
  if (await hayJuntos(db)) {
    cifras.compartieron = ((await db`select count(*)::int as n from juntos_marcas where tipo = 'compartio'`)[0]?.n as number) ?? 0;
  }
  if (await hayTabla(db, "referidos")) {
    cifras.invitados = ((await db`select count(*)::int as n from referidos`)[0]?.n as number) ?? 0;
  }
  if (await hayTabla(db, "recursos_aperturas")) {
    const filas = await db`select recurso, sum(n)::int as n from recursos_aperturas group by recurso`;
    const n = new Map(filas.map((f: any) => [f.recurso as string, f.n as number]));
    for (const p of PROYECTOS) cifras.vistas[p.slug] = direccionesDe(p.ruta).reduce((s, r) => s + (n.get(r) ?? 0), 0);
  }
  return cifras;
};

export interface LoTuyo { pedidos: string[]; votos: string[]; propuestas: string[]; proyectos: string[]; compartio: boolean; invitados: number; empezaron: number }

/** Lo que ha puesto la persona con cuenta. */
export const leerLoTuyo = async (db: Db, usuarioId: string, email: string): Promise<LoTuyo> => {
  const lo: LoTuyo = { pedidos: [], votos: [], propuestas: [], proyectos: [], compartio: false, invitados: 0, empezaron: 0 };
  if (await hayTabla(db, "eventos_funnel")) {
    lo.pedidos = (await db`
      select e.detalle->>'pedido' as pedido from eventos_funnel e join contactos c on c.id = e.contacto_id
      where e.detalle->>'formulario' = ${FORMULARIO_PEDIDO} and c.email = ${email.toLowerCase()}
      order by e.fecha desc limit 5`).map((f: any) => f.pedido as string);
  }
  if (await hayJuntos(db)) {
    const marcas = await db`select tipo, clave from juntos_marcas where usuario_id = ${usuarioId} order by dia`;
    const opciones = await leerOpciones(db);
    for (const m of marcas as any[]) {
      if (m.tipo === "compartio") lo.compartio = true;
      else if (m.tipo === "voto") lo.votos.push(opciones.find((o) => o.clave === m.clave)?.texto ?? "");
      else lo.proyectos.push(PROYECTOS.find((p) => p.slug === m.clave)?.nombre ?? "");
    }
    lo.votos = lo.votos.filter(Boolean);
    lo.proyectos = lo.proyectos.filter(Boolean);
    lo.propuestas = (await db`select texto from juntos_propuestas where usuario_id = ${usuarioId} order by created_at desc limit 5`)
      .map((f: any) => f.texto as string);
  }
  if (await hayTabla(db, "referidos")) {
    const [f] = await db`
      select count(*)::int as invitados,
        count(*) filter (where exists (select 1 from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso'))::int as empezaron
      from referidos r where r.aliado_id = ${usuarioId}`;
    lo.invitados = (f?.invitados as number) ?? 0;
    lo.empezaron = (f?.empezaron as number) ?? 0;
  }
  return lo;
};

export interface Propuesta { id: string; texto: string; estado: "nueva" | "aprobada" | "oculta" }

export const leerPropuestas = async (db: Db): Promise<Propuesta[]> =>
  (await hayTabla(db, "juntos_propuestas"))
    ? ((await db`select id, texto, estado from juntos_propuestas order by (estado = 'nueva') desc, created_at desc limit 100`) as Propuesta[])
    : [];

export const proponer = async (db: Db, usuarioId: string, texto: string) =>
  db`insert into juntos_propuestas (usuario_id, texto) values (${usuarioId}, ${texto}) on conflict do nothing`;

export const revisarPropuesta = async (db: Db, id: string, estado: "aprobada" | "oculta") => {
  if (ID.test(`p:${id}`)) await db`update juntos_propuestas set estado = ${estado} where id = ${id}`;
};
