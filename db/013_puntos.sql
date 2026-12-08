-- Canje de puntos (Web v2, regla aprobada por Pablo el 8 dic 2026, Reglas sección 3). Solo agrega una tabla.
-- El origen de cada punto ya se sabe: por invitar sale de referidos y por aprender de avance_eventos.
-- Aquí queda cuánto de cada origen se gastó en cada canje. numero impide gastar dos veces a la vez.
-- Se puede correr más de una vez. Aplicar en producción antes de encender el canje, y solo con el visto bueno de Pablo.
create table if not exists canjes (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  numero int not null,
  contenido_slug text not null references contenidos(slug),
  puntos_invitacion int not null check (puntos_invitacion >= 0),
  puntos_aprendizaje int not null check (puntos_aprendizaje >= 0),
  created_at timestamptz not null default now(),
  primary key (usuario_id, numero),
  unique (usuario_id, contenido_slug)
);
