-- Claves que usa el servidor (la de Gemini). Sin politicas: solo entra el rol de servicio.
create table if not exists public.ajustes_servidor (k text primary key, v text not null, cambiada timestamptz not null default now());
alter table public.ajustes_servidor enable row level security;
revoke all on public.ajustes_servidor from anon, authenticated;
grant select, insert, update, delete on public.ajustes_servidor to service_role;
