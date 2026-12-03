// Portal de seguimiento de clientes. Toda lectura y escritura pasa por aquí.
// Regla: cada cliente ve solo lo suyo. Nunca se consulta un proyecto sin comprobar antes quién pregunta.
// Recibe la conexión como parámetro para poder probarse con una base local.
export type Db = (partes: TemplateStringsArray, ...valores: any[]) => Promise<any[]>;
export interface Persona { email: string }

export const ESTADOS_ENTREGABLE = { "por-hacer": "Por hacer", "en-curso": "En curso", hecho: "Hecho" } as const;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const esAdmin = async (db: Db, p: Persona) =>
  (await db`select 1 from portal_admins where email = ${p.email}`).length > 0;

// Proyectos que la persona puede ver. El administrador ve todos.
export const proyectosDe = async (db: Db, p: Persona) =>
  (await esAdmin(db, p))
    ? db`select pr.id, pr.nombre, c.id as cliente_id, c.nombre as cliente from portal_proyectos pr
         join portal_clientes c on c.id = pr.cliente_id order by c.nombre, pr.created_at`
    : db`select pr.id, pr.nombre, c.id as cliente_id, c.nombre as cliente from portal_proyectos pr
         join portal_clientes c on c.id = pr.cliente_id
         join portal_miembros m on m.cliente_id = c.id and m.email = ${p.email} order by c.nombre, pr.created_at`;

// Devuelve undefined si el proyecto no existe o no es de la persona. Por fuera las dos cosas se ven igual.
export const acceso = async (db: Db, p: Persona, proyectoId: string) => {
  if (!ID.test(proyectoId)) return undefined;
  const admin = await esAdmin(db, p);
  const [f] = await db`
    select pr.id, pr.nombre, pr.cliente_id, c.nombre as cliente, m.nombre as miembro, m.aprueba
    from portal_proyectos pr
    join portal_clientes c on c.id = pr.cliente_id
    left join portal_miembros m on m.cliente_id = pr.cliente_id and m.email = ${p.email}
    where pr.id = ${proyectoId}`;
  if (!f || (!admin && !f.miembro)) return undefined;
  return {
    id: f.id as string, nombre: f.nombre as string, clienteId: f.cliente_id as string, cliente: f.cliente as string,
    admin, miembro: (f.miembro as string | null) ?? undefined, aprueba: Boolean(f.aprueba),
  };
};

export const leerProyecto = async (db: Db, proyectoId: string) => {
  const [entregables, decisiones, aprobaciones, pendientes] = await Promise.all([
    db`select id, fase, nombre, estado, to_char(proxima_fecha, 'YYYY-MM-DD') as proxima_fecha
       from portal_entregables where proyecto_id = ${proyectoId} order by orden`,
    db`select id, titulo, opciones from portal_decisiones where proyecto_id = ${proyectoId} order by orden`,
    db`select a.decision_id, a.opcion, a.nombre, a.aprobado_at from portal_aprobaciones a
       join portal_decisiones d on d.id = a.decision_id where d.proyecto_id = ${proyectoId} order by a.id desc`,
    db`select id, texto, entregado_at, entregado_por, recibido_at from portal_pendientes
       where proyecto_id = ${proyectoId} order by orden`,
  ]);
  return {
    entregables,
    decisiones: decisiones.map((d) => ({ ...d, historial: aprobaciones.filter((a) => a.decision_id === d.id) })),
    pendientes,
  };
};

const texto = (f: FormData, clave: string, max = 200) => String(f.get(clave) ?? "").trim().slice(0, max);

