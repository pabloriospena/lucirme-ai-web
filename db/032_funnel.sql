-- Registro del funnel, partes 1 y 2, e inscripción a eventos gratis (Notion, Growth · El funnel completo, secciones 3, 4 y 6,
-- y Product · Web v2 · Personas, inscripción a eventos gratis con temas propuestos).
-- Un contacto por correo en minúsculas y un registro de lo que hizo. Los formularios escriben aquí antes que en MailerLite;
-- lo que nace en la base (cuenta, pasos, pagos, bajas, invitados, equipos, pruebas y patrocinios) lo anotan disparadores.
-- Un disparador que falla solo avisa: nunca tumba la cuenta, el pago ni lo que se esté guardando.
-- Nada se borra, salvo cuando la persona borra su cuenta. No trae la historia anterior.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.

create table if not exists contactos (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  nombre text,
  whatsapp text,
  empresa text,
  usuario_id uuid references usuarios(id) on delete cascade,
  -- Primer origen conocido.
  utm_source text,
  utm_medium text,
  utm_campaign text,
  pagina text,
  posthog_id text,
  -- Claves de las casillas aceptadas (src/data/autorizacion.ts). El texto y la fecha viven en autorizaciones.
  permisos text[] not null default '{}',
  baja_correo_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists eventos_funnel (
  id uuid primary key default gen_random_uuid(),
  contacto_id uuid references contactos(id) on delete cascade,
  equipo_id uuid references equipos(id) on delete cascade,
  tipo text not null check (tipo in (
    'correo', 'cuenta', 'primer_paso', 'paso', 'inscripcion', 'pago_iniciado', 'pago_rechazado', 'pago', 'renovacion', 'baja',
    'invitado', 'equipo_creado', 'miembro_entra', 'pedido_empresa', 'prueba', 'patrocinio')),
  frente text not null default 'personas' check (frente in ('personas', 'empresas', 'comparopoliza', 'descubre')),
  detalle jsonb not null default '{}',
  -- Página y UTM del momento.
  origen jsonb not null default '{}',
  -- Para no anotar dos veces lo mismo.
  clave text not null unique,
  -- Lo que hay que mandar a MailerLite. Se vacía al enviarse.
  mailerlite_pendiente jsonb,
  mailerlite_at timestamptz,
  mailerlite_intentos int not null default 0,
  fecha timestamptz not null default now(),
  check (contacto_id is not null or equipo_id is not null)
);
create index if not exists eventos_funnel_contacto on eventos_funnel (contacto_id);
create index if not exists eventos_funnel_tipo on eventos_funnel (tipo, fecha desc);
create index if not exists eventos_funnel_pendientes on eventos_funnel (fecha) where mailerlite_pendiente is not null;

create table if not exists inscripciones (
  id uuid primary key default gen_random_uuid(),
  evento text not null check (evento ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  titulo text not null,
  contacto_id uuid not null references contactos(id) on delete cascade,
  temas text[] not null default '{}',
  propuesta text check (propuesta is null or char_length(propuesta) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evento, contacto_id)
);

-- Anota un hecho y, si trae correo, crea o completa el contacto. Devuelve el id del hecho.
create or replace function funnel_anotar(p jsonb) returns uuid language plpgsql as $f$
declare
  v_email text := lower(nullif(btrim(p->>'email'), ''));
  v_usuario uuid := nullif(p->>'usuario_id', '')::uuid;
  v_equipo uuid := nullif(p->>'equipo_id', '')::uuid;
  v_contacto uuid;
  v_evento uuid;
  v_pendiente jsonb := case when jsonb_typeof(p->'mailerlite') = 'object' then p->'mailerlite' end;
begin
  if v_email is null and v_usuario is not null then
    select lower(email) into v_email from usuarios where id = v_usuario;
  end if;
  -- Los correos de relleno de una cuenta borrada no son personas.
  if v_email is not null and v_email not like '%@cuenta.invalid' then
    insert into contactos as c (email, nombre, whatsapp, empresa, usuario_id, utm_source, utm_medium, utm_campaign, pagina, posthog_id)
    values (v_email, nullif(btrim(p->>'nombre'), ''), nullif(btrim(p->>'whatsapp'), ''), nullif(btrim(p->>'empresa'), ''), v_usuario,
      nullif(p->>'utm_source', ''), nullif(p->>'utm_medium', ''), nullif(p->>'utm_campaign', ''), nullif(p->>'pagina', ''), nullif(p->>'posthog_id', ''))
    on conflict (email) do update set
      nombre = coalesce(c.nombre, excluded.nombre),
      whatsapp = coalesce(c.whatsapp, excluded.whatsapp),
      empresa = coalesce(c.empresa, excluded.empresa),
      usuario_id = coalesce(c.usuario_id, excluded.usuario_id),
      utm_source = case when c.utm_source is null and c.utm_medium is null and c.utm_campaign is null then excluded.utm_source else c.utm_source end,
      utm_medium = case when c.utm_source is null and c.utm_medium is null and c.utm_campaign is null then excluded.utm_medium else c.utm_medium end,
      utm_campaign = case when c.utm_source is null and c.utm_medium is null and c.utm_campaign is null then excluded.utm_campaign else c.utm_campaign end,
      pagina = coalesce(c.pagina, excluded.pagina),
      posthog_id = coalesce(c.posthog_id, excluded.posthog_id),
      updated_at = now()
    returning c.id into v_contacto;
  end if;
  if v_contacto is null and v_equipo is null then return null; end if;

  insert into eventos_funnel as e (contacto_id, equipo_id, tipo, frente, detalle, origen, clave, mailerlite_pendiente)
  values (v_contacto, v_equipo, p->>'tipo', coalesce(p->>'frente', 'personas'), coalesce(p->'detalle', '{}'::jsonb),
    jsonb_strip_nulls(jsonb_build_object('pagina', nullif(p->>'pagina', ''), 'utm_source', nullif(p->>'utm_source', ''),
      'utm_medium', nullif(p->>'utm_medium', ''), 'utm_campaign', nullif(p->>'utm_campaign', ''))),
    p->>'clave', v_pendiente)
  -- Repetir lo mismo no suma filas. Si trae un envío nuevo, reemplaza el anterior.
  on conflict (clave) do update set detalle = excluded.detalle, mailerlite_pendiente = excluded.mailerlite_pendiente,
    mailerlite_at = null, mailerlite_intentos = 0
    where excluded.mailerlite_pendiente is not null
  returning e.id into v_evento;
  if v_evento is null then select id into v_evento from eventos_funnel where clave = p->>'clave'; end if;
  return v_evento;
end $f$;

-- Cuenta nueva.
create or replace function funnel_de_usuarios() returns trigger language plpgsql as $f$
begin
  begin
    if tg_op = 'INSERT' then
      perform funnel_anotar(jsonb_build_object('email', new.email, 'usuario_id', new.id, 'tipo', 'cuenta', 'clave', 'cuenta:' || new.id));
    else
      -- El origen de la cuenta llega después de crearla (api/cuenta/origen).
      update contactos set utm_source = new.origen_utm_source, utm_medium = new.origen_utm_medium,
        utm_campaign = new.origen_utm_campaign, updated_at = now()
      where usuario_id = new.id and utm_source is null and utm_medium is null and utm_campaign is null;
      update eventos_funnel set origen = origen || jsonb_strip_nulls(jsonb_build_object('utm_source', new.origen_utm_source,
        'utm_medium', new.origen_utm_medium, 'utm_campaign', new.origen_utm_campaign))
      where clave = 'cuenta:' || new.id;
    end if;
  exception when others then raise warning 'funnel usuarios: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_usuarios after insert on usuarios for each row execute function funnel_de_usuarios();
create or replace trigger funnel_usuarios_origen after update of origen_at on usuarios for each row
  when (old.origen_at is null and new.origen_at is not null) execute function funnel_de_usuarios();

-- Primer paso y pasos aplicados.
create or replace function funnel_de_pasos() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.usuario_id,
      'tipo', case when exists (select 1 from avance_eventos a where a.usuario_id = new.usuario_id and a.tipo = 'paso' and a.clave <> new.clave)
        then 'paso' else 'primer_paso' end,
      'detalle', jsonb_build_object('paso', new.slug), 'clave', 'paso:' || new.usuario_id || ':' || new.clave));
  exception when others then raise warning 'funnel pasos: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_pasos after insert on avance_eventos for each row
  when (new.tipo = 'paso') execute function funnel_de_pasos();

