-- Racha diaria y puntos (Web v2, Avance fácil y rápido, 7 dic 2026). Un registro por logro.
-- La racha y el día libre no se guardan: se calculan (src/lib/avance.ts). dia es la fecha en Colombia.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.
create table if not exists avance_eventos (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  clave text not null,
  tipo text not null check (tipo in ('paso','prompt','camino')),
  slug text,
  dia date not null,
  puntos int not null,
  cuenta_racha boolean not null default true,
  celebrado_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (usuario_id, clave)
);

-- Lo que ya estaba aplicado: suma puntos, no cuenta para la racha y no se celebra.
insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, cuenta_racha, celebrado_at)
select usuario_id, 'paso:' || contenido_slug, 'paso', contenido_slug,
       (actualizado_at at time zone 'America/Bogota')::date, 10, false, now()
from progreso where estado = 'aplicada'
on conflict (usuario_id, clave) do nothing;

with gratis(camino, paso) as (
  values
    ('presentaciones','presentaciones-con-ia'),
    ('informacion-y-sintesis','guia-notebooklm'),
    ('informacion-y-sintesis','guia-deepresearch'),
    ('product-management','ruta-product-paso-0'),
    ('product-management','ruta-product-paso-1'),
    ('product-management','ruta-product-paso-2'),
    ('product-management','ruta-product-paso-3'),
    ('product-management','ruta-product-paso-4'),
    ('carrera-profesional','cv-con-ia'),
    ('carrera-profesional','job-prompt-ai'),
    ('imagenes-y-videos','crear-imagenes-ia')
)
insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, cuenta_racha, celebrado_at)
select p.usuario_id, 'camino:' || g.camino, 'camino', g.camino,
       (max(p.actualizado_at) at time zone 'America/Bogota')::date, 50, false, now()
from gratis g join progreso p on p.contenido_slug = g.paso and p.estado = 'aplicada'
group by p.usuario_id, g.camino
having count(*) = (select count(*) from gratis t where t.camino = g.camino)
on conflict (usuario_id, clave) do nothing;
