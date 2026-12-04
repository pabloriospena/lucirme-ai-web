// Propuesta de un proyecto. Solo el administrador edita, solo el aprobador del cliente aprueba.
// Los valores ocultos no salen de aquí para nadie que no sea administrador.
import { acceso, type Db, type Persona } from "./portal.ts";

// Mientras la migración 005 no esté aplicada, el portal sigue funcionando sin propuesta.
const sinTabla = (e: any) => {
  if (e?.code === "42P01") return [] as any[];
  throw e;
};

const leerVersion = async (db: Db, proyectoId: string, soloPublicada: boolean) => {
  const [v] = await db`
    select p.id, p.cuerpo, p.valores, p.valores_visibles, p.publicada, p.created_at, a.nombre as aprobada_por, a.aprobado_at
    from portal_propuestas p left join portal_propuesta_aprobaciones a on a.propuesta_id = p.id
    where p.proyecto_id = ${proyectoId} and (p.publicada or not ${soloPublicada}::boolean)
    order by p.id desc limit 1`.catch(sinTabla);
  return v;
};

// Devuelve undefined si la persona no puede ver el proyecto.
export const leerPropuesta = async (db: Db, p: Persona, proyectoId: string) => {
  const a = await acceso(db, p, proyectoId);
  if (!a) return undefined;
  const v = await leerVersion(db, a.id, true);
  const publicada = v && {
    id: String(v.id),
    cuerpo: v.cuerpo as string,
    valores: v.valores_visibles ? (v.valores as string) : "",
    fecha: v.created_at as string | Date,
    aprobadaPor: (v.aprobada_por as string | null) ?? undefined,
    aprobadaEl: (v.aprobado_at as string | Date | null) ?? undefined,
  };
  const u = a.admin ? await leerVersion(db, a.id, false) : undefined;
  const borrador = u && {
    cuerpo: u.cuerpo as string, valores: u.valores as string,
    valoresVisibles: Boolean(u.valores_visibles), publicada: Boolean(u.publicada),
  };
  return { a, publicada, borrador };
};

const largo = (f: FormData, clave: string, max: number) =>
  String(f.get(clave) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

export const actuarPropuesta = async (db: Db, p: Persona, proyectoId: string, f: FormData): Promise<boolean> => {
  const a = await acceso(db, p, proyectoId);
  if (!a || a.archivado) return false;
  const accion = f.get("accion");

  if (accion === "guardar" || accion === "publicar") {
    if (!a.admin) return false;
    const cuerpo = largo(f, "cuerpo", 20000);
    const valores = largo(f, "valores", 4000);
    const visibles = f.get("visibles") === "si";
    if (!cuerpo || (visibles && !valores)) return false;
    await db`insert into portal_propuestas (proyecto_id, cuerpo, valores, valores_visibles, publicada, email)
      values (${a.id}, ${cuerpo}, ${valores}, ${visibles}, ${accion === "publicar"}, ${p.email})`;
    return true;
  }
  // Se aprueba la versión que la persona vio, y solo si sigue siendo la publicada y muestra los valores.
  if (accion === "aprobar") {
    const version = String(f.get("version") ?? "");
    if (!a.aprueba || !/^\d{1,18}$/.test(version)) return false;
    const filas = await db`
      insert into portal_propuesta_aprobaciones (propuesta_id, nombre, email)
      select x.id, ${a.miembro}, ${p.email} from portal_propuestas x
      where x.id = ${version}::bigint and x.proyecto_id = ${a.id} and x.valores_visibles
        and x.id = (select max(id) from portal_propuestas where proyecto_id = ${a.id} and publicada)
      on conflict (propuesta_id) do nothing returning id`;
    return filas.length > 0;
  }
  return false;
};

// Texto plano a bloques. "## " es un subtítulo y "- " un punto de lista. Nunca se interpreta HTML.
export type Bloque = { tipo: "titulo" | "parrafo"; texto: string } | { tipo: "lista"; puntos: string[] };
export const bloques = (texto: string): Bloque[] => {
  const salida: Bloque[] = [];
  for (const linea of texto.split("\n").map((l) => l.trim())) {
    const ultimo = salida.at(-1);
    if (!linea) continue;
    if (linea.startsWith("## ")) salida.push({ tipo: "titulo", texto: linea.slice(3) });
    else if (linea.startsWith("- ")) {
      if (ultimo?.tipo === "lista") ultimo.puntos.push(linea.slice(2));
      else salida.push({ tipo: "lista", puntos: [linea.slice(2)] });
    } else salida.push({ tipo: "parrafo", texto: linea });
  }
  return salida;
};
