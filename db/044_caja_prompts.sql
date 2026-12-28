-- Mi caja de prompts (28 dic 2026). Solo agrega una tabla. Se puede correr más de una vez.
-- Guarda lo que la persona escribió en los huecos de cada prompt. Se borra con la cuenta.

create table if not exists caja_prompts (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  prompt_id text not null,
  valores jsonb not null check (jsonb_typeof(valores) = 'object'),
  actualizado_at timestamptz not null default now(),
  primary key (usuario_id, prompt_id)
);
