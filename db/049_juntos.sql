-- Hagámoslo juntos (1 ene 2027): quién contó que ya compartió, qué proyectos se compartieron, los votos de en qué usar los
-- puntos y lo que la gente propone. Sin correos ni direcciones IP: sin cuenta, persona es un número al azar del navegador.
-- Solo agrega. Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el sí de Pablo.
create table if not exists juntos_marcas (
  tipo text not null check (tipo in ('compartio', 'proyecto', 'voto')),
  clave text not null default '' check (char_length(clave) <= 60),
  persona text not null check (char_length(persona) between 10 and 50),
  usuario_id uuid references usuarios(id) on delete cascade,
  dia date not null default (now() at time zone 'America/Bogota')::date,
  primary key (tipo, clave, persona)
);

-- Lo que alguien propone para canjear. No se muestra hasta que Pablo lo aprueba en /sesiones/admin.
create table if not exists juntos_propuestas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  texto text not null check (char_length(texto) between 2 and 60),
  estado text not null default 'nueva' check (estado in ('nueva', 'aprobada', 'oculta')),
  created_at timestamptz not null default now()
);
create unique index if not exists juntos_propuestas_una on juntos_propuestas (usuario_id, lower(texto));
