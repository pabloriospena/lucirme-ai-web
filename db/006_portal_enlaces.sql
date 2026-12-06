-- Portal: enlace opcional en cada entregable, para guías y reportes que ya viven en una página.
-- Cambio aditivo. No toca datos ni otras tablas.
-- PENDIENTE de aplicar. Orden: primero esta migración en la base de producción (con aprobación de Pablo), después unir el pull request.
alter table portal_entregables add column if not exists enlace text;