-- Premium pagado con dinero (el canje con puntos no es un pago).
create or replace function funnel_de_premium_pagos() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.usuario_id,
      'tipo', case when exists (select 1 from premium_pagos x where x.usuario_id = new.usuario_id and x.id <> new.id and x.proveedor in ('wompi', 'polar'))
        then 'renovacion' else 'pago' end,
      'detalle', jsonb_build_object('producto', 'premium', 'proveedor', new.proveedor, 'meses', new.meses, 'monto', new.monto, 'moneda', new.moneda),
      'clave', 'premium:' || new.id));
  exception when others then raise warning 'funnel premium: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_premium_pagos after insert on premium_pagos for each row
  when (new.proveedor in ('wompi', 'polar')) execute function funnel_de_premium_pagos();

-- Compras sueltas y devoluciones. La suscripción de quien ya tiene cuenta se anota desde premium_pagos.
create or replace function funnel_de_compras() returns trigger language plpgsql as $f$
begin
  begin
    if new.estado = 'aprobada' and tg_op = 'INSERT' then
      if new.contenido_slug = 'suscripcion-lucirme' and new.proveedor = 'polar'
        and exists (select 1 from usuarios u where lower(u.email) = lower(new.email)) then
        return null;
      end if;
      perform funnel_anotar(jsonb_build_object('email', new.email, 'tipo', 'pago',
        'detalle', jsonb_build_object('producto', new.contenido_slug, 'proveedor', new.proveedor),
        'clave', 'compra:' || new.proveedor || ':' || new.transaccion || ':' || new.contenido_slug));
    elsif new.estado = 'revertida' then
      perform funnel_anotar(jsonb_build_object('email', new.email, 'tipo', 'baja',
        'detalle', jsonb_build_object('producto', new.contenido_slug, 'proveedor', new.proveedor, 'motivo', 'devolucion'),
        'clave', 'devolucion:' || new.proveedor || ':' || new.transaccion || ':' || new.contenido_slug));
    end if;
  exception when others then raise warning 'funnel compras: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_compras after insert or update of estado on compras for each row execute function funnel_de_compras();

