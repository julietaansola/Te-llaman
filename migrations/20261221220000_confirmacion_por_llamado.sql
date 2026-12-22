-- La confirmación pertenece a un intento, aunque cambie el box al volver a llamar.
-- El personal sigue sin permiso de escritura sobre confirmado_at.
create function public.tl_reiniciar_confirmacion()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.llamados is distinct from old.llamados or new.estado = 'esperando' then
    new.confirmado_at := null;
  end if;
  if new.estado = 'esperando' then
    new.llamado_at := null;
  end if;
  return new;
end;
$$;

create trigger tl_confirmacion_por_llamado
before update of llamados, estado on public.turnos
for each row execute function public.tl_reiniciar_confirmacion();
