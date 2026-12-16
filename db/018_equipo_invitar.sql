-- LuciRMe Teams para empresas, corte B (definición del 15 dic 2026): invitar al equipo, arranque E0 a E5 y ayuda según el plan.
-- Solo agrega columnas y tablas. Se puede correr más de una vez. Aplicar en producción antes de publicar, con el visto bueno de Pablo.

-- Área de cada persona y cuándo la invitaron y entró. Sirve para el estado Invitada, Entró o Inactiva.
alter table equipo_miembros add column if not exists area text
  check (area in ('ventas', 'marketing', 'operaciones', 'finanzas', 'servicio', 'talento'));
alter table equipo_miembros add column if not exists invitado_at timestamptz;
alter table equipo_miembros add column if not exists primer_ingreso_at timestamptz;
alter table equipo_miembros add column if not exists ultimo_ingreso_at timestamptz;

-- Enlace de invitación del equipo para mandar por WhatsApp. Uno por equipo; cambiarlo invalida el anterior.
-- Entra sola la persona con correo del dominio de la empresa. Las demás quedan como solicitud para el líder.
create table if not exists equipo_enlaces (
  equipo_id uuid primary key references equipos(id) on delete cascade,
  token text not null unique check (char_length(token) between 20 and 64),
  dominio text not null default '' check (dominio = lower(dominio)),
  creado_at timestamptz not null default now()
);

create table if not exists equipo_solicitudes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  email text not null check (email = lower(email)),
  nombre text not null default '' check (char_length(nombre) <= 120),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  created_at timestamptz not null default now(),
  resuelta_at timestamptz,
  unique (equipo_id, email)
);

-- Revisiones que pide un equipo del plan Asíncrono. Salen del cupo de 4 al mes (Reglas sección 3).
create table if not exists equipo_revisiones (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null,
  miembro_id uuid not null,
  pedido text not null check (char_length(pedido) between 1 and 1000),
  estado text not null default 'pedida' check (estado in ('pedida', 'hecha')),
  created_at timestamptz not null default now(),
  hecha_at timestamptz,
  foreign key (equipo_id, miembro_id) references equipo_miembros (equipo_id, id) on delete cascade
);
create index if not exists equipo_revisiones_equipo on equipo_revisiones (equipo_id, created_at);
