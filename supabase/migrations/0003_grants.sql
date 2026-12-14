-- Table-level privileges for signed-in users. RLS (0001) still decides which
-- rows are visible; without these grants Postgres refuses before RLS runs.
-- anon (not signed in) gets nothing. players stays closed to everyone but the server.
grant usage on schema public to authenticated;
grant select on public.profiles, public.matches, public.rounds to authenticated;
