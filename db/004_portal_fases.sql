-- Portal: fases, archivado, avances, archivos y sin borrado en cascada. Aprobado por Pablo el 3 dic 2026.
create table if not exists portal_fases (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete restrict,
  nombre text not null,
  orden bigint generated always as identity,
  archivado_at timestamptz,
  unique (proyecto_id, nombre)
);

alter table portal_clientes add column if not exists archivado_at timestamptz;
alter table portal_proyectos add column if not exists archivado_at timestamptz;

alter table portal_entregables add column if not exists fase_id uuid references portal_fases(id) on delete restrict;
alter table portal_entregables add column if not exists responsable text not null default 'Pablo';
alter table portal_entregables add column if not exists archivado_at timestamptz;
alter table portal_entregables alter column fase drop not null;

alter table portal_decisiones add column if not exists fase_id uuid references portal_fases(id) on delete restrict;
alter table portal_decisiones add column if not exists archivado_at timestamptz;
-- Una decisión se puede crear en una línea y recibir las opciones después. El cliente no la ve hasta tener dos.
alter table portal_decisiones drop constraint if exists portal_decisiones_opciones_check;
alter table portal_decisiones alter column opciones set default '{}';

alter table portal_pendientes add column if not exists fase_id uuid references portal_fases(id) on delete restrict;
alter table portal_pendientes add column if not exists detalle text;
alter table portal_pendientes add column if not exists fecha date;
alter table portal_pendientes add column if not exists devuelto_at timestamptz;
alter table portal_pendientes add column if not exists archivado_at timestamptz;

-- Lo que ya existía pasa a la tabla de fases.
insert into portal_fases (proyecto_id, nombre)
  select proyecto_id, fase from portal_entregables where fase is not null group by proyecto_id, fase order by min(orden)
  on conflict (proyecto_id, nombre) do nothing;
update portal_entregables e set fase_id = f.id from portal_fases f
  where e.fase_id is null and f.proyecto_id = e.proyecto_id and f.nombre = e.fase;
insert into portal_fases (proyecto_id, nombre)
  select distinct proyecto_id, 'General' from (
    select proyecto_id from portal_decisiones where fase_id is null
    union all select proyecto_id from portal_pendientes where fase_id is null
  ) s on conflict (proyecto_id, nombre) do nothing;
update portal_decisiones d set fase_id = f.id from portal_fases f
  where d.fase_id is null and f.proyecto_id = d.proyecto_id and f.nombre = 'General';
update portal_pendientes p set fase_id = f.id from portal_fases f
  where p.fase_id is null and f.proyecto_id = p.proyecto_id and f.nombre = 'General';

create table if not exists portal_avances (
  id bigint generated always as identity primary key,
  proyecto_id uuid not null references portal_proyectos(id) on delete restrict,
  entregable_id uuid references portal_entregables(id) on delete restrict,
  decision_id uuid references portal_decisiones(id) on delete restrict,
  pendiente_id uuid references portal_pendientes(id) on delete restrict,
  nombre text not null,
  email text not null,
  texto text not null,
  creado_at timestamptz not null default now(),
  leido_admin_at timestamptz,
  check (num_nonnulls(entregable_id, decision_id, pendiente_id) = 1)
);

create table if not exists portal_archivos (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references portal_proyectos(id) on delete restrict,
  entregable_id uuid references portal_entregables(id) on delete restrict,
  decision_id uuid references portal_decisiones(id) on delete restrict,
  pendiente_id uuid references portal_pendientes(id) on delete restrict,
  nombre text not null,
  tipo text not null,
  bytes integer not null check (bytes > 0 and bytes <= 4194304),
  ruta text not null unique,
  subido_por text not null,
  email text not null,
  subido_at timestamptz not null default now(),
  archivado_at timestamptz,
  check (num_nonnulls(entregable_id, decision_id, pendiente_id) = 1)
);

-- Nada se borra en cascada.
alter table portal_proyectos drop constraint if exists portal_proyectos_cliente_id_fkey;
alter table portal_proyectos add constraint portal_proyectos_cliente_id_fkey foreign key (cliente_id) references portal_clientes(id) on delete restrict;
alter table portal_entregables drop constraint if exists portal_entregables_proyecto_id_fkey;
alter table portal_entregables add constraint portal_entregables_proyecto_id_fkey foreign key (proyecto_id) references portal_proyectos(id) on delete restrict;
alter table portal_decisiones drop constraint if exists portal_decisiones_proyecto_id_fkey;
alter table portal_decisiones add constraint portal_decisiones_proyecto_id_fkey foreign key (proyecto_id) references portal_proyectos(id) on delete restrict;
alter table portal_pendientes drop constraint if exists portal_pendientes_proyecto_id_fkey;
alter table portal_pendientes add constraint portal_pendientes_proyecto_id_fkey foreign key (proyecto_id) references portal_proyectos(id) on delete restrict;
alter table portal_aprobaciones drop constraint if exists portal_aprobaciones_decision_id_fkey;
alter table portal_aprobaciones add constraint portal_aprobaciones_decision_id_fkey foreign key (decision_id) references portal_decisiones(id) on delete restrict;

-- El historial de aprobaciones solo admite filas nuevas.
create or replace function portal_historial_fijo() returns trigger language plpgsql as $$
begin
  raise exception 'El historial de aprobaciones no se cambia ni se borra';
end $$;
drop trigger if exists portal_aprobaciones_fijas on portal_aprobaciones;
create trigger portal_aprobaciones_fijas before update or delete on portal_aprobaciones
  for each row execute function portal_historial_fijo();
