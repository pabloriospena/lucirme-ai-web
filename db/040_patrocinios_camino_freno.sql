-- Patrocinio con freno (25 dic 2026). La marca paga sin revisión previa y quien administra puede bajarlo y devolver
-- el pago. Solo agrega. Se puede correr más de una vez. Necesita db/039.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- bajado_at: se quitó desde el panel. devuelto_at: el dinero ya volvió a la marca (a mano o anulado en Wompi).
alter table patrocinios_camino add column if not exists bajado_at timestamptz;
alter table patrocinios_camino add column if not exists devuelto_at timestamptz;
