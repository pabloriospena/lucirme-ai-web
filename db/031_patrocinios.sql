-- Patrocinio en Descubre (Reglas sección 3 y Notion, Definición · Descubre, 22 dic 2026): formulario propio de la marca,
-- premio, redes y las solicitudes de quienes quieren patrocinar. Solo agrega. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- completo: las preguntas fijas y hasta 3 propias. propio: la marca reemplaza las fijas abiertas por las suyas.
alter table pruebas add column if not exists formulario text not null default 'completo' check (formulario in ('completo', 'propio'));
alter table pruebas add column if not exists premio_usd numeric(8,2) not null default 0 check (premio_usd >= 0);
alter table pruebas add column if not exists premio_ganadores int not null default 0 check (premio_ganadores between 0 and 5);
-- Sin sorteo: un premio por azar pide permiso de Coljuegos.
alter table pruebas add column if not exists premio_forma text not null default 'primeras' check (premio_forma in ('primeras', 'elige'));
alter table pruebas add column if not exists redes jsonb not null default '{}';

-- Lo que una empresa pide desde /descubre/patrocinar. No se cobra al enviar. Con ella se crea el borrador del proyecto.
create table if not exists patrocinios (
  id uuid primary key default gen_random_uuid(),
  estado text not null default 'recibida' check (estado in ('recibida', 'aceptada', 'descartada')),
  contacto text not null,
  correo text not null,
  datos jsonb not null,
  prueba_id uuid references pruebas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
