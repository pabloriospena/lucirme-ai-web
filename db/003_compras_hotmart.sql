-- Avisos de compra de Hotmart. Una fila por transacción. Si la persona aún no tiene cuenta, la compra queda
-- pendiente y se aplica cuando crea su cuenta con ese correo. Cambio aditivo, aplicado en main y preview de Neon el 1 dic 2026.
create table if not exists compras_hotmart (
  transaccion text primary key,
  email text not null,
  contenido_slug text not null,
  estado text not null default 'aprobada' check (estado in ('aprobada','reembolsada')),
  created_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create index if not exists compras_hotmart_email_idx on compras_hotmart (lower(email));
