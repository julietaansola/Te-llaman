-- Ejecutar con psql en una base de pruebas vacía, desde este archivo.
\set ON_ERROR_STOP on
begin;
create table public.turnos (
  estado text, llamados integer, llamado_at timestamptz, confirmado_at timestamptz
);
\ir ../migrations/20261221220000_confirmacion_por_llamado.sql
insert into public.turnos values ('llamado', 1, now(), now());
do $$
begin
  update public.turnos set llamados = 2, estado = 'llamado', llamado_at = now();
  if exists (select from public.turnos where confirmado_at is not null) then
    raise exception 'El rellamado heredó una confirmación';
  end if;
  update public.turnos set confirmado_at = now() where llamados = 1 and estado = 'llamado';
  if found then raise exception 'Se aceptó una confirmación vencida'; end if;
  update public.turnos set confirmado_at = now() where llamados = 2;
  update public.turnos set estado = 'atendido';
  if exists (select from public.turnos where confirmado_at is null) then
    raise exception 'Se perdió la confirmación al finalizar';
  end if;
  update public.turnos set estado = 'esperando';
  if exists (select from public.turnos where confirmado_at is not null or llamado_at is not null) then
    raise exception 'La vuelta a la cola conservó el llamado';
  end if;
end;
$$;
rollback;
