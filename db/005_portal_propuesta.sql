-- Portal: propuesta de cada proyecto, con versiones y aprobación. Cambio aditivo, no toca tablas existentes.
-- Aplicada el 4 dic 2026 en Neon main (base lucirme), con aprobación de Pablo. PENDIENTE en la rama preview.
-- El texto y los valores viven en la base, nunca en el repositorio.
-- Cada guardado es una versión nueva. El cliente ve la última publicada.
create table if not exists portal_propuestas (
  id bigint generated always as identity primary key,
  proyecto_id uuid not null references portal_proyectos(id) on delete restrict,
  cuerpo text not null,
  valores text not null default '',
  valores_visibles boolean not null default false,
  publicada boolean not null default false,
  email text not null,
  created_at timestamptz not null default now()
);
create index if not exists portal_propuestas_proyecto on portal_propuestas (proyecto_id, id desc);

create table if not exists portal_propuesta_aprobaciones (
  id bigint generated always as identity primary key,
  propuesta_id bigint not null unique references portal_propuestas(id) on delete restrict,
  nombre text not null,
  email text not null,
  aprobado_at timestamptz not null default now()
);

-- Historial fijo. La función portal_historial_fijo() ya existe desde la migración 004.
create or replace trigger portal_propuestas_fijas before update or delete on portal_propuestas
  for each row execute function portal_historial_fijo();
create or replace trigger portal_propuesta_aprobaciones_fijas before update or delete on portal_propuesta_aprobaciones
  for each row execute function portal_historial_fijo();
