-- Contadores por hora para frenar spam de números y intentos de adivinar la contraseña.
-- La clave ya incluye la hora (y un hash, nunca la IP ni el correo en claro).
-- Solo los escribe el servidor. authenticated no tiene permisos: con RLS y sin política, tampoco entra.
create table public.cupos (
  clave text primary key,
  n integer not null check (n >= 0)
);

alter table public.cupos enable row level security;
