-- Base de datos de cuentas (Web LuciRMe v2, Fase 2). Neon, proyecto lucirme-web, base lucirme.
-- Ya aplicada en las ramas main y preview de Neon el 30 nov 2026. Se guarda aquí como registro.
-- Identidad en Clerk, derechos y progreso aquí. Nada de contraseñas.
create extension if not exists pgcrypto;

create table organizaciones (
  id uuid primary key default gen_random_uuid(),
  clerk_org_id text unique,
  nombre text not null,
  created_at timestamptz not null default now()
);

create table usuarios (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  email text not null,
  rol text not null default 'persona' check (rol in ('persona','empresa','aliado_comercial','aliado_contenido')),
  organizacion_id uuid references organizaciones(id),
  autorizacion_datos_at timestamptz,
  created_at timestamptz not null default now()
);

create table contenidos (
  slug text primary key,
  tipo text not null check (tipo in ('guia','clase','curso','ruta','herramienta','articulo')),
  tema text,
  hotmart_id text,
  created_at timestamptz not null default now()
);

create table derechos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  contenido_slug text not null references contenidos(slug),
  origen text not null check (origen in ('compra','invitacion','suscripcion','regalo','empresa','compartido','gratis')),
  desde timestamptz not null default now(),
  hasta timestamptz,
  referencia_externa text,
  unique (usuario_id, contenido_slug, origen)
);

create table progreso (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  contenido_slug text not null references contenidos(slug),
  estado text not null default 'desbloqueada' check (estado in ('desbloqueada','abierta','leida','aplicada')),
  actualizado_at timestamptz not null default now(),
  primary key (usuario_id, contenido_slug)
);

create table referidos (
  id uuid primary key default gen_random_uuid(),
  aliado_id uuid not null references usuarios(id) on delete cascade,
  referido_id uuid not null unique references usuarios(id) on delete cascade,
  fuente text,
  created_at timestamptz not null default now()
);

create index on derechos (usuario_id);
create index on progreso (usuario_id);
create index on referidos (aliado_id);
