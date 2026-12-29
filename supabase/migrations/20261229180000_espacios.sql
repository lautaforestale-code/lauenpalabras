-- Espacios: hasta diez personas, cada una con su codigo y sus textos aparte. Lo de Lau sigue en notas y copias, sin tocar.
-- Nada de esto se ve desde el navegador: solo entra el rol de servicio, por las funciones.
create table public.espacios (
  id text primary key check (id ~ '^[a-z0-9]{3,20}$'),
  nombre text not null check (char_length(nombre) between 1 and 24),
  codigo text unique,
  cerrado timestamptz,
  creado timestamptz not null default now()
);
-- Una llave larga por aparato. Se guarda solo su huella.
create table public.llaves_espacio (
  huella text primary key check (char_length(huella) = 64),
  espacio text not null references public.espacios (id) on delete cascade,
  creada timestamptz not null default now()
);
create index llaves_espacio_espacio_idx on public.llaves_espacio (espacio);
create table public.intentos (id bigint generated always as identity primary key, de text not null, cuando timestamptz not null default now());
create index intentos_cuando_idx on public.intentos (cuando);
create table public.notas_de (
  espacio text not null references public.espacios (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  e text not null check (char_length(e) between 10 and 40),
  cuerpo jsonb not null check (pg_column_size(cuerpo) < 4000000),
  rev bigint not null default 0,
  primary key (espacio, id)
);
create index notas_de_rev_idx on public.notas_de (espacio, rev);
create trigger notas_de_rev before insert or update on public.notas_de for each row execute function private.poner_rev();
create table public.copias_de (
  espacio text not null references public.espacios (id) on delete cascade,
  id text not null,
  e text not null,
  cuerpo jsonb not null,
  guardada timestamptz not null default now(),
  primary key (espacio, id, e)
);
create index copias_de_id_idx on public.copias_de (espacio, id, guardada desc);

alter table public.espacios enable row level security;
alter table public.llaves_espacio enable row level security;
alter table public.intentos enable row level security;
alter table public.notas_de enable row level security;
alter table public.copias_de enable row level security;
revoke all on public.espacios, public.llaves_espacio, public.intentos, public.notas_de, public.copias_de from public, anon, authenticated;
grant select, insert, update, delete on public.espacios, public.llaves_espacio, public.intentos, public.notas_de, public.copias_de to service_role;

insert into public.espacios (id, nombre) values ('lau', 'Lau'), ('modelo', 'Cuenta modelo');

-- El codigo nunca se guarda: queda su huella, mezclada con el secreto del servidor.
create function private.huella_codigo(p text) returns text language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac(lower(btrim(p)), (select a.v from public.ajustes_servidor a where a.k = 'secreto'), 'sha256'), 'hex');
$$;
revoke all on function private.huella_codigo(text) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.huella_codigo(text) to service_role;

-- Anota el intento antes de mirar el codigo, asi no sirve probar muchos juntos. Devuelve null si hay que esperar.
create function public.anotar_intento(p_de text) returns bigint language plpgsql security invoker set search_path = '' as $$
declare n bigint;
begin
  perform pg_advisory_xact_lock(7204);
  delete from public.intentos where cuando < now() - interval '1 day';
  if (select count(*) from public.intentos where de = p_de and cuando > now() - interval '15 minutes') >= 8
    or (select count(*) from public.intentos where cuando > now() - interval '1 hour') >= 25
    or (select count(*) from public.intentos) >= 60 then return null; end if;
  insert into public.intentos (de) values (p_de) returning id into n;
  return n;
end $$;

create function public.entrar_espacio(p_codigo text, p_huella text, p_de text) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare n bigint := public.anotar_intento(p_de); x public.espacios;
begin
  if n is null then return jsonb_build_object('code', 'espera'); end if;
  select * into x from public.espacios where codigo = private.huella_codigo(p_codigo) and cerrado is null;
  if not found then return jsonb_build_object('code', 'codigo'); end if;
  delete from public.intentos where id = n;
  insert into public.llaves_espacio (huella, espacio) values (p_huella, x.id);
  return jsonb_build_object('id', x.id, 'nombre', x.nombre);
end $$;

