-- Cuántas veces se toca cada opción de Lucki, por día. Sirve para ordenar las opciones y decir cuál es lo más visto
-- (Pablo, 25 dic 2026). Sin datos de personas: ni cuenta, ni correo, ni dirección IP.
create table if not exists lucki_toques (
  opcion text not null check (char_length(opcion) <= 20),
  dia date not null default (now() at time zone 'America/Bogota')::date,
  n integer not null default 0,
  primary key (opcion, dia)
);
