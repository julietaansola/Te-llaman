-- Te llaman: sedes (salas de espera) y turnos.
--
-- Quién accede a qué:
--  * El personal (rol authenticated) ve y administra solo las sedes que creó y sus turnos (RLS).
--  * Los pacientes no inician sesión: el servidor de la app actúa por ellos con service_role
--    y solo sobre el turno cuyo token secreto presentan. Por eso anon no recibe ningún permiso.

create table public.sedes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  nombre      text not null check (char_length(nombre) between 2 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  activa      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index sedes_owner_id_idx on public.sedes (owner_id);

alter table public.sedes enable row level security;
create policy "sedes_select_propias" on public.sedes for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "sedes_insert_propias" on public.sedes for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "sedes_update_propias" on public.sedes for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "sedes_delete_propias" on public.sedes for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.sedes to authenticated;

create table public.turnos (
  id              uuid primary key default gen_random_uuid(),
  sede_id         uuid not null references public.sedes(id) on delete cascade,
  dia             date not null,
  numero          integer not null check (numero > 0),
  token           text not null unique,
  alias           text check (char_length(alias) <= 40),
  aviso_visual    boolean not null default false,  -- la persona pidió aviso visual (hipoacusia, etc.)
  estado          text not null default 'esperando'
                  check (estado in ('esperando', 'llamado', 'atendido', 'ausente', 'cancelado')),
  box             text check (char_length(box) <= 30),
  llamados        integer not null default 0,
  creado_at       timestamptz not null default now(),
  llamado_at      timestamptz,
  confirmado_at   timestamptz,   -- la persona tocó "Voy en camino"
  finalizado_at   timestamptz,
  push_sub        jsonb,         -- suscripción Web Push del celular (solo la lee el servidor)
  unique (sede_id, dia, numero)
);

create index turnos_sede_dia_estado_idx on public.turnos (sede_id, dia, estado);

alter table public.turnos enable row level security;
create policy "turnos_select_de_mis_sedes" on public.turnos for select
  to authenticated using (
    exists (select 1 from public.sedes s where s.id = sede_id and s.owner_id = (select auth.uid()))
  );
create policy "turnos_update_de_mis_sedes" on public.turnos for update
  to authenticated using (
    exists (select 1 from public.sedes s where s.id = sede_id and s.owner_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.sedes s where s.id = sede_id and s.owner_id = (select auth.uid()))
  );

-- El personal no ve el token secreto ni la suscripción push de cada paciente,
-- y solo puede cambiar las columnas del llamado.
grant select (id, sede_id, dia, numero, alias, aviso_visual, estado, box, llamados,
              creado_at, llamado_at, confirmado_at, finalizado_at)
  on public.turnos to authenticated;
grant update (estado, box, llamados, llamado_at, finalizado_at)
  on public.turnos to authenticated;
