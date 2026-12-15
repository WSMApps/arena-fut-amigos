grant usage on schema public to anon, authenticated;

grant select on
  public.championships,
  public.standard_teams,
  public.custom_teams,
  public.shields,
  public.championship_teams,
  public.championship_matches
to anon, authenticated;
