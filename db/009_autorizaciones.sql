-- Registro de autorizaciones de datos (Web v2, aprobado por Pablo el 7 dic 2026).
-- Solo agrega filas: cada aceptación queda con su fecha, la versión y el texto que se mostró.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
create table if not exists autorizaciones (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  formulario text not null,
  version text not null,
  texto text not null,
  aceptado_at timestamptz not null default now()
);

create index if not exists autorizaciones_email on autorizaciones (email);
