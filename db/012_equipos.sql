-- Producto para equipos, corte 1 (Web v2, plan aprobado por Pablo el 8 dic 2026). Solo agrega tablas.
-- Va aparte del portal de clientes. Cada fila lleva equipo_id y las llaves compuestas impiden mezclar equipos.
-- Los textos de los proyectos guiados viven en equipo_plantillas y no en el repositorio, que es público.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- La misma tabla de 003_portal.sql: quién administra. Se repite por si la base todavía no tiene el portal.
create table if not exists portal_admins (
  email text primary key check (email = lower(email))
);

create table if not exists equipos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  acceso_hasta date not null,
  archivado_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists equipo_miembros (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  email text not null check (email = lower(email)),
  nombre text not null check (char_length(nombre) between 1 and 120),
  rol text not null check (rol in ('lider','responsable','integrante')),
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  unique (equipo_id, email),
  unique (equipo_id, id)
);
create index if not exists equipo_miembros_email on equipo_miembros (email);

create table if not exists equipo_plantillas (
  slug text primary key,
  titulo text not null,
  intro text not null default '',
  tareas jsonb not null check (jsonb_typeof(tareas) = 'array'),
  publicada boolean not null default false,
  actualizada_at timestamptz not null default now()
);

-- Las tareas se copian al empezar: cambiar la plantilla no mueve el trabajo de un equipo que ya va andando.
create table if not exists equipo_proyectos (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  plantilla_slug text not null references equipo_plantillas(slug),
  titulo text not null,
  intro text not null default '',
  tareas jsonb not null,
  created_at timestamptz not null default now(),
  unique (equipo_id, plantilla_slug),
  unique (equipo_id, id)
);

create table if not exists equipo_asignaciones (
  equipo_id uuid not null,
  proyecto_id uuid not null,
  tarea_clave text not null,
  miembro_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (proyecto_id, tarea_clave),
  foreign key (equipo_id, proyecto_id) references equipo_proyectos (equipo_id, id) on delete cascade,
  foreign key (equipo_id, miembro_id) references equipo_miembros (equipo_id, id) on delete cascade
);

-- compartida: una sola respuesta por tarea para todo el equipo. Si no, una por persona.
create table if not exists equipo_respuestas (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null,
  proyecto_id uuid not null,
  tarea_clave text not null,
  miembro_id uuid not null,
  compartida boolean not null,
  datos jsonb not null default '{}',
  estado text not null check (estado in ('en-revision','devuelta','lista')),
  nota text not null default '',
  entregada_at timestamptz not null default now(),
  revisada_at timestamptz,
  foreign key (equipo_id, proyecto_id) references equipo_proyectos (equipo_id, id) on delete cascade,
  foreign key (equipo_id, miembro_id) references equipo_miembros (equipo_id, id) on delete cascade
);
create unique index if not exists equipo_respuesta_compartida on equipo_respuestas (proyecto_id, tarea_clave) where compartida;
create unique index if not exists equipo_respuesta_propia on equipo_respuestas (proyecto_id, tarea_clave, miembro_id) where not compartida;

-- Historia con fecha, para mostrar la evolución. El código solo agrega filas.
create table if not exists equipo_eventos (
  id bigint generated always as identity primary key,
  equipo_id uuid not null,
  proyecto_id uuid not null,
  tarea_clave text not null,
  miembro_id uuid not null,
  tipo text not null check (tipo in ('entregada','aprobada','devuelta')),
  creado_at timestamptz not null default now(),
  foreign key (equipo_id, proyecto_id) references equipo_proyectos (equipo_id, id) on delete cascade,
  foreign key (equipo_id, miembro_id) references equipo_miembros (equipo_id, id) on delete cascade
);
create index if not exists equipo_eventos_equipo on equipo_eventos (equipo_id, creado_at);
