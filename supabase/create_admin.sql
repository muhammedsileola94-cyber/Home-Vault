-- ============================================================================
-- HOMEVAULT: make someone an administrator
--
-- First create the login in Supabase: Authentication > Users > Add user >
-- Create new user (tick "Auto Confirm User"). Then change the two values
-- below and run this in the SQL Editor.
-- ============================================================================
do $$
declare
  v_email     text := 'parent@example.com';   -- <-- the email of that login
  v_full_name text := 'Mum';                  -- <-- the name to show in the app
  v_id        uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(btrim(v_email));
  if v_id is null then
    raise exception 'No login found for %. Create it under Authentication > Users first.', v_email;
  end if;

  insert into public.profiles (id, full_name, email, role, is_active)
  values (v_id, v_full_name, lower(btrim(v_email)), 'admin', true)
  on conflict (id) do update
    set full_name = excluded.full_name, role = 'admin', is_active = true;
end;
$$;

select full_name, email, role, is_active from public.profiles where role = 'admin';
