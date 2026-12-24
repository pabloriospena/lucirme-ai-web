-- Servicios que funcionan solos (Propuesta Express y comparador). Solo agrega tablas. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- Lo que genera cada persona. No se guardan las notas, audios ni archivos que envió, solo el resultado.
create table if not exists servicio_resultados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  servicio text not null,
  titulo text not null,
  resultado jsonb not null,
  desbloqueado_por text check (desbloqueado_por in ('pago', 'puntos', 'plan')),
  desbloqueado_at timestamptz,
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create index if not exists servicio_resultados_de on servicio_resultados (usuario_id, servicio, creado_at desc);

-- Pagos en pesos. tipo uno abre un resultado (usado_en) y tipo mes deja el plan hasta la fecha.
create table if not exists servicio_pagos (
  transaccion text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  servicio text not null,
  tipo text not null check (tipo in ('uno', 'mes')),
  centavos int not null,
  estado text not null default 'aprobada' check (estado in ('aprobada', 'revertida')),
  usado_en uuid,
  hasta timestamptz,
  creado_at timestamptz not null default now()
);
create index if not exists servicio_pagos_de on servicio_pagos (usuario_id, servicio);

-- Marca propia para lo que se entrega.
create table if not exists servicio_marca (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  datos jsonb not null default '{}',
  actualizado_at timestamptz not null default now()
);
