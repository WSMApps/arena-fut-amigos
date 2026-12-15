create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email_normalized text,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.global_accounts (
  id bigint generated always as identity primary key,
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  email_normalized text unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.championships (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  description text,
  status text not null default 'active'
    check (status in ('active', 'closed')),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.editor_invitations (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  email_normalized text not null,
  invited_by uuid not null references auth.users(id),
  accepted_user_id uuid references auth.users(id),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (championship_id, email_normalized)
);

create table if not exists public.standard_teams (
  id text primary key,
  name text not null check (btrim(name) <> ''),
  shield_reference text,
  active boolean not null default true,
  imported_at timestamptz not null default now()
);

create table if not exists public.custom_teams (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  shield_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.shields (
  id uuid primary key default gen_random_uuid(),
  team_id text,
  custom_team_id uuid references public.custom_teams(id) on delete cascade,
  original_name text,
  content_type text,
  processing_status text not null default 'pending'
    check (processing_status in ('pending', 'processed', 'rejected')),
  storage_reference text,
  created_at timestamptz not null default now(),
  check ((team_id is not null) <> (custom_team_id is not null))
);

create or replace function public.normalize_email(value text)
returns text language sql immutable
as $$ select nullif(lower(btrim(value)), '') $$;

create or replace function public.is_global_account()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.global_accounts
    where active = true
      and (
        auth_user_id = auth.uid()
        or (
          auth_user_id is null
          and email_normalized = normalize_email(auth.jwt()->>'email')
        )
      )
  )
$$;

create or replace function public.is_championship_owner(championship uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.championships
    where id = championship and owner_id = auth.uid()
  )
$$;

create or replace function public.is_accepted_editor(championship uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.editor_invitations
    where championship_id = championship
      and accepted_user_id = auth.uid()
      and accepted_at is not null
      and revoked_at is null
  )
$$;

create or replace function public.can_manage_championship(championship uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null
    and (
      public.is_global_account()
      or public.is_championship_owner(championship)
      or public.is_accepted_editor(championship)
    )
$$;

create or replace function public.activate_editor_invitation(championship uuid)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  invitation public.editor_invitations;
begin
  select *
  into invitation
  from public.editor_invitations
  where championship_id = championship
    and email_normalized = normalize_email(auth.jwt()->>'email')
    and accepted_at is null
    and revoked_at is null
  limit 1;

  if invitation.id is null then
    return null;
  end if;

  update public.editor_invitations
  set accepted_user_id = auth.uid(),
      accepted_at = now()
  where id = invitation.id;

  return invitation.id;
end;
$$;

create or replace function public.handle_new_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email_normalized, display_name)
  values (
    new.id,
    normalize_email(new.email),
    coalesce(new.raw_user_meta_data->>'name', '')
  )
  on conflict (id) do update
  set email_normalized = excluded.email_normalized,
      display_name = excluded.display_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_profile();

alter table public.profiles enable row level security;
alter table public.global_accounts enable row level security;
alter table public.championships enable row level security;
alter table public.editor_invitations enable row level security;
alter table public.standard_teams enable row level security;
alter table public.custom_teams enable row level security;
alter table public.shields enable row level security;

create policy "public championship read"
on public.championships for select
using (true);

create policy "authenticated create championship"
on public.championships for insert
to authenticated
with check (owner_id = auth.uid() or public.is_global_account());

create policy "owner or editor update championship"
on public.championships for update
to authenticated
using (public.can_manage_championship(id))
with check (public.can_manage_championship(id));

create policy "owner or global delete championship"
on public.championships for delete
to authenticated
using (public.is_championship_owner(id) or public.is_global_account());

create policy "public standard team read"
on public.standard_teams for select
using (active = true);

create policy "public shield read"
on public.shields for select
using (true);

create policy "public custom team read"
on public.custom_teams for select
using (true);

create policy "manage custom teams"
on public.custom_teams for all
to authenticated
using (
  public.is_championship_owner(championship_id)
  or public.is_accepted_editor(championship_id)
  or public.is_global_account()
)
with check (
  public.is_championship_owner(championship_id)
  or public.is_accepted_editor(championship_id)
  or public.is_global_account()
);

create policy "read own invitation"
on public.editor_invitations for select
to authenticated
using (
  invited_by = auth.uid()
  or accepted_user_id = auth.uid()
  or public.is_global_account()
);

create policy "owner indicate editors"
on public.editor_invitations for insert
to authenticated
with check (
  invited_by = auth.uid()
  and public.is_championship_owner(championship_id)
);

create policy "owner revoke invitation"
on public.editor_invitations for update
to authenticated
using (public.is_championship_owner(championship_id))
with check (public.is_championship_owner(championship_id));

create policy "owner remove invitation"
on public.editor_invitations for delete
to authenticated
using (public.is_championship_owner(championship_id));

insert into storage.buckets (id, name, public)
values ('championship-shields', 'championship-shields', true)
on conflict (id) do nothing;

create policy "public shield storage read"
on storage.objects for select
using (
  bucket_id = 'championship-shields'
);

create policy "authenticated shield storage insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'championship-shields'
  and public.can_manage_championship(
    (storage.foldername(name))[1]::uuid
  )
);

create policy "authenticated shield storage update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'championship-shields'
  and public.can_manage_championship(
    (storage.foldername(name))[1]::uuid
  )
)
with check (
  bucket_id = 'championship-shields'
  and public.can_manage_championship(
    (storage.foldername(name))[1]::uuid
  )
);

create policy "authenticated shield storage delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'championship-shields'
  and public.can_manage_championship(
    (storage.foldername(name))[1]::uuid
  )
);
