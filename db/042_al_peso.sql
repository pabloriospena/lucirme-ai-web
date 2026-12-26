-- Al Peso (gastos e ingresos). Solo agrega una tabla. Se puede correr más de una vez.
-- Aplicar en producción antes de publicar, y solo con el visto bueno de Pablo.

-- Un documento por persona: sus movimientos, correcciones y topes. No se guardan los correos ni números de
-- cuenta o de tarjeta. version evita que un correo que entra pise un cambio hecho en la pantalla.
create table if not exists al_peso (
  usuario_id uuid primary key references usuarios(id) on delete cascade,
  datos jsonb not null default '{}',
  version int not null default 0,
  -- La parte de antes de la @ de la dirección propia para reenviar alertas.
  codigo text unique,
  -- El código que manda Gmail para autorizar el reenvío, para mostrárselo a su dueño.
  confirmacion_gmail text,
  actualizado_at timestamptz not null default now()
);
