create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create sequence private.rev_seq;

-- Un proyecto es una pieza de tipo 'Proyecto': asi hay un solo camino de sincronizacion.
create table public.piezas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  proyecto text not null check (char_length(proyecto) <= 64),
  tipo text not null check (tipo in ('Poema','Relato','Idea','Guion','Proyecto')),
  titulo text not null default '' check (char_length(titulo) <= 500),
  texto text not null default '' check (char_length(texto) <= 2000000),
  doc jsonb,
  x real,
  y real,
  creada timestamptz not null default now(),
  editada timestamptz not null default now(),
  borrada timestamptz,
  rev bigint not null default 0,
  primary key (user_id, id)
);
create index piezas_user_rev_idx on public.piezas (user_id, rev);

create table public.versiones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  pieza text not null,
  titulo text not null default '',
  texto text not null default '' check (char_length(texto) <= 2000000),
  doc jsonb,
  motivo text not null default 'sesion' check (motivo in ('sesion','manual','conflicto','restaurar')),
  creada timestamptz not null default now(),
  rev bigint not null default 0,
  primary key (user_id, id)
);
create index versiones_user_rev_idx on public.versiones (user_id, rev);

-- Cada escritura recibe un numero creciente del servidor: es el cursor para bajar novedades.
create function private.poner_rev() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.rev := nextval('private.rev_seq');
  return new;
end $$;
revoke all on function private.poner_rev() from public, anon, authenticated;
create trigger piezas_rev before insert or update on public.piezas for each row execute function private.poner_rev();
create trigger versiones_rev before insert or update on public.versiones for each row execute function private.poner_rev();

alter table public.piezas enable row level security;
alter table public.versiones enable row level security;
create policy "leer lo propio" on public.piezas for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear lo propio" on public.piezas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "editar lo propio" on public.piezas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "borrar lo propio" on public.piezas for delete to authenticated using ((select auth.uid()) = user_id);
create policy "leer lo propio" on public.versiones for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear lo propio" on public.versiones for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "borrar lo propio" on public.versiones for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.piezas, public.versiones from anon, authenticated;
grant select, insert, update, delete on public.piezas to authenticated;
grant select, insert, delete on public.versiones to authenticated;

-- Guarda una pieza. Si en otro aparato se edito lo mismo, gana lo mas nuevo y lo otro queda como version.
create function public.guardar_pieza(p jsonb, base bigint) returns public.piezas
language plpgsql security invoker set search_path = '' as $$
declare
  yo uuid := (select auth.uid());
  actual public.piezas;
  nueva public.piezas;
  choque boolean;
begin
  if yo is null then raise exception 'sin sesion' using errcode = '28000'; end if;
  nueva := jsonb_populate_record(null::public.piezas, p);
  insert into public.piezas (user_id, id, proyecto, tipo, titulo, texto, doc, x, y, creada, editada, borrada)
  values (yo, nueva.id, nueva.proyecto, nueva.tipo, coalesce(nueva.titulo, ''), coalesce(nueva.texto, ''), nueva.doc, nueva.x, nueva.y,
          coalesce(nueva.creada, now()), coalesce(nueva.editada, now()), nueva.borrada)
  on conflict (user_id, id) do nothing
  returning * into actual;
  if found then return actual; end if;

  select * into actual from public.piezas where user_id = yo and id = nueva.id for update;
  choque := actual.rev <> base and (actual.texto, actual.titulo) is distinct from (coalesce(nueva.texto, ''), coalesce(nueva.titulo, ''));

  if actual.rev <> base and actual.editada > nueva.editada then
    if choque then
      insert into public.versiones (user_id, id, pieza, titulo, texto, doc, motivo)
      values (yo, gen_random_uuid()::text, nueva.id, coalesce(nueva.titulo, ''), coalesce(nueva.texto, ''), nueva.doc, 'conflicto');
    end if;
    return actual;
  end if;

  if choque then
    insert into public.versiones (user_id, id, pieza, titulo, texto, doc, motivo)
    values (yo, gen_random_uuid()::text, actual.id, actual.titulo, actual.texto, actual.doc, 'conflicto');
  end if;
  update public.piezas set proyecto = nueva.proyecto, tipo = nueva.tipo, titulo = coalesce(nueva.titulo, ''), texto = coalesce(nueva.texto, ''),
    doc = nueva.doc, x = nueva.x, y = nueva.y, editada = nueva.editada, borrada = nueva.borrada
  where user_id = yo and id = nueva.id returning * into actual;
  return actual;
end $$;
revoke all on function public.guardar_pieza(jsonb, bigint) from public, anon;
grant execute on function public.guardar_pieza(jsonb, bigint) to authenticated;

-- La pagina es para una sola persona: con una cuenta confirmada, no se crean mas.
create function private.una_sola_cuenta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'cuenta_unica';
  end if;
  return new;
end $$;
revoke all on function private.una_sola_cuenta() from public, anon, authenticated;
create trigger una_sola_cuenta before insert on auth.users for each row execute function private.una_sola_cuenta();
