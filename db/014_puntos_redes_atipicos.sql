-- Puntos por redes, puntos congelados y canjes revocables (Web v2, Reglas LuciRMe sección 3, 9 dic 2026).
-- Solo agrega. Va después de la 013 y se aplican juntas. Se puede correr más de una vez.
-- Aplicar en producción antes de encender el canje, y solo con el visto bueno de Pablo.

-- Cuánto de cada canje salió de redes, y si un canje se revocó. Un canje revocado devuelve sus puntos.
alter table canjes add column if not exists puntos_redes int not null default 0 check (puntos_redes >= 0);
alter table canjes add column if not exists revocado_at timestamptz;
-- Un canje revocado deja volver a canjear el mismo contenido: la unicidad solo vale para los canjes vigentes.
alter table canjes drop constraint if exists canjes_usuario_id_contenido_slug_key;
create unique index if not exists canjes_uno_por_contenido on canjes (usuario_id, contenido_slug) where revocado_at is null;

-- Puntos por redes, una sola vez por acción. Del pantallazo solo se guarda su huella, nunca la imagen.
create table if not exists puntos_redes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  accion text not null check (accion in ('seguir-instagram', 'seguir-tiktok', 'seguir-facebook', 'seguir-linkedin', 'comentar-codigo')),
  puntos int not null check (puntos > 0),
  huella text,
  referencia text,
  usuario_red text,
  created_at timestamptz not null default now(),
  unique (usuario_id, accion)
);
create index if not exists puntos_redes_huella on puntos_redes (huella) where huella is not null;
create index if not exists puntos_redes_referencia on puntos_redes (referencia) where referencia is not null;

-- Puntos que el detector de atípicos congeló. Solo esos puntos dejan de contar; Pablo los libera o los revoca.
-- referencia es el id de la persona invitada (origen invitacion) o el de la fila de puntos_redes (origen redes).
create table if not exists puntos_congelados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  origen text not null check (origen in ('invitacion', 'redes')),
  referencia uuid not null,
  motivo text not null,
  estado text not null default 'congelado' check (estado in ('congelado', 'liberado', 'revocado')),
  created_at timestamptz not null default now(),
  resuelto_at timestamptz,
  unique (origen, referencia)
);
create index if not exists puntos_congelados_pendientes on puntos_congelados (estado) where estado = 'congelado';
