-- Pago parcial con puntos (Web v2, regla de Reglas LuciRMe sección 3, 8 dic 2026). Solo agrega.
-- Va después de 013_puntos.sql. Al pagar con puntos y dinero, los puntos se reservan al crear el cobro
-- y se gastan cuando el aviso de pago llega aprobado. Si el pago no se completa, la reserva vence sola.
-- Se puede correr más de una vez. Aplicar en producción antes de encender el pago parcial, y solo con el visto bueno de Pablo.
alter table canjes add column if not exists referencia text;
create unique index if not exists canjes_referencia on canjes (referencia) where referencia is not null;

create table if not exists canje_reservas (
  referencia text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  contenido_slug text not null references contenidos(slug),
  puntos_invitacion int not null check (puntos_invitacion >= 0),
  puntos_aprendizaje int not null check (puntos_aprendizaje >= 0),
  monto_centavos int not null check (monto_centavos > 0),
  created_at timestamptz not null default now()
);
create index if not exists canje_reservas_usuario on canje_reservas (usuario_id, contenido_slug);
