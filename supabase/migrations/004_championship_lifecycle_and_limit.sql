drop policy if exists "owner or global delete championship" on public.championships;

create policy "owner global or editor delete championship"
on public.championships for delete
to authenticated
using (
  public.is_championship_owner(id)
  or public.is_global_account()
  or (status = 'closed' and public.is_accepted_editor(id))
);

drop policy if exists "championship managers insert matches" on public.championship_matches;
drop policy if exists "championship managers update matches" on public.championship_matches;
drop policy if exists "championship managers delete matches" on public.championship_matches;

create policy "managers insert matches in active championship"
on public.championship_matches for insert
to authenticated
with check (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
);

create policy "managers update matches in active championship"
on public.championship_matches for update
to authenticated
using (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
)
with check (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
);

create policy "managers delete matches in active championship"
on public.championship_matches for delete
to authenticated
using (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
);

revoke insert on public.championships from anon, authenticated;
revoke update on public.championships from anon, authenticated;

drop policy if exists "manage custom teams" on public.custom_teams;
create policy "manage custom teams in active championship"
on public.custom_teams for all
to authenticated
using (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
)
with check (
  public.can_manage_championship(championship_id)
  and exists (
    select 1 from public.championships
    where id = championship_id and status = 'active'
  )
);

create or replace function public.get_championship_permissions(p_championship_id uuid)
returns table (
  can_manage boolean,
  can_close boolean,
  can_reopen boolean,
  can_delete boolean,
  is_owner boolean,
  is_editor boolean,
  is_global boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null and public.can_manage_championship(championship.id),
    auth.uid() is not null and championship.status = 'active'
      and public.can_manage_championship(championship.id),
    auth.uid() is not null and championship.status = 'closed'
      and public.can_manage_championship(championship.id),
    auth.uid() is not null and (
      public.is_championship_owner(championship.id)
      or public.is_global_account()
      or (championship.status = 'closed' and public.is_accepted_editor(championship.id))
    ),
    auth.uid() is not null and public.is_championship_owner(championship.id),
    auth.uid() is not null and public.is_accepted_editor(championship.id),
    auth.uid() is not null and public.is_global_account()
  from public.championships as championship
  where championship.id = p_championship_id
$$;

create or replace function public.set_championship_status(
  p_championship_id uuid,
  p_status text
)
returns public.championships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_championship public.championships;
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;
  if p_status is null or p_status not in ('active', 'closed') then
    raise exception 'Situação de campeonato inválida.';
  end if;
  if not public.can_manage_championship(p_championship_id) then
    raise exception 'Você não tem permissão para alterar este campeonato.';
  end if;

  update public.championships
  set status = p_status,
      updated_at = now()
  where id = p_championship_id
    and status is distinct from p_status
  returning * into v_championship;

  if not found then
    raise exception 'Campeonato não encontrado ou já está nessa situação.';
  end if;
  return v_championship;
end;
$$;

create or replace function public.delete_championship(p_championship_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;
  if not exists (
    select 1
    from public.championships as championship
    where championship.id = p_championship_id
      and (
        public.is_championship_owner(championship.id)
        or public.is_global_account()
        or (championship.status = 'closed' and public.is_accepted_editor(championship.id))
      )
  ) then
    raise exception 'Você não tem permissão para remover este campeonato.';
  end if;

  delete from public.championships
  where id = p_championship_id
  returning id into v_deleted_id;

  if v_deleted_id is null then
    raise exception 'Campeonato não encontrado.';
  end if;
  return v_deleted_id;
end;
$$;

create or replace function public.enforce_system_championship_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_oldest_id uuid;
begin
  perform pg_advisory_xact_lock(20261214, 5);
  select count(*) into v_count from public.championships;

  while v_count >= 10 loop
    select id into v_oldest_id
    from public.championships
    where status = 'closed'
    order by updated_at asc, created_at asc, id asc
    limit 1
    for update;

    if v_oldest_id is null then
      raise exception 'O limite de dez campeonatos ativos foi atingido; encerre um campeonato antes de criar outro.';
    end if;

    delete from public.championships where id = v_oldest_id;
    v_oldest_id := null;
    v_count := v_count - 1;
  end loop;

  return new;
end;
$$;

drop trigger if exists enforce_system_championship_limit on public.championships;
create trigger enforce_system_championship_limit
before insert on public.championships
for each row execute function public.enforce_system_championship_limit();

revoke all on function public.get_championship_permissions(uuid) from public, anon;
revoke all on function public.set_championship_status(uuid, text) from public, anon;
revoke all on function public.delete_championship(uuid) from public, anon;
revoke all on function public.enforce_system_championship_limit() from public, anon, authenticated;

grant execute on function public.get_championship_permissions(uuid) to authenticated;
grant execute on function public.set_championship_status(uuid, text) to authenticated;
grant execute on function public.delete_championship(uuid) to authenticated;
