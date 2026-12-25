// Panel de patrones para Pablo (Personas, corte D; Notion, Definición · Flujo y plan para personas, sección 4 y P13).
// Cuenta las respuestas del arranque: segmento, tema, IA y ritmo; qué temas se piden con qué IA; cuántas personas
// empiezan y terminan la parte gratis de su camino principal; y las tareas que les quitan tiempo, solo de quien aceptó
// la casilla. Sin correos ni nombres. Con menos de 30 personas en un grupo no se concluye nada (Reglas sección 4).
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { esGratis } from "../data/caminos.ts";
import { todosLosCaminos } from "../data/caminos-45.ts";
import { IAS, RITMOS, SEGMENTOS, TEMAS_RUTA } from "../data/ruta-personas.ts";

/** Debajo de esto, un conteo se muestra pero no se lee como patrón. */
export const MINIMO_PATRON = 30;

export interface Conteo { clave: string; texto: string; n: number }
export interface CaminoPatron { slug: string; titulo: string; conRuta: number; empezaron: number; terminaron: number }
export interface Patrones {
  rutas: number;
  porSegmento: Conteo[];
  porTema: Conteo[];
  porIa: Conteo[];
  porRitmo: Conteo[];
  /** temaPorIa[tema][ia] = personas que eligieron ese tema y usan esa IA. */
  temaPorIa: Record<string, Record<string, number>>;
  caminos: CaminoPatron[];
  tareas: { texto: string; segmento?: string; dia: string }[];
}

const contar = <T extends { clave: string; texto?: string; tema?: string }>(lista: readonly T[], valores: (string | undefined)[]) =>
  lista.map((x) => ({ clave: x.clave, texto: x.texto ?? x.tema ?? x.clave, n: valores.filter((v) => v === x.clave).length }))
    .sort((a, b) => b.n - a.n);

export const leerPatrones = async (db: Db): Promise<Patrones> => {
  const rutas = await db`select usuario_id, segmento, temas, ia, ritmo, caminos from rutas_personas`;
  const aplicados = await db`
    select p.usuario_id, p.contenido_slug from progreso p join rutas_personas r on r.usuario_id = p.usuario_id
    where p.estado = 'aplicada'`;
  const tareas = await db`
    select tarea, segmento, to_char(updated_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia
    from rutas_personas where autoriza_patrones and tarea is not null order by updated_at desc limit 500`;

  const temas = rutas.flatMap((r: any) => (r.temas ?? []) as string[]);
  const temaPorIa: Record<string, Record<string, number>> = {};
  for (const t of TEMAS_RUTA) temaPorIa[t.clave] = Object.fromEntries(IAS.map((i) => [i.clave, 0]));
  for (const r of rutas) for (const t of (r.temas ?? []) as string[]) if (temaPorIa[t] && r.ia && r.ia in temaPorIa[t]) temaPorIa[t][r.ia]++;

  const hechos = new Map<string, Set<string>>();
  for (const a of aplicados) {
    if (!hechos.has(a.usuario_id)) hechos.set(a.usuario_id, new Set());
    hechos.get(a.usuario_id)!.add(a.contenido_slug);
  }
  // Los mismos caminos y pasos gratis con que se arma la ruta (corte A), Claude y Evidencia incluidos.
  const caminos: CaminoPatron[] = todosLosCaminos().map((c) => {
    const gratis = c.pasos.filter((p) => esGratis(p) && !p.proximamente).map((p) => p.slug);
    const suyos = rutas.filter((r: any) => (r.caminos ?? [])[0] === c.slug);
    const hechosDe = (u: string) => gratis.filter((s) => hechos.get(u)?.has(s)).length;
    return {
      slug: c.slug, titulo: c.titulo, conRuta: suyos.length,
      empezaron: suyos.filter((r: any) => hechosDe(r.usuario_id) > 0).length,
      terminaron: suyos.filter((r: any) => gratis.length > 0 && hechosDe(r.usuario_id) >= gratis.length).length,
    };
  }).filter((c) => c.conRuta > 0).sort((a, b) => b.conRuta - a.conRuta);

  return {
    rutas: rutas.length,
    porSegmento: contar(SEGMENTOS, rutas.map((r: any) => r.segmento ?? undefined)),
    porTema: contar(TEMAS_RUTA, temas),
    porIa: contar(IAS, rutas.map((r: any) => r.ia ?? undefined)),
    porRitmo: contar(RITMOS, rutas.map((r: any) => r.ritmo ?? undefined)),
    temaPorIa,
    caminos,
    tareas: tareas.map((t: any) => ({ texto: t.tarea, segmento: t.segmento ?? undefined, dia: t.dia })),
  };
};

/** Porcentaje entero, solo cuando el grupo llega al mínimo. Si no, undefined: el panel muestra el conteo y no la tasa. */
export const tasa = (parte: number, total: number) => (total >= MINIMO_PATRON ? Math.round((parte / total) * 100) : undefined);

/** Datos de muestra para revisar el diseño en vista previa. No son personas reales. */
export const patronesDeMuestra = (): Patrones => {
  const ia = (c: number, g: number, cl: number, cp: number, n: number) => ({ chatgpt: c, gemini: g, claude: cl, copilot: cp, ninguna: n });
  return {
    rutas: 46,
    porSegmento: [{ clave: "empresa", texto: "Trabajo en una empresa", n: 21 }, { clave: "producto", texto: "Producto o proyectos", n: 12 }, { clave: "negocio", texto: "Tengo mi negocio", n: 9 }, { clave: "buscando", texto: "Estoy buscando trabajo o estudiando", n: 4 }],
    porTema: TEMAS_RUTA.map((t, i) => ({ clave: t.clave, texto: t.tema, n: [18, 14, 22, 5, 7, 10, 9, 4, 8][i] })).sort((a, b) => b.n - a.n),
    porIa: [{ clave: "chatgpt", texto: "ChatGPT", n: 25 }, { clave: "gemini", texto: "Gemini", n: 9 }, { clave: "claude", texto: "Claude", n: 6 }, { clave: "copilot", texto: "Copilot", n: 4 }, { clave: "ninguna", texto: "Todavía ninguna", n: 2 }],
    porRitmo: [{ clave: "1h", texto: "1 hora", n: 24 }, { clave: "15m", texto: "15 minutos", n: 15 }, { clave: "2h", texto: "Más de 2 horas", n: 7 }],
    temaPorIa: {
      presentar: ia(10, 3, 2, 2, 1), estudiar: ia(6, 5, 2, 1, 0), prompts: ia(12, 4, 3, 2, 1),
      imagenes: ia(3, 1, 0, 1, 0), carrera: ia(4, 1, 1, 0, 1), producto: ia(5, 2, 2, 1, 0),
      automatizar: ia(5, 2, 1, 1, 0), crear: ia(2, 1, 1, 0, 0), clientes: ia(5, 2, 0, 0, 1),
    },
    caminos: [
      { slug: "claude", titulo: "Claude", conRuta: 31, empezaron: 22, terminaron: 6 },
      { slug: "presentaciones", titulo: "Presentaciones", conRuta: 9, empezaron: 5, terminaron: 1 },
      { slug: "informacion-y-sintesis", titulo: "Información y síntesis", conRuta: 6, empezaron: 2, terminaron: 0 },
    ],
    tareas: [
      { texto: "Armar el informe semanal para mi jefe", segmento: "empresa", dia: "2026-12-17" },
      { texto: "Responder correos de clientes", segmento: "negocio", dia: "2026-12-16" },
      { texto: "Escribir historias de usuario", segmento: "producto", dia: "2026-12-16" },
    ],
  };
};
