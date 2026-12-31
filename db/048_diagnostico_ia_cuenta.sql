-- Diagnóstico de IA: quien lo crea usa su cuenta (31 dic 2026). Solo agrega una columna y se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
-- Quien responde sigue sin cuenta. Los diagnósticos creados antes quedan sin dueño y se abren con su enlace privado.

alter table diag_ia_equipos add column if not exists usuario_id uuid references usuarios(id) on delete set null;
create index if not exists diag_ia_equipos_usuario on diag_ia_equipos (usuario_id);
