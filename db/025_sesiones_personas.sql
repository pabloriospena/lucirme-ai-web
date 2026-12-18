-- Personas, corte C (Notion, Definición · Flujo y plan para personas, 3.8 y pantallas P10 y P11): sesiones y grabaciones.
-- Dos tipos (Pablo, 15 dic 2026): premium, en vivo y grabación solo para Premium; gratis, en vivo para todos y la repetición
-- solo para Premium. El día, la hora y la herramienta los decide Pablo antes de la primera sesión: aquí la fecha y el enlace
-- quedan vacíos hasta que él los cargue. La grabación vive en Vercel Blob privado, como el ebook: aquí va solo su ruta.
-- Los casos son una línea que mandan los suscriptores antes de la sesión. Nada se borra.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists sesiones_personas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  titulo text not null check (char_length(titulo) between 3 and 140),
  tema text,
  tipo text not null check (tipo in ('premium', 'gratis')),
  empieza_at timestamptz,
  duracion_min int not null default 60 check (duracion_min between 15 and 180),
  enlace_vivo text check (enlace_vivo is null or enlace_vivo ~ '^https://'),
  grabacion text,
  capitulos jsonb not null default '[]'::jsonb,
  recurso text check (recurso is null or char_length(recurso) <= 4000),
  resuelto text check (resuelto is null or char_length(resuelto) <= 600),
  publicada boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sesion_casos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  sesion_id uuid references sesiones_personas(id) on delete set null,
  texto text not null check (char_length(texto) between 3 and 300),
  created_at timestamptz not null default now()
);

create index if not exists sesion_casos_creado on sesion_casos (created_at desc);
