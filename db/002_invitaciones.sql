-- Fase 3, parte 1: código de invitación de cada persona.
-- Cambio aditivo (columna nueva, nula). Ya aplicado en las ramas main y preview de Neon el 1 dic 2026.
alter table usuarios add column if not exists codigo_invitacion text unique;