-- Baja de Premium, con el motivo si la persona lo escribió.
create or replace function funnel_de_baja_premium() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.usuario_id, 'tipo', 'baja',
      'detalle', jsonb_strip_nulls(jsonb_build_object('producto', 'premium', 'motivo', new.motivo_cancelacion)),
      'clave', 'baja-premium:' || new.usuario_id || ':' || to_char(new.cancelada_at at time zone 'UTC', 'YYYY-MM-DD')));
  exception when others then raise warning 'funnel baja: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_baja_premium after update of cancelada_at on premium_personas for each row
  when (old.cancelada_at is null and new.cancelada_at is not null) execute function funnel_de_baja_premium();
create or replace trigger funnel_baja_premium_nueva after insert on premium_personas for each row
  when (new.cancelada_at is not null) execute function funnel_de_baja_premium();

-- Teams: empresa que se registra, pagos, bajas y personas que entran.
create or replace function funnel_de_empresa() returns trigger language plpgsql as $f$
begin
  begin
    if tg_op = 'INSERT' then
      perform funnel_anotar(jsonb_build_object('email', new.creada_por, 'equipo_id', new.equipo_id, 'tipo', 'equipo_creado', 'frente', 'empresas',
        'empresa', (select nombre from equipos where id = new.equipo_id),
        'nombre', (select nombre from equipo_miembros where equipo_id = new.equipo_id and email = new.creada_por),
        'detalle', jsonb_strip_nulls(jsonb_build_object('personas', new.personas, 'pais', new.pais, 'plan', new.plan)),
        'clave', 'equipo:' || new.equipo_id));
    else
      perform funnel_anotar(jsonb_build_object('email', new.creada_por, 'equipo_id', new.equipo_id, 'tipo', 'baja', 'frente', 'empresas',
        'detalle', jsonb_strip_nulls(jsonb_build_object('producto', 'teams', 'motivo', new.motivo_cancelacion)),
        'clave', 'baja-teams:' || new.equipo_id || ':' || to_char(new.cancelada_at at time zone 'UTC', 'YYYY-MM-DD')));
    end if;
  exception when others then raise warning 'funnel empresa: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_empresa after insert on equipo_empresas for each row execute function funnel_de_empresa();
create or replace trigger funnel_empresa_baja after update of cancelada_at on equipo_empresas for each row
  when (old.cancelada_at is null and new.cancelada_at is not null) execute function funnel_de_empresa();

