-- Inscripciones marcadas como robot (lib/robots.ts). Quedan aparte: no entran a la lista de la clase ni a MailerLite, y
-- desde /sesiones/admin se puede recuperar la que sea de una persona. Solo agrega; se puede correr más de una vez.
-- Sin esta tabla no se marca a nadie y el formulario sigue como antes. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists inscripciones_sospechosas (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  -- Vacío cuando es la lista de espera, sin evento abierto.
  evento text not null default '',
  titulo text,
  nombre text,
  temas text[] not null default '{}',
  propuesta text check (propuesta is null or char_length(propuesta) <= 200),
  motivos text[] not null,
  -- Clave de la casilla que aceptó (src/data/autorizacion.ts).
  casilla text not null,
  pagina text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  intentos int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  recuperada_at timestamptz,
  unique (email, evento)
);
