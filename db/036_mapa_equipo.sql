-- Mapa de IA del equipo, corte 1 (Notion, Definición · Mapa de conocimiento de IA para equipos, 24 dic 2026).
-- Solo agrega tablas. Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el sí de Pablo.

-- Lo que el equipo decidió sobre un bloque: lo agregó al mapa o dijo Ahora no. bloque es el slug del camino.
-- Lo que viene del plan y de los proyectos guiados no se guarda aquí, se calcula al leer.
create table if not exists equipo_bloques (
  equipo_id uuid not null references equipos(id) on delete cascade,
  bloque text not null check (char_length(bloque) between 2 and 80),
  area text not null check (area in ('base', 'ventas', 'marketing', 'operaciones', 'finanzas', 'servicio', 'talento')),
  estado text not null check (estado in ('en-mapa', 'descartado')),
  motivo text check (motivo is null or motivo in ('ya-lo-hice', 'no-me-sirve', 'mas-adelante')),
  miembro_id uuid,
  cambiado_at timestamptz not null default now(),
  primary key (equipo_id, bloque)
);

-- Bloques que un equipo pide porque no existen. Pablo les cambia el estado en /equipo/admin. No promete fecha.
create table if not exists equipo_bloque_solicitudes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  miembro_id uuid,
  area text not null check (area in ('base', 'ventas', 'marketing', 'operaciones', 'finanzas', 'servicio', 'talento')),
  que text not null check (char_length(que) between 3 and 600),
  cada text check (cada is null or cada in ('dia', 'semana', 'mes')),
  tema text check (tema is null or char_length(tema) <= 40),
  estado text not null default 'pedido' check (estado in ('pedido', 'revision', 'construccion', 'listo')),
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  retirada_at timestamptz
);
create index if not exists equipo_bloque_solicitudes_de on equipo_bloque_solicitudes (equipo_id) where retirada_at is null;
