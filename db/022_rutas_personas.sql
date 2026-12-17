-- Personas, corte A (Notion, Definición · Flujo y plan para personas, 3.2 a 3.5 y 4): las respuestas del arranque
-- de 5 preguntas con las que se arma la ruta sin IA. Una fila por cuenta; cambiar la ruta la reemplaza sin tocar el avance.
-- La tarea que le quita tiempo solo se guarda si aceptó la casilla, para buscar patrones (corte D). La persona las borra
-- desde Mi cuenta. Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists rutas_personas (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  segmento text check (segmento is null or segmento in ('negocio', 'empresa', 'producto', 'buscando')),
  temas text[] not null default '{}' check (cardinality(temas) <= 2),
  ia text check (ia is null or ia in ('chatgpt', 'claude', 'gemini', 'copilot', 'ninguna')),
  ritmo text check (ritmo is null or ritmo in ('15m', '1h', '2h')),
  caminos text[] not null default '{}',
  tarea text check (tarea is null or char_length(tarea) between 1 and 300),
  autoriza_patrones boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
