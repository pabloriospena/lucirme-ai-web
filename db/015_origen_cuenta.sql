-- Origen de la cuenta (Web v2, 9 dic 2026). Solo agrega columnas, se puede correr más de una vez.
-- Guarda el primer UTM con el que llegó la persona, para medir qué canal trae cuentas e invitaciones.
-- No guarda la dirección IP ni nada más del enlace. Solo fuente, medio y campaña, en minúsculas y sin tildes.
-- Aplicar en producción solo con el visto bueno de Pablo y con /privacidad ya publicada con este tratamiento.
alter table usuarios add column if not exists origen_utm_source text;
alter table usuarios add column if not exists origen_utm_medium text;
alter table usuarios add column if not exists origen_utm_campaign text;
alter table usuarios add column if not exists origen_at timestamptz;
