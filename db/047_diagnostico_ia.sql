-- Diagnóstico de uso de IA para equipos (30 dic 2026). Solo agrega tablas y se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
-- No se guarda nombre ni correo de quien responde, ni el texto que escribe en la práctica o en la pregunta propia.

create table if not exists diag_ia_equipos (
  id uuid primary key default gen_random_uuid(),
  -- La dirección para responder: /d/<slug>.
  slug text not null unique,
  -- Huella de la llave privada con la que quien lo creó abre el informe.
  llave text not null,
  nombre text not null,
  invitados int not null default 0,
  idioma int not null default 2 check (idioma between 0 and 2),
  areas jsonb not null default '[]',
  practica boolean not null default true,
  pregunta text not null default '',
  plan text not null default 'gratis' check (plan in ('gratis', 'completo')),
  ola int not null default 1 check (ola between 1 and 2),
  abierto boolean not null default true,
  acciones jsonb not null default '{}',
  creado_at timestamptz not null default now()
);

create table if not exists diag_ia_respuestas (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references diag_ia_equipos(id) on delete cascade,
  ola int not null default 1,
  datos jsonb not null,
  creado_at timestamptz not null default now()
);
create index if not exists diag_ia_respuestas_de on diag_ia_respuestas (equipo_id, ola);
