-- LuciRMe Descubre (antes Gana puntos, Notion, Definición · Descubre, cortes 1 y 2, 21 dic 2026): proyectos que las personas prueban,
-- responden y califican, y los puntos que ganan por eso. Solo agrega. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

create table if not exists pruebas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  linea text not null,
  enlace text not null,
  pasos jsonb not null default '[]',
  minutos int not null check (minutos > 0),
  puntos int not null default 100 check (puntos > 0),
  cupo int not null check (cupo > 0),
  -- Cupos ya usados. Se sube en la misma instrucción que guarda la respuesta, para no pasarse del cupo.
  tomados int not null default 0 check (tomados >= 0),
  cierra date,
  estado text not null default 'borrador' check (estado in ('borrador', 'abierto', 'cerrado')),
  tipo text not null default 'tuyo' check (tipo in ('tuyo', 'recomendado', 'patrocinado')),
  marca text,
  por_que text,
  comision boolean not null default false,
  preguntas jsonb not null default '[]',
  -- Código que muestra la marca en un proyecto patrocinado.
  codigo text,
  -- Imagen propia para cuando se comparte la página. Sin ella sale la del sitio.
  imagen text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Para una base donde la tabla se creó antes de que existiera la columna.
alter table pruebas add column if not exists imagen text;

-- Cuando la persona toca Probar: su respuesta de antes y la hora, para saber cuánto tardó en responder.
create table if not exists prueba_inicios (
  prueba_id uuid not null references pruebas(id) on delete cascade,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  antes text not null,
  empezada_at timestamptz not null default now(),
  primary key (prueba_id, usuario_id)
);

create table if not exists prueba_respuestas (
  id uuid primary key default gen_random_uuid(),
  prueba_id uuid not null references pruebas(id) on delete cascade,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  nombre text not null default '',
  respuestas jsonb not null,
  nota int not null check (nota between 1 and 5),
  -- Textos abiertos normalizados, para ver si el mismo texto aparece en dos cuentas.
  huellas text[] not null default '{}',
  puntos int not null default 0 check (puntos >= 0),
  estado text not null default 'valida' check (estado in ('valida', 'anulada')),
  motivo text,
  correcciones int not null default 0,
  enviada_at timestamptz not null default now(),
  unique (prueba_id, usuario_id)
);
create index if not exists prueba_respuestas_usuario on prueba_respuestas (usuario_id);

-- El detector de atípicos ya congela invitaciones y redes. Se suma el origen 'prueba' (referencia = id de la respuesta).
alter table puntos_congelados drop constraint if exists puntos_congelados_origen_check;
alter table puntos_congelados add constraint puntos_congelados_origen_check check (origen in ('invitacion', 'redes', 'prueba'));

-- Cuánto de cada canje salió de puntos ganados probando. Van aparte de los de invitar porque el canje pide
-- un mínimo de invitados (Pablo, 21 dic 2026). Los canjes anteriores quedan en cero.
alter table canjes add column if not exists puntos_pruebas int not null default 0 check (puntos_pruebas >= 0);
alter table premium_pagos add column if not exists puntos_pruebas int not null default 0 check (puntos_pruebas >= 0);
