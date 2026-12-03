-- Portal de seguimiento de clientes. Cambio aditivo, no toca las tablas de cuentas.
-- Aplicada el 3 dic 2026 en Neon main (base lucirme), con aprobación de Pablo. PENDIENTE en la rama preview.
-- Sin datos de pacientes. Los datos de cada cliente no se guardan en el repositorio.
create table if not exists portal_admins (
  email text primary key check (email = lower(email))
);

create table if not exists portal_clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  created_at timestamptz not null default now()
);

create table if not exists portal_miembros (
  cliente_id uuid not null references portal_clientes(id) on delete cascade,
  email text not null check (email = lower(email)),
  nombre text not null,
  aprueba boolean not null default false,
  primary key (cliente_id, email)
);
-- Un solo aprobador por cliente.
create unique index if not exists portal_un_aprobador on portal_miembros (cliente_id) where aprueba;

create table if not exists portal_proyectos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references portal_clientes(id) on delete cascade,
  nombre text not null,
  created_at timestamptz not null default now()
);

create table if not exists portal_entregables (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete cascade,
  fase text not null,
  nombre text not null,
  estado text not null default 'por-hacer' check (estado in ('por-hacer','en-curso','hecho')),
  proxima_fecha date,
  orden bigint generated always as identity
);

create table if not exists portal_decisiones (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete cascade,
  titulo text not null,
  opciones text[] not null check (cardinality(opciones) >= 2),
  orden bigint generated always as identity
);

-- Historial: solo se agregan filas. La más reciente manda.
create table if not exists portal_aprobaciones (
  id bigint generated always as identity primary key,
  decision_id uuid not null references portal_decisiones(id) on delete cascade,
  opcion text not null,
  nombre text not null,
  email text not null,
  aprobado_at timestamptz not null default now()
);

create table if not exists portal_pendientes (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete cascade,
  texto text not null,
  entregado_at timestamptz,
  entregado_por text,
  recibido_at timestamptz,
  orden bigint generated always as identity
);

insert into portal_admins (email) values ('pablo@lucirme.com') on conflict do nothing;
