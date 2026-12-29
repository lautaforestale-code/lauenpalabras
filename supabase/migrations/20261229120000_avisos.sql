-- El tiron por dia: a que telefono y a que hora avisar. Solo entra el rol de servicio.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create table public.suscripciones (
  punto text primary key check (char_length(punto) between 20 and 1000),
  hora time not null,
  zona text not null,
  ultimo date,
  creada timestamptz not null default now()
);
alter table public.suscripciones enable row level security;
revoke all on public.suscripciones from public, anon, authenticated;
grant select, insert, update, delete on public.suscripciones to service_role;

-- Clave interna entre la base y las funciones. Se genera aca y no se muestra.
insert into public.ajustes_servidor (k, v) values ('secreto', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (k) do nothing;

-- Si la hora de hoy ya paso, empieza manana.
create function public.guardar_suscripcion(p_punto text, p_hora time, p_zona text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.suscripciones (punto, hora, zona, ultimo)
  values (p_punto, p_hora, p_zona, case when (now() at time zone p_zona)::time >= p_hora then (now() at time zone p_zona)::date end)
  on conflict (punto) do update set hora = excluded.hora, zona = excluded.zona, ultimo = excluded.ultimo;
$$;
-- Marca y devuelve a quien le toca ahora. Marcar primero evita avisar dos veces.
create function public.tirones_pendientes() returns setof text
language sql security invoker set search_path = '' as $$
  update public.suscripciones s set ultimo = (now() at time zone s.zona)::date
  where s.ultimo is distinct from (now() at time zone s.zona)::date
    and (now() at time zone s.zona)::time >= s.hora
    and (now() at time zone s.zona) < (now() at time zone s.zona)::date + s.hora + interval '2 hours'
  returning s.punto;
$$;
revoke all on function public.guardar_suscripcion(text, time, text), public.tirones_pendientes() from public, anon, authenticated;
grant execute on function public.guardar_suscripcion(text, time, text), public.tirones_pendientes() to service_role;

-- Cada cinco minutos: si a alguien le toca, llama a la funcion avisos.
create schema if not exists private;
create function private.tirar() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.suscripciones s where s.ultimo is distinct from (now() at time zone s.zona)::date
      and (now() at time zone s.zona)::time >= s.hora and (now() at time zone s.zona) < (now() at time zone s.zona)::date + s.hora + interval '2 hours') then
    perform net.http_post(url := 'https://ctsyueqfdyfmcglfakrl.supabase.co/functions/v1/avisos', body := '{}'::jsonb,
      headers := jsonb_build_object('content-type', 'application/json', 'x-secreto', (select a.v from public.ajustes_servidor a where a.k = 'secreto')), timeout_milliseconds := 20000);
  end if;
end $$;
revoke all on function private.tirar() from public, anon, authenticated;
select cron.schedule('tiron-por-dia', '*/5 * * * *', 'select private.tirar()');
