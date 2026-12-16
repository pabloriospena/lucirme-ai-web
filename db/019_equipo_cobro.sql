-- LuciRMe Teams para empresas, corte C (definición del 15 dic 2026): pagar el plan en la web con Wompi o Polar,
-- mejorar, renovar y cancelar. Precios en Reglas sección 3. Solo agrega columnas y tablas.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el visto bueno de Pablo.

-- Datos para la factura que hace Pablo o su contador por cada pago (decisión 6), y el estado del periodo pagado.
-- pagado_hasta: último día pagado. El acceso dura 7 días más, de gracia.
-- plan_siguiente y cambio_el: bajar de plan aplica al terminar lo pagado.
alter table equipo_empresas add column if not exists razon_social text check (char_length(razon_social) <= 160);
alter table equipo_empresas add column if not exists nit text check (char_length(nit) <= 40);
alter table equipo_empresas add column if not exists correo_factura text check (correo_factura = lower(correo_factura));
alter table equipo_empresas add column if not exists pagado_hasta date;
alter table equipo_empresas add column if not exists plan_siguiente text check (plan_siguiente in ('autonomo', 'asincrono'));
alter table equipo_empresas add column if not exists cambio_el date;
alter table equipo_empresas add column if not exists cancelada_at timestamptz;
alter table equipo_empresas add column if not exists motivo_cancelacion text check (char_length(motivo_cancelacion) <= 300);
alter table equipo_empresas add column if not exists polar_suscripcion text;
-- Personas que cubre lo pagado. Si el equipo crece a mitad del periodo, en pesos se paga lo que falta del periodo.
alter table equipo_empresas add column if not exists personas_pagadas int check (personas_pagadas between 1 and 5000);

-- Cada pago confirmado, una sola vez. Guarda los datos de factura del momento para que Pablo facture.
create table if not exists equipo_pagos (
  id text primary key,
  equipo_id uuid not null references equipos(id) on delete cascade,
  proveedor text not null check (proveedor in ('wompi', 'polar')),
  concepto text not null default 'plan' check (concepto in ('plan', 'personas')),
  plan text not null check (plan in ('autonomo', 'asincrono')),
  meses int not null check (meses between 1 and 12),
  personas int not null check (personas between 1 and 5000),
  monto bigint not null check (monto >= 0),
  moneda text not null check (moneda in ('COP', 'USD')),
  referencia text not null default '',
  razon_social text not null default '',
  nit text not null default '',
  correo_factura text not null default '',
  pagado_hasta date not null,
  facturado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists equipo_pagos_equipo on equipo_pagos (equipo_id, created_at);

-- Quién abrió el pago de Polar, para reconocer su aviso por el correo. Polar no devuelve el equipo.
create table if not exists equipo_checkouts (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  email text not null check (email = lower(email)),
  plan text not null check (plan in ('autonomo', 'asincrono')),
  created_at timestamptz not null default now()
);
create index if not exists equipo_checkouts_email on equipo_checkouts (email, created_at);
