-- Impulsores, piloto Los primeros 10 (Notion, Product · Qué falta para lanzar LuciRMe, sección Impulsores, 1 ene 2027).
-- Los negocios que apoyan van aparte de usuarios y aliados. La ficha se enlaza con la cuenta de quien la llena y su
-- código es el mismo código de invitación de esa cuenta. Comprar con puntos es una meta: las ofertas quedan sin puntos.
-- Solo agrega. Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el sí de Pablo.
create table if not exists impulsores (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references usuarios(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 60),
  para_quien text not null check (char_length(para_quien) between 2 and 100),
  enlace text not null check (enlace like 'https://%' and char_length(enlace) <= 200),
  instagram text not null default '' check (char_length(instagram) <= 30),
  red text check (red in ('instagram', 'tiktok', 'facebook')),
  post_url text check (char_length(post_url) <= 300),
  historia boolean not null default false,
  fotos int not null default 0 check (fotos between 0 and 4),
  video_url text check (char_length(video_url) <= 300),
  estado text not null default 'inscrito' check (estado in ('inscrito', 'enviado', 'publicado', 'retirado')),
  autorizo_version text not null,
  cupo_desde timestamptz not null default now(),
  enviado_at timestamptz,
  publicado_at timestamptz,
  premium_hasta date,
  created_at timestamptz not null default now()
);

-- Lo que vende cada impulsor. Los puntos quedan vacíos hasta que Pablo apruebe el canje.
create table if not exists impulsor_ofertas (
  impulsor_id uuid primary key references impulsores(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 100),
  descripcion text not null default '',
  puntos int check (puntos > 0),
  estado text not null default 'vitrina' check (estado in ('vitrina', 'canjeable'))
);

-- Visitas por su enlace, toques en Conocer y veces que comparten su ficha, sumadas por día. Sin personas.
create table if not exists impulsor_conteo (
  impulsor_id uuid not null references impulsores(id) on delete cascade,
  tipo text not null check (tipo in ('visita', 'boton', 'compartida')),
  dia date not null default (now() at time zone 'America/Bogota')::date,
  n int not null default 0,
  primary key (impulsor_id, tipo, dia)
);

-- El mes de regalo queda como un pago de Premium de proveedor regalo, en cero.
alter table premium_pagos drop constraint if exists premium_pagos_proveedor_check;
alter table premium_pagos add constraint premium_pagos_proveedor_check check (proveedor in ('wompi', 'polar', 'puntos', 'invitados', 'regalo'));

-- Convocatoria abierta (Notion, Product · Roadmap LuciRMe, reto mensual). Un negocio se postula con tres datos,
-- su contacto y la casilla. La votación viene después y no tiene tablas todavía.
create table if not exists convocatoria_postulaciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references usuarios(id) on delete set null,
  email text not null check (char_length(email) <= 160),
  whatsapp text not null default '' check (char_length(whatsapp) <= 30),
  negocio text not null check (char_length(negocio) between 2 and 100),
  problema text not null check (char_length(problema) between 5 and 400),
  compartir_con text not null check (char_length(compartir_con) between 2 and 160),
  autorizo_version text not null,
  mes date not null default date_trunc('month', now() at time zone 'America/Bogota')::date,
  created_at timestamptz not null default now()
);
-- Una postulación por correo y mes. Si vuelve a enviar, reemplaza la anterior.
create unique index if not exists convocatoria_una_por_mes on convocatoria_postulaciones (email, mes);
