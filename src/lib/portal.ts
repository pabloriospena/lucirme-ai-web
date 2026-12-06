// Portal de seguimiento de clientes. Toda lectura y escritura pasa por aquí.
// Regla: cada cliente ve solo lo suyo. Nunca se consulta un proyecto sin comprobar antes quién pregunta.
// Nada se borra: se archiva. Recibe la conexión como parámetro para poder probarse con una base local.
export type Db = (partes: TemplateStringsArray, ...valores: any[]) => Promise<any[]>;
export interface Persona { email: string }

export const ESTADOS_ENTREGABLE = { "por-hacer": "Por hacer", "en-curso": "En curso", hecho: "Hecho" } as const;
export type Tipo = "entregable" | "decision" | "pendiente";
export const TIPOS: Record<Tipo, string> = { entregable: "Entregable", decision: "Decisión", pendiente: "Pendiente" };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Enlace de un entregable: una página de lucirme.com (empieza por una sola barra) o una dirección https. Nada más.
export const enlaceValido = (v: string) => {
  if (!v) return true;
  if (v.length > 500 || /\s/.test(v)) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
  try { return new URL(v).protocol === "https:"; } catch { return false; }
};

export const esAdmin = async (db: Db, p: Persona) =>
  (await db`select 1 from portal_admins where email = ${p.email}`).length > 0;

// Proyectos sin archivar que la persona puede ver. El administrador ve todos.
export const proyectosDe = async (db: Db, p: Persona) =>
  (await esAdmin(db, p))
    ? db`select pr.id, pr.nombre, c.id as cliente_id, c.nombre as cliente, m.nombre as miembro, m.aprueba
         from portal_proyectos pr join portal_clientes c on c.id = pr.cliente_id
         left join portal_miembros m on m.cliente_id = c.id and m.email = ${p.email}
         where pr.archivado_at is null and c.archivado_at is null order by c.nombre, pr.created_at`
    : db`select pr.id, pr.nombre, c.id as cliente_id, c.nombre as cliente, m.nombre as miembro, m.aprueba
         from portal_proyectos pr join portal_clientes c on c.id = pr.cliente_id
         join portal_miembros m on m.cliente_id = c.id and m.email = ${p.email}
         where pr.archivado_at is null and c.archivado_at is null order by c.nombre, pr.created_at`;

// Devuelve undefined si el proyecto no existe o no es de la persona. Por fuera las dos cosas se ven igual.
export const acceso = async (db: Db, p: Persona, proyectoId: string) => {
  if (!ID.test(proyectoId)) return undefined;
  const admin = await esAdmin(db, p);
  const [f] = await db`
    select pr.id, pr.nombre, pr.cliente_id, c.nombre as cliente, m.nombre as miembro, m.aprueba,
           (pr.archivado_at is not null or c.archivado_at is not null) as archivado,
           (select nombre from portal_miembros where cliente_id = c.id and aprueba) as aprobador
    from portal_proyectos pr
    join portal_clientes c on c.id = pr.cliente_id
    left join portal_miembros m on m.cliente_id = pr.cliente_id and m.email = ${p.email}
    where pr.id = ${proyectoId}`;
  if (!f || (!admin && (!f.miembro || f.archivado))) return undefined;
  return {
    id: f.id as string, nombre: f.nombre as string, clienteId: f.cliente_id as string, cliente: f.cliente as string,
    admin, miembro: (f.miembro as string | null) ?? undefined, aprueba: Boolean(f.aprueba),
    aprobador: (f.aprobador as string | null) ?? undefined, archivado: Boolean(f.archivado),
  };
};

