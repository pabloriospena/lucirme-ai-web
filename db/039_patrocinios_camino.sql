-- Caminos patrocinados (Notion, Plan · Caminos patrocinados, 25 dic 2026). Una marca paga 7 días, de lunes a domingo,
-- por un camino. Solo agrega. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- recibida: espera respuesta. aceptada: aparta la semana; con marca propia queda lista y con marca de fuera espera el pago.
create table if not exists patrocinios_camino (
  id uuid primary key default gen_random_uuid(),
  estado text not null default 'recibida' check (estado in ('recibida', 'aceptada', 'descartada')),
  camino text not null,
  semana date not null check (extract(isodow from semana) = 1),
  propia boolean not null default false,
  marca text not null,
  frase text not null,
  enlace text not null,
  contacto text,
  correo text,
  monto_cop int not null default 50000 check (monto_cop >= 0),
  -- wompi:<id de la transacción>. Una sola vez por solicitud.
  pago_id text,
  pagado_at timestamptz,
  anulado_at timestamptz,
  -- Código del enlace privado del informe.
  informe text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Un solo patrocinador por camino y por semana.
create unique index if not exists patrocinios_camino_semana
  on patrocinios_camino (camino, semana) where estado = 'aceptada' and anulado_at is null;

-- Cifras del informe: solo sumas, sin nada de las personas.
create table if not exists patrocinio_camino_cifras (
  patrocinio_id uuid not null references patrocinios_camino(id) on delete cascade,
  evento text not null check (evento in ('abrio', 'paso', 'termino', 'clic')),
  paso int not null default 0,
  n int not null default 0,
  primary key (patrocinio_id, evento, paso)
);
