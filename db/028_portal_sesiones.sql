-- Guías y sesiones en el portal de proyectos a la medida (19 dic 2026). Solo agrega una tabla.
-- Lo mismo que equipo_sesiones (db/016 y db/027), pero por proyecto del portal: guías entregadas, talleres y reuniones.
-- Las escribe quien administra; las ve quien tiene acceso al proyecto. Nada se borra: se archiva.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

create table if not exists portal_sesiones (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete cascade,
  tipo text not null check (tipo in ('guia','taller','reunion')),
  titulo text not null check (char_length(titulo) between 1 and 160),
  fecha date, -- sin fecha es "por cuadrar"
  hecha boolean not null default false,
  resumen text not null default '' check (char_length(resumen) <= 1200),
  contenido text not null default '' check (char_length(contenido) <= 20000),
  enlace text not null default '' check (char_length(enlace) <= 500),
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);
create index if not exists portal_sesiones_proyecto on portal_sesiones (proyecto_id, fecha);
