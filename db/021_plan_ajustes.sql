-- LuciRMe Teams para empresas, corte E (definición del 15 dic 2026, 3.5 Revisión y aprobación del plan):
-- en el plan Asíncrono, Pablo deja ajustes sugeridos al plan de la empresa en 72 horas. Cada ajuste aparece en el plan
-- con su nombre y botones Aceptar o Descartar. Aceptar cambia la iniciativa; los proyectos ya empezados no se tocan.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists equipo_plan_ajustes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  iniciativa_id text check (iniciativa_id is null or char_length(iniciativa_id) <= 40),
  titulo text check (titulo is null or char_length(titulo) between 1 and 140),
  como text check (como is null or char_length(como) between 1 and 800),
  fase text check (fase is null or fase in ('exploracion', 'piloto', 'adopcion', 'optimizacion')),
  comentario text not null check (char_length(comentario) between 1 and 600),
  autor text not null default 'Pablo' check (char_length(autor) between 1 and 80),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptado', 'descartado')),
  created_at timestamptz not null default now(),
  resuelto_at timestamptz
);
create index if not exists equipo_plan_ajustes_equipo on equipo_plan_ajustes (equipo_id, created_at);
