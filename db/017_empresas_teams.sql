-- LuciRMe Teams para empresas, corte A (definición del 15 dic 2026, construido el 16 dic con el sí de Pablo).
-- Una empresa crea su equipo sola, cuenta qué le quita tiempo y recibe un plan armado con IA. Sin cobro todavía.
-- Solo agrega tablas. Los equipos creados a mano por Pablo no tienen fila aquí y siguen igual.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- Datos de la empresa que creó su equipo desde /empresas/empezar.
-- estado prueba: el equipo arma su plan pero no suma personas hasta que Pablo lo activa.
create table if not exists equipo_empresas (
  equipo_id uuid primary key references equipos(id) on delete cascade,
  creada_por text not null check (creada_por = lower(creada_por)),
  cargo text not null default '' check (char_length(cargo) <= 120),
  personas int not null check (personas between 1 and 5000),
  pais text not null check (char_length(pais) between 2 and 60),
  plan text check (plan in ('autonomo', 'asincrono', 'en-vivo')),
  estado text not null default 'prueba' check (estado in ('prueba', 'activa')),
  activada_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists equipo_empresas_creada_por on equipo_empresas (creada_por);

-- Lo que la empresa cuenta en la bienvenida. bloque es el siguiente por llenar (6 = terminado).
create table if not exists equipo_onboarding (
  equipo_id uuid primary key references equipos(id) on delete cascade,
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object'),
  bloque int not null default 1 check (bloque between 1 and 6),
  terminado_at timestamptz,
  actualizado_at timestamptz not null default now()
);

-- Un plan por equipo. origen ia: lo armó Gemini. origen base: la plantilla por sector, cuando la IA no respondió.
-- Nada del plan llega al equipo hasta que el líder lo aprueba.
create table if not exists equipo_planes (
  equipo_id uuid primary key references equipos(id) on delete cascade,
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  origen text not null check (origen in ('ia', 'base')),
  modelo text not null default '',
  estado text not null default 'borrador' check (estado in ('borrador', 'aprobado')),
  regeneraciones int not null default 0 check (regeneraciones between 0 and 3),
  generado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now(),
  aprobado_at timestamptz,
  aprobado_por text
);
