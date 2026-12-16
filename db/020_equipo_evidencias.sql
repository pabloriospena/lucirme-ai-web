-- LuciRMe Teams para empresas, corte D (definición del 15 dic 2026, 3.8 Día a día, y fase 1 del plan de pymes, puntos 4 y 5):
-- evidencia en menos de un minuto con minutos ahorrados, validación del líder o del líder de su área, caso de la semana
-- y lectura de la semana del líder. Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.

-- Rol Líder de área (decisión 9 de Pablo, 15 dic 2026): valida las evidencias de su área y elige el caso de la semana.
alter table equipo_miembros drop constraint if exists equipo_miembros_rol_check;
alter table equipo_miembros add constraint equipo_miembros_rol_check check (rol in ('lider', 'lider-area', 'responsable', 'integrante'));

-- Una evidencia: qué hizo, antes y después en una línea, minutos ahorrados por semana, mejora de 1 a 5 y un enlace opcional.
-- Sin archivos: la subida de archivos de la empresa espera la validación del asesor legal.
-- area: la del autor al subirla, para que la vea y la valide el líder de esa área aunque la persona cambie de área después.
-- caso_semana: el lunes de la semana en que se eligió como caso de la semana. Uno por equipo y semana.
create table if not exists equipo_evidencias (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  miembro_id uuid not null,
  area text check (area in ('ventas', 'marketing', 'operaciones', 'finanzas', 'servicio', 'talento')),
  que text not null check (char_length(que) between 1 and 500),
  antes_despues text not null check (char_length(antes_despues) between 1 and 300),
  minutos int not null check (minutos between 0 and 2400),
  mejora int not null check (mejora between 1 and 5),
  enlace text check (enlace is null or (char_length(enlace) <= 500 and enlace like 'https://%')),
  estado text not null default 'por-revisar' check (estado in ('por-revisar', 'validada', 'devuelta')),
  nota text not null default '' check (char_length(nota) <= 500),
  revisada_por uuid,
  revisada_at timestamptz,
  caso_semana date,
  created_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  foreign key (equipo_id, miembro_id) references equipo_miembros (equipo_id, id) on delete cascade
);
create index if not exists equipo_evidencias_equipo on equipo_evidencias (equipo_id, created_at);
create unique index if not exists equipo_evidencias_caso on equipo_evidencias (equipo_id, caso_semana) where caso_semana is not null;
