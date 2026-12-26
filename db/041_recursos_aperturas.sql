-- Cuántas veces se abre cada recurso, por día. Sirve para Lo más abierto de /recursos (Pablo, 26 dic 2026).
-- Sin datos de personas: ni cuenta, ni correo, ni dirección IP. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists recursos_aperturas (
  recurso text not null check (char_length(recurso) <= 80),
  dia date not null default (now() at time zone 'America/Bogota')::date,
  n integer not null default 0,
  primary key (recurso, dia)
);
