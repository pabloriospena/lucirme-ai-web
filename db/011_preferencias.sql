-- Casillas de Mi cuenta (Web v2, Cierre 4, 7 dic 2026). Solo agrega una tabla.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
create table if not exists preferencias (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  clave text not null,
  activa boolean not null,
  actualizado_at timestamptz not null default now(),
  primary key (usuario_id, clave)
);
