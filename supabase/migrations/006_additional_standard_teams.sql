insert into public.standard_teams (id, name, shield_reference, active)
values
  ('real-madrid', 'Real Madrid', 'assets/team-shields/real-madrid.png', true),
  ('real-sociedad', 'Real Sociedad', 'assets/team-shields/real-sociedad.png', true),
  ('sevilla', 'Sevilla', 'assets/team-shields/sevilla.png', true),
  ('valencia', 'Valencia', 'assets/team-shields/valencia.png', true),
  ('villarreal', 'Villarreal', 'assets/team-shields/villarreal.png', true),
  ('juventus', 'Juventus', 'assets/team-shields/juventus.png', true),
  ('milan', 'Milan', 'assets/team-shields/milan.png', true)
on conflict (id) do update
set name = excluded.name,
    shield_reference = excluded.shield_reference,
    active = excluded.active,
    imported_at = now();
