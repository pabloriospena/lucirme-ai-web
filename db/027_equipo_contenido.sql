-- Edición de equipos (Web v2, 18 dic 2026). Solo agrega una columna y amplía un límite.
-- Una guía puede llevar su texto completo, que el equipo lee en /equipo/[equipo]/guia/[sesion]. El resumen sigue siendo la tarjeta del inicio.
-- Las tareas nuevas no necesitan cambios en la base: viven en equipo_proyectos.tareas, como las de los proyectos guiados.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

alter table equipo_sesiones add column if not exists contenido text not null default '';
alter table equipo_sesiones drop constraint if exists equipo_sesiones_contenido_check;
alter table equipo_sesiones add constraint equipo_sesiones_contenido_check check (char_length(contenido) <= 20000);

-- El resumen pasa de 600 a 1200 caracteres.
alter table equipo_sesiones drop constraint if exists equipo_sesiones_resumen_check;
alter table equipo_sesiones add constraint equipo_sesiones_resumen_check check (char_length(resumen) <= 1200);