create or replace function funnel_de_equipo_pagos() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object(
      'email', coalesce(nullif(new.correo_factura, ''), (select creada_por from equipo_empresas where equipo_id = new.equipo_id)),
      'equipo_id', new.equipo_id, 'frente', 'empresas',
      'tipo', case when exists (select 1 from equipo_pagos x where x.equipo_id = new.equipo_id and x.id <> new.id) then 'renovacion' else 'pago' end,
      'detalle', jsonb_build_object('producto', 'teams', 'plan', new.plan, 'concepto', new.concepto, 'proveedor', new.proveedor,
        'meses', new.meses, 'personas', new.personas, 'monto', new.monto, 'moneda', new.moneda),
      'clave', 'teams:' || new.id));
  exception when others then raise warning 'funnel pago teams: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_equipo_pagos after insert on equipo_pagos for each row execute function funnel_de_equipo_pagos();

create or replace function funnel_de_miembros() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('email', new.email, 'nombre', new.nombre, 'equipo_id', new.equipo_id, 'frente', 'empresas',
      'tipo', 'miembro_entra', 'detalle', jsonb_build_object('rol', new.rol), 'clave', 'miembro:' || new.id));
  exception when others then raise warning 'funnel miembro: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_miembros after update of primer_ingreso_at on equipo_miembros for each row
  when (old.primer_ingreso_at is null and new.primer_ingreso_at is not null) execute function funnel_de_miembros();

-- Persona que llegó invitada.
create or replace function funnel_de_referidos() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.referido_id, 'tipo', 'invitado',
      'detalle', jsonb_build_object('invito', new.aliado_id), 'clave', 'invitado:' || new.referido_id));
  exception when others then raise warning 'funnel invitado: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_referidos after insert on referidos for each row execute function funnel_de_referidos();

-- LuciRMe Descubre: prueba calificada y solicitud de patrocinio.
create or replace function funnel_de_pruebas() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.usuario_id, 'tipo', 'prueba', 'frente', 'descubre',
      'detalle', jsonb_build_object('proyecto', (select slug from pruebas where id = new.prueba_id), 'nota', new.nota),
      'clave', 'prueba:' || new.prueba_id || ':' || new.usuario_id));
  exception when others then raise warning 'funnel prueba: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_pruebas after insert on prueba_respuestas for each row execute function funnel_de_pruebas();

create or replace function funnel_de_patrocinios() returns trigger language plpgsql as $f$
begin
  begin
    perform funnel_anotar(jsonb_build_object('email', new.correo, 'nombre', new.contacto, 'empresa', new.datos->>'marca',
      'tipo', 'patrocinio', 'frente', 'descubre', 'detalle', jsonb_build_object('solicitud', new.id), 'clave', 'patrocinio:' || new.id));
  exception when others then raise warning 'funnel patrocinio: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_patrocinios after insert on patrocinios for each row execute function funnel_de_patrocinios();

-- Casillas de correo de Mi cuenta: es un permiso, así que queda como correo dejado.
create or replace function funnel_de_preferencias() returns trigger language plpgsql as $f$
declare v_contacto uuid;
begin
  begin
    perform funnel_anotar(jsonb_build_object('usuario_id', new.usuario_id, 'tipo', 'correo',
      'detalle', jsonb_build_object('formulario', new.clave), 'clave', 'casilla:' || new.usuario_id || ':' || new.clave));
    update contactos set permisos = array(select distinct unnest(permisos || array[new.clave])), updated_at = now()
    where usuario_id = new.usuario_id;
  exception when others then raise warning 'funnel casilla: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_preferencias after insert or update of activa on preferencias for each row
  when (new.activa and new.clave in ('correos-contenido', 'avisos-pruebas')) execute function funnel_de_preferencias();

-- Casilla aceptada en un formulario: se anota en el contacto, si ya existe.
create or replace function funnel_de_autorizaciones() returns trigger language plpgsql as $f$
begin
  begin
    update contactos set permisos = array(select distinct unnest(permisos || array[new.formulario])), updated_at = now()
    where email = lower(new.email);
  exception when others then raise warning 'funnel autorizacion: %', sqlerrm;
  end;
  return null;
end $f$;
create or replace trigger funnel_autorizaciones after insert on autorizaciones for each row execute function funnel_de_autorizaciones();