export const leerProyecto = async (db: Db, proyectoId: string) => {
  const [fases, entregables, decisiones, aprobaciones, pendientes] = await Promise.all([
    db`select id, nombre from portal_fases where proyecto_id = ${proyectoId} and archivado_at is null order by orden`,
    db`select id, fase_id, nombre, estado, responsable, enlace, to_char(proxima_fecha, 'YYYY-MM-DD') as proxima_fecha
       from portal_entregables where proyecto_id = ${proyectoId} and archivado_at is null order by orden`,
    db`select id, fase_id, titulo, opciones from portal_decisiones
       where proyecto_id = ${proyectoId} and archivado_at is null order by orden`,
    db`select a.decision_id, a.opcion, a.nombre, a.aprobado_at from portal_aprobaciones a
       join portal_decisiones d on d.id = a.decision_id where d.proyecto_id = ${proyectoId} order by a.id desc`,
    db`select id, fase_id, texto, detalle, to_char(fecha, 'YYYY-MM-DD') as fecha,
              entregado_at, entregado_por, recibido_at, devuelto_at
       from portal_pendientes where proyecto_id = ${proyectoId} and archivado_at is null order by orden`,
  ]);
  const dec = decisiones.map((d) => ({ ...d, historial: aprobaciones.filter((a) => a.decision_id === d.id) }));
  return {
    fases: fases.map((f) => ({
      id: f.id as string, nombre: f.nombre as string,
      entregables: entregables.filter((x) => x.fase_id === f.id),
      decisiones: dec.filter((x: any) => x.fase_id === f.id) as any[],
      pendientes: pendientes.filter((x) => x.fase_id === f.id),
    })),
  };
};
export type Proyecto = Awaited<ReturnType<typeof leerProyecto>>;

// Progreso: entregables hechos sobre el total.
export const progreso = (entregables: any[]) => {
  const total = entregables.length;
  const hechos = entregables.filter((e) => e.estado === "hecho").length;
  return { hechos, total, pct: total ? Math.round((hechos * 100) / total) : 0 };
};
export const estadoFase = (entregables: any[]) => {
  if (entregables.length && entregables.every((e) => e.estado === "hecho")) return "Hecho";
  return entregables.some((e) => e.estado !== "por-hacer") ? "En curso" : "Por hacer";
};
export const proximaFecha = (entregables: any[]): string | undefined =>
  entregables.filter((e) => e.estado !== "hecho" && e.proxima_fecha).map((e) => e.proxima_fecha as string).sort()[0];
export const estadoPendiente = (p: any) => (p.recibido_at ? "Recibido" : p.entregado_at ? "En revisión" : "Sin entregar");
export const porDecidir = (d: any) => d.opciones.length >= 2 && d.historial.length === 0;

export const resumen = ({ fases }: Proyecto) => {
  const entregables = fases.flatMap((f) => f.entregables);
  const conTareas = fases.filter((f) => f.entregables.length + f.decisiones.length + f.pendientes.length);
  const actual = conTareas.find((f) => estadoFase(f.entregables) !== "Hecho") ?? conTareas.at(-1);
  return {
    ...progreso(entregables),
    actual,
    decisiones: fases.flatMap((f) => f.decisiones.filter(porDecidir)),
    sinEntregar: fases.flatMap((f) => f.pendientes.filter((p) => estadoPendiente(p) === "Sin entregar")),
    porRevisar: fases.flatMap((f) => f.pendientes.filter((p) => estadoPendiente(p) === "En revisión")),
  };
};

// Avances y archivos de una tarea. Los límites los aprobó Pablo el 3 dic 2026.
export const MAX_ARCHIVO = 4 * 1024 * 1024;
export const MAX_PROYECTO = 200 * 1024 * 1024;
// La extensión decide el tipo. Nunca se confía en el que manda el navegador.
export const FORMATOS: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv", txt: "text/plain",
};
// Dónde se guardan los bytes. Se recibe como parámetro para poder probar sin Vercel Blob.
export interface Almacen { guardar: (ruta: string, datos: File, tipo: string) => Promise<void> }

