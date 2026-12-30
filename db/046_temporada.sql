-- Productos de temporada (30 dic 2026): regalos, tarjetas de familia, amigo secreto y kits. Solo agrega tablas y se
-- puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

create table if not exists temporada_pedidos (
  id uuid primary key default gen_random_uuid(),
  producto text not null,
  -- El secreto del enlace que se manda. No sale en buscadores ni se puede adivinar.
  token text not null unique,
  -- Huella de la llave que queda en el navegador de quien lo armó.
  duenio text not null,
  email text not null default '',
  datos jsonb not null default '{}',
  fotos int not null default 0,
  estado text not null default 'sin-pagar' check (estado in ('sin-pagar', 'pagado', 'revertido')),
  transaccion text unique,
  centavos int not null default 0,
  creado_at timestamptz not null default now(),
  pagado_at timestamptz
);
create index if not exists temporada_pedidos_sin_pagar on temporada_pedidos (estado, creado_at);

-- Lo que suman otras personas: mensajes de la familia y participantes del amigo secreto.
create table if not exists temporada_aportes (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references temporada_pedidos(id) on delete cascade,
  clave text not null unique,
  datos jsonb not null default '{}',
  foto boolean not null default false,
  creado_at timestamptz not null default now()
);
create index if not exists temporada_aportes_de on temporada_aportes (pedido_id, creado_at);
