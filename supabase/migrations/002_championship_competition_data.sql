alter table public.championships
  add column format text,
  add column group_count smallint,
  add column double_round boolean not null default false,
  add column random_seed bigint not null default 1,
  add constraint championships_format_check
    check (format is null or format in ('round_robin', 'groups', 'knockout', 'hybrid')),
  add constraint championships_group_count_check
    check (group_count is null or group_count in (4, 8)),
  add constraint championships_format_options_check
    check (
      format is null
      or (
        (format in ('groups', 'hybrid') and group_count is not null and group_count in (4, 8))
        or (format not in ('groups', 'hybrid') and group_count is null)
      )
    ),
  add constraint championships_round_options_check
    check (format is null or format <> 'knockout' or double_round = false);

create table public.championship_teams (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  standard_team_id text references public.standard_teams(id) on delete restrict,
  custom_team_id uuid references public.custom_teams(id) on delete cascade,
  team_name text not null check (btrim(team_name) <> ''),
  group_id text check (group_id is null or group_id in ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H')),
  position integer not null check (position > 0),
  created_at timestamptz not null default now(),
  unique (championship_id, id),
  unique (championship_id, position),
  check ((standard_team_id is not null) <> (custom_team_id is not null))
);

create unique index championship_teams_standard_unique
  on public.championship_teams (championship_id, standard_team_id)
  where standard_team_id is not null;

create unique index championship_teams_custom_unique
  on public.championship_teams (championship_id, custom_team_id)
  where custom_team_id is not null;

create table public.championship_matches (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  match_order integer not null check (match_order > 0),
  round_number integer not null check (round_number > 0),
  match_type text not null check (match_type in ('league', 'group', 'knockout', 'third_place')),
  group_id text check (group_id is null or group_id in ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H')),
  home_participant_id uuid,
  away_participant_id uuid,
  status text not null default 'scheduled' check (status in ('scheduled', 'played', 'bye')),
  home_goals integer check (home_goals is null or home_goals >= 0),
  away_goals integer check (away_goals is null or away_goals >= 0),
  penalty_home integer check (penalty_home is null or penalty_home >= 0),
  penalty_away integer check (penalty_away is null or penalty_away >= 0),
  played_at date,
  created_at timestamptz not null default now(),
  unique (championship_id, match_order),
  foreign key (championship_id, home_participant_id)
    references public.championship_teams(championship_id, id) on delete cascade,
  foreign key (championship_id, away_participant_id)
    references public.championship_teams(championship_id, id) on delete cascade,
  check (
    (status = 'scheduled'
      and home_participant_id is not null and away_participant_id is not null
      and home_participant_id <> away_participant_id
      and home_goals is null and away_goals is null
      and penalty_home is null and penalty_away is null)
    or (status = 'played'
      and home_participant_id is not null and away_participant_id is not null
      and home_participant_id <> away_participant_id
      and home_goals is not null and away_goals is not null
      and ((penalty_home is null and penalty_away is null)
        or (penalty_home is not null and penalty_away is not null
          and penalty_home <> penalty_away and home_goals = away_goals
          and match_type in ('knockout', 'third_place'))))
    or (status = 'bye'
      and match_type = 'knockout'
      and num_nonnulls(home_participant_id, away_participant_id) = 1
      and home_goals is null and away_goals is null
      and penalty_home is null and penalty_away is null)
  ),
  check ((match_type = 'group' and group_id is not null)
    or (match_type <> 'group' and group_id is null))
);

create index championship_teams_lookup
  on public.championship_teams (championship_id, group_id, position);

create index championship_matches_lookup
  on public.championship_matches (championship_id, round_number, match_order);

alter table public.championship_teams enable row level security;
alter table public.championship_matches enable row level security;

create policy "public championship participant read"
on public.championship_teams for select
using (true);

create policy "public championship match read"
on public.championship_matches for select
using (true);

create policy "championship managers insert matches"
on public.championship_matches for insert
to authenticated
with check (public.can_manage_championship(championship_id));

create policy "championship managers update matches"
on public.championship_matches for update
to authenticated
using (public.can_manage_championship(championship_id))
with check (public.can_manage_championship(championship_id));

create policy "championship managers delete matches"
on public.championship_matches for delete
to authenticated
using (public.can_manage_championship(championship_id));

grant select on public.championship_teams, public.championship_matches to anon, authenticated;
grant insert, update, delete on public.championship_matches to authenticated;

drop policy if exists "authenticated create championship" on public.championships;

create or replace function public.create_championship(
  p_name text,
  p_description text,
  p_format text,
  p_group_count smallint,
  p_double_round boolean,
  p_random_seed bigint,
  p_teams jsonb,
  p_matches jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_championship_id uuid;
  v_team record;
  v_match record;
  v_team_count integer;
  v_match_count integer;
  v_pair_count integer;
  v_expected_pair_count integer;
  v_bracket_size integer;
  v_team_pair record;
  v_group_size integer;
  v_position integer;
  v_match_order integer;
  v_home_index integer;
  v_away_index integer;
  v_home_participant uuid;
  v_away_participant uuid;
  v_home_group text;
  v_away_group text;
  v_group_id text;
  v_standard_team_id text;
  v_custom_team_name text;
  v_team_name text;
  v_custom_team_id uuid;
  v_match_type text;
  v_round_number integer;
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória para criar campeonato.';
  end if;
  if p_name is null or btrim(p_name) = '' then
    raise exception 'Informe o nome do campeonato.';
  end if;
  if p_format is null or p_format not in ('round_robin', 'groups', 'knockout', 'hybrid') then
    raise exception 'Formato de campeonato inválido.';
  end if;
  if jsonb_typeof(p_teams) is distinct from 'array'
    or jsonb_typeof(p_matches) is distinct from 'array' then
    raise exception 'Times e partidas devem ser enviados em listas válidas.';
  end if;

  v_team_count := jsonb_array_length(p_teams);
  v_match_count := jsonb_array_length(p_matches);
  if p_format = 'round_robin' and v_team_count < 3 then
    raise exception 'Pontos corridos exige no mínimo três times.';
  elsif p_format in ('groups', 'hybrid') then
    if p_group_count is null or p_group_count not in (4, 8) then
      raise exception 'A fase de grupos suporta quatro ou oito grupos.';
    end if;
    if (p_group_count = 4 and v_team_count < 12)
      or (p_group_count = 8 and v_team_count < 24) then
      raise exception 'O total de times não atende ao mínimo do formato.';
    end if;
  elsif p_format = 'knockout' and v_team_count < 2 then
    raise exception 'Mata-mata exige no mínimo dois times.';
  end if;
  if p_format = 'knockout' and p_double_round then
    raise exception 'Mata-mata não permite ida e volta.';
  end if;
  if v_match_count = 0 then
    raise exception 'A estrutura do campeonato não contém partidas.';
  end if;

  insert into public.championships (
    name, description, owner_id, format, group_count, double_round, random_seed
  )
  values (
    btrim(p_name), nullif(btrim(p_description), ''), auth.uid(),
    p_format, p_group_count, coalesce(p_double_round, false), coalesce(p_random_seed, 1)
  )
  returning id into v_championship_id;

  for v_team in
    select value, ordinality::integer as position
    from jsonb_array_elements(p_teams) with ordinality
  loop
    v_position := v_team.position;
    v_standard_team_id := nullif(btrim(v_team.value->>'standardTeamId'), '');
    v_custom_team_name := nullif(btrim(v_team.value->>'customTeamName'), '');
    v_group_id := nullif(v_team.value->>'groupId', '');

    if (v_standard_team_id is not null) = (v_custom_team_name is not null) then
      raise exception 'Cada participante deve ser um time padrão ou personalizado.';
    end if;
    if p_format in ('groups', 'hybrid') then
      if v_group_id is null or v_group_id !~ '^[A-H]$'
        or ascii(v_group_id) - ascii('A') >= p_group_count then
        raise exception 'Cada time deve pertencer a um grupo válido.';
      end if;
    elsif v_group_id is not null then
      raise exception 'Este formato não aceita grupos.';
    end if;

    v_custom_team_id := null;
    if v_standard_team_id is not null then
      select name into v_team_name from public.standard_teams
      where id = v_standard_team_id and active = true;
      if v_team_name is null then
        raise exception 'Um time padrão selecionado não está disponível.';
      end if;
    else
      v_team_name := v_custom_team_name;
      insert into public.custom_teams (championship_id, name)
      values (v_championship_id, v_custom_team_name)
      returning id into v_custom_team_id;
    end if;

    insert into public.championship_teams (
      championship_id, standard_team_id, custom_team_id, team_name, group_id, position
    )
    values (
      v_championship_id, v_standard_team_id, v_custom_team_id, v_team_name, v_group_id, v_position
    );
  end loop;

  if p_format in ('groups', 'hybrid') then
    for v_position in 0..(p_group_count - 1) loop
      select count(*) into v_group_size
      from public.championship_teams
      where championship_id = v_championship_id
        and group_id = chr(ascii('A') + v_position);
      if v_group_size < 3 then
        raise exception 'Cada grupo precisa ter pelo menos três times.';
      end if;
    end loop;
  end if;

  for v_match in
    select value, ordinality::integer as match_order
    from jsonb_array_elements(p_matches) with ordinality
  loop
    v_match_order := v_match.match_order;
    v_match_type := v_match.value->>'matchType';
    v_round_number := nullif(v_match.value->>'roundNumber', '')::integer;
    v_home_index := nullif(v_match.value->>'homeIndex', '')::integer;
    v_away_index := nullif(v_match.value->>'awayIndex', '')::integer;
    v_group_id := nullif(v_match.value->>'groupId', '');

    if v_round_number is null or v_round_number < 1 then
      raise exception 'Número de rodada inválido.';
    end if;
    if v_match_type is distinct from (
      case when p_format = 'round_robin' then 'league'
        when p_format in ('groups', 'hybrid') then 'group'
        else 'knockout' end
    ) then
      raise exception 'Tipo de partida incompatível com o formato.';
    end if;
    if (v_home_index is null and v_away_index is null)
      or v_home_index = v_away_index
      or (v_home_index is not null and (v_home_index < 1 or v_home_index > v_team_count))
      or (v_away_index is not null and (v_away_index < 1 or v_away_index > v_team_count)) then
      raise exception 'Participantes de partida inválidos.';
    end if;
    if (v_home_index is null or v_away_index is null)
      and not (p_format = 'knockout' and (v_home_index is null or v_away_index is null)) then
      raise exception 'Somente mata-mata permite folga.';
    end if;

    select id, group_id into v_home_participant, v_home_group
    from public.championship_teams
    where championship_id = v_championship_id and position = v_home_index;
    select id, group_id into v_away_participant, v_away_group
    from public.championship_teams
    where championship_id = v_championship_id and position = v_away_index;

    if p_format in ('groups', 'hybrid') then
      if v_group_id is null or v_home_group is distinct from v_group_id
        or v_away_group is distinct from v_group_id then
        raise exception 'Partida de grupo deve usar participantes do mesmo grupo.';
      end if;
    elsif v_group_id is not null then
      raise exception 'Partida incompatível com grupo.';
    end if;
    if p_format = 'knockout' and v_round_number <> 1 then
      raise exception 'A criação inicial só pode conter a primeira rodada eliminatória.';
    end if;

    insert into public.championship_matches (
      championship_id, match_order, round_number, match_type, group_id,
      home_participant_id, away_participant_id, status
    )
    values (
      v_championship_id, v_match_order, v_round_number, v_match_type, v_group_id,
      v_home_participant, v_away_participant,
      case when v_home_participant is null or v_away_participant is null then 'bye' else 'scheduled' end
    );
  end loop;

  if p_format in ('round_robin', 'groups', 'hybrid') then
    v_expected_pair_count := case when coalesce(p_double_round, false) then 2 else 1 end;
    for v_team_pair in
      select home_team.id as home_id, away_team.id as away_id
      from public.championship_teams home_team
      join public.championship_teams away_team
        on away_team.championship_id = home_team.championship_id
        and away_team.position > home_team.position
        and (p_format = 'round_robin' or away_team.group_id = home_team.group_id)
      where home_team.championship_id = v_championship_id
    loop
      select count(*) into v_pair_count
      from public.championship_matches
      where championship_id = v_championship_id
        and match_type = case when p_format = 'round_robin' then 'league' else 'group' end
        and (
          (home_participant_id = v_team_pair.home_id and away_participant_id = v_team_pair.away_id)
          or (home_participant_id = v_team_pair.away_id and away_participant_id = v_team_pair.home_id)
        );
      if v_pair_count <> v_expected_pair_count then
        raise exception 'A lista de partidas não contém todos os confrontos do formato.';
      end if;
    end loop;
  else
    v_bracket_size := 1;
    while v_bracket_size < v_team_count loop
      v_bracket_size := v_bracket_size * 2;
    end loop;
    if v_match_count <> v_bracket_size / 2 then
      raise exception 'A primeira rodada da chave está incompleta.';
    end if;
    if exists (
      select 1
      from public.championship_teams participant
      where participant.championship_id = v_championship_id
        and (
          select count(*)
          from public.championship_matches match_row
          where match_row.championship_id = v_championship_id
            and match_row.match_type = 'knockout'
            and match_row.round_number = 1
            and participant.id in (
              match_row.home_participant_id, match_row.away_participant_id
            )
        ) <> 1
    ) then
      raise exception 'Cada time deve aparecer uma vez na primeira rodada da chave.';
    end if;
    if (
      select count(*) from public.championship_matches
      where championship_id = v_championship_id and status = 'bye'
    ) <> v_bracket_size - v_team_count then
      raise exception 'A quantidade de folgas da chave está incorreta.';
    end if;
  end if;

  return v_championship_id;
end;
$$;

revoke all on function public.create_championship(text, text, text, smallint, boolean, bigint, jsonb, jsonb)
  from public, anon;
grant execute on function public.create_championship(text, text, text, smallint, boolean, bigint, jsonb, jsonb)
  to authenticated;
