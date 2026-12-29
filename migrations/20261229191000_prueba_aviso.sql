-- Reserva atómica por turno compartida entre instancias del servidor.
-- No modifica estado, llamados ni marcas de atención o confirmación.
alter table public.turnos
  add column prueba_push_at timestamptz not null default 'epoch'::timestamptz;
