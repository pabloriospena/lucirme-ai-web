-- Laboratorios interactivos por camino (Notion, Laboratorios interactivos por camino v2). Solo agrega. Se puede
-- correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- Instrucciones internas de la IA. Viven solo en la base porque el repo es público y una parte es de pago.
create table if not exists laboratorio_instrucciones (
  lab text not null,
  parte text not null check (parte in ('comun', 'gratis', 'avanzada')),
  texto text not null,
  actualizado_at timestamptz not null default now(),
  primary key (lab, parte)
);

-- Lo que cada persona generó. No se guarda el texto que pegó (CV, transcripción, fuentes), solo el resultado.
create table if not exists laboratorio_resultados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  lab text not null,
  titulo text not null,
  resultado jsonb not null,
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create index if not exists laboratorio_resultados_de on laboratorio_resultados (usuario_id, lab, creado_at desc);

-- Límite diario por persona y laboratorio. n es el número del uso en el día de Colombia.
create table if not exists laboratorio_usos (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  lab text not null,
  dia date not null,
  n int not null,
  primary key (usuario_id, lab, dia, n)
);

-- El primer uso de cada laboratorio suma puntos de aprender.
alter table avance_eventos drop constraint if exists avance_eventos_tipo_check;
alter table avance_eventos add constraint avance_eventos_tipo_check check (tipo in ('paso', 'prompt', 'camino', 'laboratorio'));
