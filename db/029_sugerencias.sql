-- Plan con IA, cortes 3 y 4 (Notion, Definición · Arranque, plan armado con IA y sugerencias con progreso, 6.2 y 6.4):
-- sugerencias de qué seguir, por reglas y sin IA en este corte. Una fila por sugerencia.
-- dueno_id: en personas, el id de la cuenta (usuarios.id); en empresas, el id del equipo (equipos.id). Toda lectura y
-- escritura pasa por src/lib/sugerencias.ts, que siempre filtra por espacio y dueño: lo de uno no se ve desde otro.
-- El progreso no se guarda: se calcula al leer con lo que ya se mide (pasos, tareas, compras). Aquí solo va lo que no se
-- mide en otra parte: cuándo se abrió, el La usé de guías y recursos, y la etapa de un conector.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists sugerencias (
  id uuid primary key default gen_random_uuid(),
  espacio text not null check (espacio in ('personas', 'empresas', 'proyectos')),
  dueno_id uuid not null,
  miembro_id uuid,
  pieza_id text not null check (char_length(pieza_id) between 3 and 160),
  por text not null check (char_length(por) between 1 and 300),
  origen text not null check (origen in ('reglas', 'ia', 'pablo')),
  recomendada boolean not null default false,
  estado text not null check (estado in ('sugerida', 'agregada', 'en-curso', 'hecha', 'descartada', 'vencida')),
  motivo text check (motivo is null or motivo in ('ya-lo-hice', 'no-me-sirve', 'mas-adelante')),
  -- Etapa de un conector: 0 Por evaluar, 1 En configuración, 2 Activo. En Teams no hay otra parte donde se guarde.
  etapa int not null default 0 check (etapa between 0 and 2),
  parametros_version int not null,
  modelo text,
  creada_at timestamptz not null default now(),
  agregada_at timestamptz,
  abierta_at timestamptz,
  usada_at timestamptz,
  hecha_at timestamptz,
  descartada_at timestamptz,
  vencida_at timestamptz
);

-- Una sola sugerencia activa por dueño y pieza.
create unique index if not exists sugerencias_activa on sugerencias (espacio, dueno_id, pieza_id)
  where estado in ('sugerida', 'agregada', 'en-curso');
create index if not exists sugerencias_dueno on sugerencias (espacio, dueno_id);
