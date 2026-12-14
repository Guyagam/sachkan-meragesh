-- Create the public profile when a user signs up. The username comes from the
-- sign-up form (user metadata); the profiles check constraint validates it, so
-- a bad or taken username makes the sign-up fail instead of creating a half user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
