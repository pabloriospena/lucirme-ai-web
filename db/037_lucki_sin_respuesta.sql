-- Temas que Lucki no supo responder (25 dic 2026). Sin texto de la pregunta ni datos de la persona.
create table if not exists lucki_sin_respuesta (
  id bigint generated always as identity primary key,
  tema text not null check (char_length(tema) between 4 and 60),
  dia date not null default (now() at time zone 'America/Bogota')::date
);
