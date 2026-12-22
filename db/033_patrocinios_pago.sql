-- Pago del patrocinio con Wompi (Notion, Definición · Descubre, 22 dic 2026). Solo agrega. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
alter table patrocinios add column if not exists monto_cop int check (monto_cop >= 35000);
-- wompi:<id de la transacción>. Una sola vez por solicitud.
alter table patrocinios add column if not exists pago_id text;
alter table patrocinios add column if not exists pagado_at timestamptz;
alter table patrocinios add column if not exists anulado_at timestamptz;
