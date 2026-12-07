-- Pagos sin depender de quién cobra (Web v2, 7 dic 2026). Solo agrega tablas.
-- compras: lo que avisa cada proveedor, para dar el acceso cuando la persona cree su cuenta.
-- contenido_pago: el texto de pago. Vive aquí y no en el repositorio, que es público.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
create table if not exists compras (
  proveedor text not null,
  transaccion text not null,
  contenido_slug text not null,
  email text not null,
  estado text not null default 'aprobada' check (estado in ('aprobada','revertida')),
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  primary key (proveedor, transaccion, contenido_slug)
);
create index if not exists compras_email on compras (lower(email));

create table if not exists contenido_pago (
  slug text primary key,
  titulo text not null,
  secciones jsonb not null default '[]',
  publicado boolean not null default false,
  actualizado_at timestamptz not null default now()
);
