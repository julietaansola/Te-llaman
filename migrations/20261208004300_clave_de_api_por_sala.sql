-- Clave de API por sala, para que el sistema del consultorio pueda sacar números y llamar
-- sin que nadie toque el panel. Solo se guarda el hash SHA-256 de la clave; la clave completa
-- se muestra una única vez al generarla.
alter table public.sedes add column api_clave_hash text unique;
alter table public.sedes add column api_clave_pista text check (char_length(api_clave_pista) <= 8);
alter table public.sedes add column api_clave_creada_at timestamptz;