// La columna sale de una lista fija. La tarea tiene que ser de este proyecto y estar sin archivar.
const tareaViva = async (db: Db, tipo: string, id: string, proyectoId: string) => {
  if (!ID.test(id)) return false;
  const filas = tipo === "entregable"
    ? await db`select 1 from portal_entregables where id = ${id} and proyecto_id = ${proyectoId} and archivado_at is null`
    : tipo === "decision"
    ? await db`select 1 from portal_decisiones where id = ${id} and proyecto_id = ${proyectoId} and archivado_at is null`
    : tipo === "pendiente"
    ? await db`select 1 from portal_pendientes where id = ${id} and proyecto_id = ${proyectoId} and archivado_at is null`
    : [];
  return filas.length > 0;
};
const columnas = (tipo: Tipo, id: string) => ({
  entregable: tipo === "entregable" ? id : null,
  decision: tipo === "decision" ? id : null,
  pendiente: tipo === "pendiente" ? id : null,
});

export const leerHilo = async (db: Db, proyectoId: string, tareaId: string) => {
  const [avances, archivos] = await Promise.all([
    db`select id, nombre, texto, creado_at from portal_avances
       where proyecto_id = ${proyectoId} and coalesce(entregable_id, decision_id, pendiente_id) = ${tareaId} order by id`,
    db`select id, nombre, bytes, subido_por, email, subido_at from portal_archivos
       where proyecto_id = ${proyectoId} and coalesce(entregable_id, decision_id, pendiente_id) = ${tareaId}
         and archivado_at is null order by subido_at`,
  ]);
  return { avances, archivos };
};

export const comentar = async (db: Db, p: Persona, proyectoId: string, tipo: Tipo, tareaId: string, contenido: string) => {
  const a = await acceso(db, p, proyectoId);
  const limpio = contenido.trim().slice(0, 2000);
  if (!a || a.archivado || !limpio || !(await tareaViva(db, tipo, tareaId, a.id))) return false;
  const c = columnas(tipo, tareaId);
  // Lo que escribe el administrador nace leído: la marca es para lo que le llega.
  await db`insert into portal_avances (proyecto_id, entregable_id, decision_id, pendiente_id, nombre, email, texto, leido_admin_at)
    values (${a.id}, ${c.entregable}, ${c.decision}, ${c.pendiente}, ${a.miembro ?? "Pablo"}, ${p.email}, ${limpio},
            case when ${a.admin}::boolean then now() end)`;
  return true;
};

