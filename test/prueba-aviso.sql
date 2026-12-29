-- Ejecutar únicamente en la base vacía de CI.
\set ON_ERROR_STOP on
begin;
create table public.turnos (
  estado text, llamados integer, llamado_at timestamptz, confirmado_at timestamptz
);
\ir ../migrations/20261221220000_confirmacion_por_llamado.sql
insert into public.turnos values ('esperando', 2, null, null);
\ir ../migrations/20261229191000_prueba_aviso.sql
do $$
begin
  update public.turnos set prueba_push_at = now()
    where estado = 'esperando' and prueba_push_at < now() - interval '60 seconds';
  if not found then raise exception 'No pudo reservar la primera prueba'; end if;
  update public.turnos set prueba_push_at = now()
    where estado = 'esperando' and prueba_push_at < now() - interval '60 seconds';
  if found then raise exception 'Se admitió un segundo envío inmediato'; end if;
  if not exists (select 1 from public.turnos where estado = 'esperando' and llamados = 2
    and llamado_at is null and confirmado_at is null) then
    raise exception 'La reserva modificó el turno';
  end if;
  update public.turnos set prueba_push_at = now() + interval '61 seconds'
    where estado = 'esperando' and prueba_push_at < now() + interval '1 second';
  if not found then raise exception 'No habilitó un reintento al minuto'; end if;
end;
$$;
rollback;
