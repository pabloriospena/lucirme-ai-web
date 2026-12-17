-- Personas, corte B (Notion, Definición · Flujo y plan para personas, 3.6, 3.7 y 3.9): Premium, el plan único.
-- Una fila por cuenta con lo pagado y la cancelación, y una fila por pago para la historia y la factura.
-- El acceso al contenido de pago sigue en derechos (origen suscripcion), con hasta = fin de lo pagado más 7 días de gracia
-- en pesos. En dólares Polar lo abre y lo cierra con sus avisos, como hasta hoy.
-- Nada se borra al vencer o cancelar. Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
create table if not exists premium_personas (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  proveedor text not null check (proveedor in ('wompi', 'polar')),
  pagado_hasta date,
  polar_suscripcion text unique,
  cancelada_at timestamptz,
  motivo_cancelacion text check (motivo_cancelacion is null or char_length(motivo_cancelacion) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists premium_pagos (
  id text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  proveedor text not null check (proveedor in ('wompi', 'polar')),
  meses int not null check (meses in (1, 3, 12)),
  monto numeric not null,
  moneda text not null check (moneda in ('COP', 'USD')),
  referencia text not null,
  pagado_hasta date not null,
  created_at timestamptz not null default now()
);

create index if not exists premium_pagos_usuario on premium_pagos (usuario_id);