// Acciones sobre un proyecto. Devuelve false si la persona no puede o los datos no sirven.
export const actuar = async (db: Db, p: Persona, proyectoId: string, f: FormData): Promise<boolean> => {
  const a = await acceso(db, p, proyectoId);
  if (!a) return false;
  const accion = texto(f, "accion");
  const id = texto(f, "id");
  const idValido = ID.test(id);

  // Solo el aprobador del cliente decide. El administrador no decide por el cliente.
  if (accion === "aprobar") {
    if (!a.aprueba || !idValido) return false;
    const filas = await db`
      insert into portal_aprobaciones (decision_id, opcion, nombre, email)
      select d.id, ${texto(f, "opcion")}, ${a.miembro}, ${p.email} from portal_decisiones d
      where d.id = ${id} and d.proyecto_id = ${a.id} and ${texto(f, "opcion")} = any(d.opciones)
      returning id`;
    return filas.length > 0;
  }
  // Entregar un pendiente lo hace cualquier persona del cliente.
  if (accion === "entregar") {
    if (!a.miembro || !idValido) return false;
    const filas = await db`update portal_pendientes set entregado_at = now(), entregado_por = ${a.miembro}
      where id = ${id} and proyecto_id = ${a.id} and entregado_at is null returning id`;
    return filas.length > 0;
  }

  if (!a.admin) return false;
  const nombre = texto(f, "nombre");
  if (accion === "entregable-nuevo") {
    const fase = texto(f, "fase");
    if (!fase || !nombre) return false;
    await db`insert into portal_entregables (proyecto_id, fase, nombre) values (${a.id}, ${fase}, ${nombre})`;
    return true;
  }
  if (accion === "entregable-estado") {
    const estado = texto(f, "estado");
    const fecha = texto(f, "fecha");
    if (!idValido || !(estado in ESTADOS_ENTREGABLE) || (fecha && !FECHA.test(fecha))) return false;
    const filas = await db`update portal_entregables set estado = ${estado}, proxima_fecha = ${fecha || null}
      where id = ${id} and proyecto_id = ${a.id} returning id`;
    return filas.length > 0;
  }
  if (accion === "decision-nueva") {
    const opciones = [...new Set(texto(f, "opciones", 2000).split("\n").map((o) => o.trim()).filter(Boolean))];
    if (!nombre || opciones.length < 2) return false;
    await db`insert into portal_decisiones (proyecto_id, titulo, opciones) values (${a.id}, ${nombre}, ${opciones})`;
    return true;
  }
  if (accion === "pendiente-nuevo") {
    if (!nombre) return false;
    await db`insert into portal_pendientes (proyecto_id, texto) values (${a.id}, ${nombre})`;
    return true;
  }
  if (accion === "pendiente-recibido" || accion === "pendiente-devolver") {
    if (!idValido) return false;
    const filas = accion === "pendiente-recibido"
      ? await db`update portal_pendientes set recibido_at = now() where id = ${id} and proyecto_id = ${a.id} returning id`
      : await db`update portal_pendientes set recibido_at = null, entregado_at = null, entregado_por = null
                 where id = ${id} and proyecto_id = ${a.id} returning id`;
    return filas.length > 0;
  }
  return false;
};

// Clientes, personas y proyectos. Solo administrador.
export const administrar = async (db: Db, p: Persona, f: FormData): Promise<boolean> => {
  if (!(await esAdmin(db, p))) return false;
  const accion = texto(f, "accion");
  const nombre = texto(f, "nombre");
  const clienteId = texto(f, "cliente");
  if (accion === "cliente-nuevo") {
    if (!nombre) return false;
    await db`insert into portal_clientes (nombre) values (${nombre})`;
    return true;
  }
  if (!ID.test(clienteId)) return false;
  if (accion === "proyecto-nuevo") {
    if (!nombre) return false;
    await db`insert into portal_proyectos (cliente_id, nombre) values (${clienteId}, ${nombre})`;
    return true;
  }
  const email = texto(f, "email").toLowerCase();
  if (!email.includes("@")) return false;
  if (accion === "miembro-nuevo") {
    if (!nombre) return false;
    const aprueba = f.get("aprueba") === "si";
    // Si llega un aprobador nuevo, el anterior queda solo mirando. El historial no cambia.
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

export const listarClientes = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const [clientes, miembros] = await Promise.all([
    db`select id, nombre from portal_clientes order by nombre`,
    db`select cliente_id, email, nombre, aprueba from portal_miembros order by nombre`,
  ]);
  return clientes.map((c) => ({ ...c, miembros: miembros.filter((m) => m.cliente_id === c.id) }));
};
