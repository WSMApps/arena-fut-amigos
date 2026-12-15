insert into public.global_accounts (email_normalized, active)
values
  (public.normalize_email('wimesquit@gmail.com'), true),
  (public.normalize_email('ramonpo.alves@gmail.com'), true),
  (public.normalize_email('araujovagnerdos@gmail.com'), true)
on conflict (email_normalized) do update
set active = excluded.active;