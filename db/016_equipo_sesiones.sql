-- Guías y sesiones por equipo (Web v2, tarea del 14 dic 2026). Solo agrega una tabla.
-- Las guías entregadas, los talleres y las reuniones con cada equipo. Las crea quien administra; las ve todo el equipo.
-- Nada se borra: se archiva. La llave compuesta impide mezclar equipos, como en db/012.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

create table if not exists equipo_sesiones (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  tipo text not null check (tipo in ('guia','taller','reunion')),
  titulo text not null check (char_length(titulo) between 1 and 160),
  fecha date, -- sin fecha es "por cuadrar"
  hecha boolean not null default false,
  resumen text not null default '' check (char_length(resumen) <= 600),
  enlace text not null default '' check (char_length(enlace) <= 500),
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  unique (equipo_id, id)
);
create index if not exists equipo_sesiones_equipo on equipo_sesiones (equipo_id, fecha);
