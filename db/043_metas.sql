-- Metas y propósitos del año (26 dic 2026). Solo agrega tablas. Se puede correr más de una vez.
-- La 042 es de Al Peso, en su rama. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

create table if not exists metas_perfil (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  nombre text not null default '',
  actualizado_at timestamptz not null default now()
);

-- Cada compra es un pase. El código sirve para regalarlo y para los cupos de pareja y familia.
create table if not exists metas_pases (
  id uuid primary key default gen_random_uuid(),
  transaccion text not null unique,
  comprador_id uuid references usuarios(id) on delete set null,
  -- El correo del pago. Con él se reconoce a quien pagó sin cuenta o borró la suya.
  comprador_email text not null default '',
  plan text not null check (plan in ('personal', 'pareja', 'familia')),
  centavos int not null,
  codigo text not null unique,
  regalo boolean not null default false,
  nombres jsonb not null default '[]',
  estado text not null default 'aprobada' check (estado in ('aprobada', 'revertida')),
  creado_at timestamptz not null default now()
);
create index if not exists metas_pases_de on metas_pases (comprador_id);

-- Cada cuenta está en un solo pase a la vez.
create table if not exists metas_miembros (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  pase_id uuid not null references metas_pases(id) on delete cascade,
  titular boolean not null default false,
  creado_at timestamptz not null default now()
);
create index if not exists metas_miembros_de on metas_miembros (pase_id);

create table if not exists metas_items (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  datos jsonb not null,
  compartida boolean not null default false,
  creado_at timestamptz not null default now()
);
create index if not exists metas_items_de on metas_items (usuario_id);

create table if not exists metas_avances (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references metas_items(id) on delete cascade,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  cantidad numeric not null check (cantidad > 0),
  quien text not null default '',
  dia date not null,
  creado_at timestamptz not null default now()
);
create index if not exists metas_avances_de on metas_avances (item_id, creado_at);

-- Cortesía que pidió Pablo (26 dic 2026): su cuenta entra con el plan Familia sin cobro. Se reconoce por el correo
-- verificado la primera vez que abre la app con sesión. El código de cupos se sortea aquí, porque el repo es público.
insert into metas_pases (transaccion, comprador_email, plan, centavos, codigo)
select 'cortesia-pablo-metas', 'pablo@lucirme.com', 'familia', 0,
  'M27 ' || upper(substr(c, 1, 4)) || ' ' || upper(substr(c, 5, 4))
from (select replace(gen_random_uuid()::text, '-', '') as c) x
on conflict (transaccion) do nothing;