create function public.crear_espacio(p_nombre text, p_codigo text, p_huella text, p_de text) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare n bigint := public.anotar_intento(p_de); x public.espacios;
begin
  if n is null then return jsonb_build_object('code', 'espera'); end if;
  if (select a.v from public.ajustes_servidor a where a.k = 'puerta') = 'cerrada' then return jsonb_build_object('code', 'puerta'); end if;
  if (select count(*) from public.espacios where cerrado is null and id <> 'modelo') >= 10 then return jsonb_build_object('code', 'lleno'); end if;
  if exists (select 1 from public.espacios where codigo = private.huella_codigo(p_codigo)) then return jsonb_build_object('code', 'usado'); end if;
  insert into public.espacios (id, nombre, codigo) values ('e' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), p_nombre, private.huella_codigo(p_codigo)) returning * into x;
  insert into public.llaves_espacio (huella, espacio) values (p_huella, x.id);
  return jsonb_build_object('id', x.id, 'nombre', x.nombre);
end $$;

create function public.poner_codigo(p_espacio text, p_nombre text, p_codigo text, p_de text) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare n bigint;
begin
  if p_codigo is not null then
    n := public.anotar_intento(p_de); if n is null then return jsonb_build_object('code', 'espera'); end if;
    if exists (select 1 from public.espacios where codigo = private.huella_codigo(p_codigo) and id <> p_espacio) then return jsonb_build_object('code', 'usado'); end if;
    delete from public.intentos where id = n;
    update public.espacios set codigo = private.huella_codigo(p_codigo) where id = p_espacio;
  end if;
  update public.espacios set nombre = coalesce(p_nombre, nombre) where id = p_espacio;
  return (select jsonb_build_object('id', id, 'nombre', nombre, 'codigo', codigo is not null) from public.espacios where id = p_espacio);
end $$;

create function public.espacio_de(p_huella text) returns text language sql stable security invoker set search_path = '' as $$
  select l.espacio from public.llaves_espacio l join public.espacios x on x.id = l.espacio where l.huella = p_huella and x.cerrado is null;
$$;

-- Igual que guardar_notas, para los demas espacios: gana lo mas nuevo y queda una copia por hora.
create function public.guardar_notas_de(p_espacio text, p jsonb) returns text[] language plpgsql security invoker set search_path = '' as $$
declare x jsonb; vieja public.notas_de; rechazadas text[] := '{}';
begin
  for x in select * from jsonb_array_elements(p) loop
    select * into vieja from public.notas_de where espacio = p_espacio and id = x->>'id' for update;
    if found then
      if vieja.e collate "C" > (x->>'e') collate "C" then rechazadas := rechazadas || (x->>'id'); continue; end if;
      if vieja.cuerpo <> x->'cuerpo' then
        if left(vieja.id, 1) <> '~' and not exists (select 1 from public.copias_de c where c.espacio = p_espacio and c.id = vieja.id and c.guardada > now() - interval '1 hour') then
          insert into public.copias_de (espacio, id, e, cuerpo) values (p_espacio, vieja.id, vieja.e, vieja.cuerpo) on conflict do nothing;
        end if;
        update public.notas_de set e = x->>'e', cuerpo = x->'cuerpo' where espacio = p_espacio and id = vieja.id;
      end if;
    else
      insert into public.notas_de (espacio, id, e, cuerpo) values (p_espacio, x->>'id', x->>'e', x->'cuerpo')
        on conflict (espacio, id) do update set e = excluded.e, cuerpo = excluded.cuerpo where public.notas_de.e collate "C" <= excluded.e collate "C";
    end if;
  end loop;
  return rechazadas;
end $$;

revoke all on function public.anotar_intento(text), public.entrar_espacio(text, text, text), public.crear_espacio(text, text, text, text), public.poner_codigo(text, text, text, text), public.espacio_de(text), public.guardar_notas_de(text, jsonb) from public, anon, authenticated;
grant execute on function public.anotar_intento(text), public.entrar_espacio(text, text, text), public.crear_espacio(text, text, text, text), public.poner_codigo(text, text, text, text), public.espacio_de(text), public.guardar_notas_de(text, jsonb) to service_role;
