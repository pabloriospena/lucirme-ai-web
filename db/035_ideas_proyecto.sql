-- Ideas de proyectos que llegan desde /proyectos/nuevo (24 dic 2026). Pablo las aprueba o las rechaza en /proyectos/ideas
-- y a las aprobadas les guarda el enlace del prototipo. Nada se envía solo a quien escribe. Solo agrega.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el sí de Pablo.
create table if not exists ideas_proyecto (
  id uuid primary key default gen_random_uuid(),
  -- prototipo: aprobada y con el enlace del prototipo guardado.
  estado text not null default 'nueva' check (estado in ('nueva', 'aprobada', 'rechazada', 'prototipo')),
  nombre text not null,
  correo text not null check (correo = lower(correo)),
  datos jsonb not null,
  prototipo_url text check (prototipo_url is null or prototipo_url like 'https://%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (estado <> 'prototipo' or prototipo_url is not null)
);
create index if not exists ideas_proyecto_estado on ideas_proyecto (estado, created_at desc);