export type ResultadoSubida = "ok" | "permiso" | "formato" | "peso" | "cupo";
export const subirArchivo = async (db: Db, almacen: Almacen, p: Persona, proyectoId: string, tipo: Tipo, tareaId: string, archivo: File): Promise<ResultadoSubida> => {
  const a = await acceso(db, p, proyectoId);
  if (!a || a.archivado || !(await tareaViva(db, tipo, tareaId, a.id))) return "permiso";
  const nombre = (archivo.name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f"]/g, "").trim().slice(-150);
  const ext = nombre.includes(".") ? nombre.split(".").pop()!.toLowerCase() : "";
  if (!Object.hasOwn(FORMATOS, ext)) return "formato";
  if (!archivo.size || archivo.size > MAX_ARCHIVO) return "peso";
  // Lo archivado sigue ocupando espacio, así que también cuenta.
  const [{ usado }] = await db`select coalesce(sum(bytes), 0)::bigint as usado from portal_archivos where proyecto_id = ${a.id}`;
  if (Number(usado) + archivo.size > MAX_PROYECTO) return "cupo";
  const ruta = `portal/${a.id}/${crypto.randomUUID()}.${ext}`;
  await almacen.guardar(ruta, archivo, FORMATOS[ext]);
  const c = columnas(tipo, tareaId);
  await db`insert into portal_archivos (proyecto_id, entregable_id, decision_id, pendiente_id, nombre, tipo, bytes, ruta, subido_por, email)
    values (${a.id}, ${c.entregable}, ${c.decision}, ${c.pendiente}, ${nombre}, ${FORMATOS[ext]}, ${archivo.size}, ${ruta}, ${a.miembro ?? "Pablo"}, ${p.email})`;
  return "ok";
};

// Cada persona archiva lo suyo. El administrador, cualquiera. Los bytes no se borran.
export const archivarArchivo = async (db: Db, p: Persona, proyectoId: string, archivoId: string, si: boolean) => {
  const a = await acceso(db, p, proyectoId);
  if (!a || a.archivado || !ID.test(archivoId)) return false;
  const filas = await db`update portal_archivos set archivado_at = case when ${si}::boolean then now() end
    where id = ${archivoId} and proyecto_id = ${a.id} and (${a.admin}::boolean or email = ${p.email}) returning id`;
  return filas.length > 0;
};

// Solo entrega la ruta privada si la persona puede ver el proyecto del archivo.
export const archivoPara = async (db: Db, p: Persona, proyectoId: string, archivoId: string) => {
  const a = await acceso(db, p, proyectoId);
  if (!a || !ID.test(archivoId)) return undefined;
  const [f] = await db`select nombre, tipo, ruta from portal_archivos
    where id = ${archivoId} and proyecto_id = ${a.id} and (${a.admin}::boolean or archivado_at is null)`;
  return f as { nombre: string; tipo: string; ruta: string } | undefined;
};

export const marcarLeidos = async (db: Db, p: Persona, proyectoId: string, tareaId: string) => {
  if (!(await esAdmin(db, p))) return;
  await db`update portal_avances set leido_admin_at = now()
    where proyecto_id = ${proyectoId} and coalesce(entregable_id, decision_id, pendiente_id) = ${tareaId} and leido_admin_at is null`;
};

const texto = (f: FormData, clave: string, max = 200) => String(f.get(clave) ?? "").trim().slice(0, max);

const archivar = async (db: Db, tipo: string, id: string, proyectoId: string, archivar: boolean) => {
  const filas = tipo === "entregable"
    ? await db`update portal_entregables set archivado_at = case when ${archivar}::boolean then now() end where id = ${id} and proyecto_id = ${proyectoId} returning id`
    : tipo === "decision"
    ? await db`update portal_decisiones set archivado_at = case when ${archivar}::boolean then now() end where id = ${id} and proyecto_id = ${proyectoId} returning id`
    : tipo === "pendiente"
    ? await db`update portal_pendientes set archivado_at = case when ${archivar}::boolean then now() end where id = ${id} and proyecto_id = ${proyectoId} returning id`
    : [];
  return filas.length > 0;
};

// Reordena una lista dentro de un proyecto: las filas intercambian entre sí los números de orden que ya tenían.
// Las entregables, decisiones y pendientes se mueven solo dentro de su fase.
const reordenar = async (db: Db, proyectoId: string, tipo: string, ids: string[]) => {
  const n = ids.length;
  if (tipo === "fase") {
    const [c] = await db`select count(*)::int as n from portal_fases where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId} and archivado_at is null`;
    if (c.n !== n) return false;
    await db`with nuevo as (select t.id::uuid as id, t.ord from unnest(${ids}::text[]) with ordinality as t(id, ord)),
      actual as (select orden, row_number() over (order by orden) as rn from portal_fases where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId})
      update portal_fases x set orden = a.orden from nuevo n join actual a on a.rn = n.ord where x.id = n.id and x.proyecto_id = ${proyectoId}`;
    return true;
  }
  if (tipo === "entregable") {
    const [c] = await db`select count(*)::int as n, count(distinct fase_id)::int as fases from portal_entregables where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId} and archivado_at is null`;
    if (c.n !== n || c.fases !== 1) return false;
    await db`with nuevo as (select t.id::uuid as id, t.ord from unnest(${ids}::text[]) with ordinality as t(id, ord)),
      actual as (select orden, row_number() over (order by orden) as rn from portal_entregables where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId})
      update portal_entregables x set orden = a.orden from nuevo n join actual a on a.rn = n.ord where x.id = n.id and x.proyecto_id = ${proyectoId}`;
    return true;
  }
  if (tipo === "decision") {
    const [c] = await db`select count(*)::int as n, count(distinct fase_id)::int as fases from portal_decisiones where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId} and archivado_at is null`;
    if (c.n !== n || c.fases !== 1) return false;
    await db`with nuevo as (select t.id::uuid as id, t.ord from unnest(${ids}::text[]) with ordinality as t(id, ord)),
      actual as (select orden, row_number() over (order by orden) as rn from portal_decisiones where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId})
      update portal_decisiones x set orden = a.orden from nuevo n join actual a on a.rn = n.ord where x.id = n.id and x.proyecto_id = ${proyectoId}`;
    return true;
  }
  if (tipo === "pendiente") {
    const [c] = await db`select count(*)::int as n, count(distinct fase_id)::int as fases from portal_pendientes where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId} and archivado_at is null`;
    if (c.n !== n || c.fases !== 1) return false;
    await db`with nuevo as (select t.id::uuid as id, t.ord from unnest(${ids}::text[]) with ordinality as t(id, ord)),
      actual as (select orden, row_number() over (order by orden) as rn from portal_pendientes where id = any(${ids}::uuid[]) and proyecto_id = ${proyectoId})
      update portal_pendientes x set orden = a.orden from nuevo n join actual a on a.rn = n.ord where x.id = n.id and x.proyecto_id = ${proyectoId}`;
    return true;
  }
  return false;
};

// Acciones sobre un proyecto. Devuelve false si la persona no puede o los datos no sirven.
export const actuar = async (db: Db, p: Persona, proyectoId: string, f: FormData): Promise<boolean> => {
  const a = await acceso(db, p, proyectoId);
  if (!a) return false;
  const accion = texto(f, "accion");
  const id = texto(f, "id");
  const idValido = ID.test(id);

  // Solo el aprobador del cliente decide. El administrador no decide por el cliente.
  if (accion === "aprobar") {
    if (!a.aprueba || !idValido || a.archivado) return false;
    const opcion = texto(f, "opcion");
    const filas = await db`
      insert into portal_aprobaciones (decision_id, opcion, nombre, email)
      select d.id, ${opcion}, ${a.miembro}, ${p.email} from portal_decisiones d
      where d.id = ${id} and d.proyecto_id = ${a.id} and d.archivado_at is null
        and cardinality(d.opciones) >= 2 and ${opcion} = any(d.opciones)
      returning id`;
    return filas.length > 0;
  }
  // Entregar un pendiente lo hace cualquier persona del cliente.
  if (accion === "entregar") {
    if (!a.miembro || !idValido || a.archivado) return false;
    const filas = await db`update portal_pendientes set entregado_at = now(), entregado_por = ${a.miembro}, devuelto_at = null
      where id = ${id} and proyecto_id = ${a.id} and entregado_at is null and recibido_at is null and archivado_at is null returning id`;
    return filas.length > 0;
  }

  if (!a.admin) return false;
  const nombre = texto(f, "nombre");
  const fecha = texto(f, "fecha");
  if (fecha && !FECHA.test(fecha)) return false;

  if (accion === "reordenar") {
    const tipo = texto(f, "tipo");
    const lista = [...new Set(f.getAll("ids").map((x) => String(x)))];
    if (lista.length < 2 || lista.length > 200 || !lista.every((x) => ID.test(x))) return false;
    try { return await reordenar(db, a.id, tipo, lista); } catch (e) { console.error("No se pudo reordenar", e); return false; }
  }
  if (accion === "fase-nueva") {
    if (!nombre) return false;
    const filas = await db`insert into portal_fases (proyecto_id, nombre) values (${a.id}, ${nombre})
      on conflict (proyecto_id, nombre) do nothing returning id`;
    return filas.length > 0;
  }
  if (accion === "tarea-nueva") {
    const fase = texto(f, "fase");
    const tipo = texto(f, "tipo");
    if (!nombre || !ID.test(fase)) return false;
    // La fase tiene que ser de este proyecto.
    if (!(await db`select 1 from portal_fases where id = ${fase} and proyecto_id = ${a.id}`).length) return false;
    if (tipo === "entregable") await db`insert into portal_entregables (proyecto_id, fase_id, nombre) values (${a.id}, ${fase}, ${nombre})`;
    else if (tipo === "decision") await db`insert into portal_decisiones (proyecto_id, fase_id, titulo) values (${a.id}, ${fase}, ${nombre})`;
    else if (tipo === "pendiente") await db`insert into portal_pendientes (proyecto_id, fase_id, texto) values (${a.id}, ${fase}, ${nombre})`;
    else return false;
    return true;
  }
  if (!idValido) return false;
  if (accion === "entregable-estado") {
    const estado = texto(f, "estado");
    if (!(estado in ESTADOS_ENTREGABLE)) return false;
    const filas = await db`update portal_entregables set estado = ${estado} where id = ${id} and proyecto_id = ${a.id} returning id`;
    return filas.length > 0;
  }
  if (accion === "entregable-editar") {
    const responsable = texto(f, "responsable") || "Pablo";
    const enlace = texto(f, "enlace", 500);
    if (!nombre || !enlaceValido(enlace)) return false;
    const filas = await db`update portal_entregables set nombre = ${nombre}, responsable = ${responsable}, proxima_fecha = ${fecha || null}, enlace = ${enlace || null}
      where id = ${id} and proyecto_id = ${a.id} returning id`;
    return filas.length > 0;
  }
  if (accion === "decision-editar") {
    const opciones = [...new Set(texto(f, "opciones", 2000).split("\n").map((o) => o.trim()).filter(Boolean))];
    if (!nombre || opciones.length === 1) return false;
    // Después de una aprobación, el título y las opciones quedan fijos.
    const filas = await db`update portal_decisiones d set titulo = ${nombre}, opciones = ${opciones}::text[]
      where d.id = ${id} and d.proyecto_id = ${a.id}
        and not exists (select 1 from portal_aprobaciones x where x.decision_id = d.id) returning d.id`;
    return filas.length > 0;
  }
  if (accion === "pendiente-editar") {
    if (!nombre) return false;
    const filas = await db`update portal_pendientes set texto = ${nombre}, detalle = ${texto(f, "detalle", 500) || null}, fecha = ${fecha || null}
      where id = ${id} and proyecto_id = ${a.id} returning id`;
    return filas.length > 0;
  }
  if (accion === "pendiente-recibido") {
    return (await db`update portal_pendientes set recibido_at = now() where id = ${id} and proyecto_id = ${a.id} returning id`).length > 0;
  }
  if (accion === "pendiente-devolver") {
    return (await db`update portal_pendientes set recibido_at = null, entregado_at = null, entregado_por = null, devuelto_at = now()
      where id = ${id} and proyecto_id = ${a.id} returning id`).length > 0;
  }
  if (accion === "tarea-archivar" || accion === "tarea-restaurar") {
    return archivar(db, texto(f, "tipo"), id, a.id, accion === "tarea-archivar");
  }
  return false;
};

// Clientes, personas y proyectos. Solo administrador.
export const administrar = async (db: Db, p: Persona, f: FormData): Promise<boolean> => {
  if (!(await esAdmin(db, p))) return false;
  const accion = texto(f, "accion");
  const nombre = texto(f, "nombre");
  if (accion === "cliente-nuevo") {
    if (!nombre) return false;
    await db`insert into portal_clientes (nombre) values (${nombre})`;
    return true;
  }
  const proyectoId = texto(f, "proyecto");
  if (accion === "archivo-restaurar") return archivarArchivo(db, p, proyectoId, texto(f, "id"), false);
  if (accion === "proyecto-renombrar" || accion === "proyecto-archivar" || accion === "proyecto-restaurar") {
    if (!ID.test(proyectoId)) return false;
    if (accion === "proyecto-renombrar") {
      if (!nombre) return false;
      return (await db`update portal_proyectos set nombre = ${nombre} where id = ${proyectoId} returning id`).length > 0;
    }
    const si = accion === "proyecto-archivar";
    return (await db`update portal_proyectos set archivado_at = case when ${si}::boolean then now() end where id = ${proyectoId} returning id`).length > 0;
  }
  const clienteId = texto(f, "cliente");
  if (!ID.test(clienteId)) return false;
  if (accion === "proyecto-nuevo") {
    if (!nombre) return false;
    await db`insert into portal_proyectos (cliente_id, nombre) values (${clienteId}, ${nombre})`;
    return true;
  }
  if (accion === "cliente-renombrar") {
    if (!nombre) return false;
    return (await db`update portal_clientes set nombre = ${nombre} where id = ${clienteId} returning id`).length > 0;
  }
  if (accion === "cliente-archivar" || accion === "cliente-restaurar") {
    const si = accion === "cliente-archivar";
    return (await db`update portal_clientes set archivado_at = case when ${si}::boolean then now() end where id = ${clienteId} returning id`).length > 0;
  }
  const email = texto(f, "email").toLowerCase();
  if (!email.includes("@")) return false;
  if (accion === "miembro-nuevo") {
    if (!nombre) return false;
    const aprueba = f.get("aprueba") === "si";
    // Si llega un aprobador nuevo, el anterior queda solo participando. El historial no cambia.
    if (aprueba) await db`update portal_miembros set aprueba = false where cliente_id = ${clienteId}`;
    await db`insert into portal_miembros (cliente_id, email, nombre, aprueba) values (${clienteId}, ${email}, ${nombre}, ${aprueba})
      on conflict (cliente_id, email) do update set nombre = excluded.nombre, aprueba = excluded.aprueba`;
    return true;
  }
  if (accion === "miembro-quitar") {
    await db`delete from portal_miembros where cliente_id = ${clienteId} and email = ${email}`;
    return true;
  }
  return false;
};

export const leerPanel = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const [clientes, miembros, proyectos, archivados, sinLeer, sinLeerPorProyecto] = await Promise.all([
    db`select id, nombre from portal_clientes where archivado_at is null order by nombre`,
    db`select cliente_id, email, nombre, aprueba from portal_miembros order by nombre`,
    db`select id, cliente_id, nombre from portal_proyectos where archivado_at is null order by created_at`,
    db`select 'cliente' as tipo, id, null::uuid as proyecto_id, nombre, archivado_at from portal_clientes where archivado_at is not null
       union all select 'proyecto', id, null::uuid, nombre, archivado_at from portal_proyectos where archivado_at is not null
       union all select 'entregable', id, proyecto_id, nombre, archivado_at from portal_entregables where archivado_at is not null
       union all select 'decision', id, proyecto_id, titulo, archivado_at from portal_decisiones where archivado_at is not null
       union all select 'pendiente', id, proyecto_id, texto, archivado_at from portal_pendientes where archivado_at is not null
       union all select 'archivo', id, proyecto_id, nombre, archivado_at from portal_archivos where archivado_at is not null
       order by archivado_at desc`,
    db`select v.proyecto_id, pr.nombre as proyecto, v.nombre, v.texto, v.creado_at,
              case when v.entregable_id is not null then 'entregable' when v.decision_id is not null then 'decision' else 'pendiente' end as tipo,
              coalesce(v.entregable_id, v.decision_id, v.pendiente_id) as tarea_id
       from portal_avances v join portal_proyectos pr on pr.id = v.proyecto_id
       where v.leido_admin_at is null and pr.archivado_at is null order by v.id desc limit 20`,
    db`select proyecto_id, count(*)::int as n from portal_avances where leido_admin_at is null group by proyecto_id`,
  ]);
  const vivos = new Set(clientes.map((c) => c.id));
  const conResumen = await Promise.all(
    proyectos.filter((x) => vivos.has(x.cliente_id)).map(async (x) => {
      const datos = await leerProyecto(db, x.id);
      return {
        ...x, ...resumen(datos), fases: datos.fases.length,
        proxima: proximaFecha(datos.fases.flatMap((f) => f.entregables)),
        sinLeer: Number(sinLeerPorProyecto.find((v: any) => v.proyecto_id === x.id)?.n ?? 0),
      };
    }),
  );
  return {
    clientes: clientes.map((c) => ({
      ...c,
      miembros: miembros.filter((m) => m.cliente_id === c.id),
      proyectos: conResumen.filter((x: any) => x.cliente_id === c.id) as any[],
    })),
    archivados,
    sinLeer,
  };
};
