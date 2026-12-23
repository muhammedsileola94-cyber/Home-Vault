-- ============================================================================
-- HOMEVAULT: database setup
-- Run this once in a new Supabase project (SQL Editor > New query > Run).
-- It creates the tables, constraints, indexes, security rules and functions.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(btrim(full_name)) between 1 and 80),
  email       text not null,
  role        text not null default 'member' check (role in ('admin', 'member')),
  -- New sign-ups are inactive until an administrator (or the setup script)
  -- activates them, so a stranger who signs up can neither read nor write.
  is_active   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.transactions (
  id                uuid primary key default gen_random_uuid(),
  -- Short, readable form of the unique ID, e.g. HV-1A2B3C4D
  reference         text generated always as ('HV-' || upper(left(id::text, 8))) stored,
  user_id           uuid not null default auth.uid()
                      references public.profiles (id) on delete restrict,
  transaction_type  text not null check (transaction_type in ('cash', 'food')),
  description       text check (char_length(description) <= 300),
  amount            numeric(12, 2),
  item_name         text,
  quantity          numeric(10, 3),
  unit              text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  status            text not null default 'active' check (status in ('active', 'voided')),

  -- A cash record has an amount and nothing else; a food record has an item,
  -- a quantity and a unit and no amount. The upper limits also refuse 'NaN',
  -- which PostgreSQL treats as larger than every number.
  constraint transactions_shape check (
    (transaction_type = 'cash'
      and amount is not null and amount > 0 and amount < 1000000000
      and item_name is null and quantity is null and unit is null)
    or
    (transaction_type = 'food'
      and amount is null
      and item_name is not null and char_length(btrim(item_name)) between 1 and 100
      and quantity is not null and quantity > 0 and quantity < 1000000
      and unit is not null and char_length(btrim(unit)) between 1 and 30)
  )
);

create table public.audit_logs (
  id              bigint generated always as identity primary key,
  transaction_id  uuid not null references public.transactions (id) on delete restrict,
  admin_id        uuid not null references public.profiles (id) on delete restrict,
  action          text not null check (action in ('corrected', 'voided', 'restored')),
  reason          text not null check (char_length(btrim(reason)) between 1 and 300),
  previous_data   jsonb not null,
  new_data        jsonb not null,
  created_at      timestamptz not null default now()
);

-- A single row of application-wide settings.
create table public.app_settings (
  id                 boolean primary key default true check (id),
  shared_visibility  boolean not null default false,
  updated_at         timestamptz not null default now()
);
insert into public.app_settings default values;

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------

create index transactions_created_idx on public.transactions (created_at desc, id);
create index transactions_user_created_idx on public.transactions (user_id, created_at desc);
create index transactions_type_created_idx on public.transactions (transaction_type, created_at desc);
create index audit_logs_transaction_idx on public.audit_logs (transaction_id, created_at desc);
create index audit_logs_admin_idx on public.audit_logs (admin_id);

-- ---------------------------------------------------------------------------
-- 3. Who is asking? (helpers used by the security rules)
-- ---------------------------------------------------------------------------

create function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  );
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active and role = 'admin'
  );
$$;

-- True when the signed-in person may see everybody's records.
create function public.can_view_all() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p, public.app_settings s
    where p.id = auth.uid() and p.is_active
      and (p.role = 'admin' or s.shared_visibility)
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------------

-- Create a profile for each new login. The role is always 'member' and the
-- profile inactive, whatever the sign-up request claims.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(
      nullif(btrim(left(new.raw_user_meta_data ->> 'full_name', 80)), ''),
      nullif(left(split_part(coalesce(new.email, ''), '@', 1), 80), ''),
      'New user'
    ),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- A record made by a signed-in person always carries that person and the real
-- time, whatever the request says.
create function public.stamp_transaction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
    new.created_at := now();
    new.updated_at := now();
    new.status := 'active';
  end if;
  return new;
end;
$$;

create trigger transactions_stamp before insert on public.transactions
  for each row execute function public.stamp_transaction();

-- Records and their history are never deleted, not even by a server key.
create function public.block_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'HOMEVAULT records cannot be deleted. Void the transaction instead.';
end;
$$;

create trigger transactions_no_delete before delete on public.transactions
  for each row execute function public.block_delete();
create trigger transactions_no_truncate before truncate on public.transactions
  for each statement execute function public.block_delete();
create trigger audit_logs_no_change before update or delete on public.audit_logs
  for each row execute function public.block_delete();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function public.block_delete();

-- There must always be at least one active administrator.
create function public.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and old.is_active
     and not (new.role = 'admin' and new.is_active) then
    -- Two administrators demoting each other at once must not both succeed.
    perform pg_advisory_xact_lock(hashtext('homevault.keep_one_admin'));
    if not exists (
      select 1 from public.profiles
      where role = 'admin' and is_active and id <> old.id
    ) then
      raise exception 'There must be at least one active administrator.';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_keep_one_admin before update on public.profiles
  for each row execute function public.keep_one_admin();

-- ---------------------------------------------------------------------------
-- 5. Row Level Security and privileges
-- ---------------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_logs   enable row level security;
alter table public.app_settings enable row level security;

-- Start from nothing, then grant exactly what the app needs.
revoke all on public.profiles, public.transactions, public.audit_logs, public.app_settings
  from anon, authenticated, service_role;

grant select on public.profiles, public.transactions, public.audit_logs, public.app_settings
  to authenticated;

-- People may only fill in these columns. The owner, the time and the status
-- come from the database, so they cannot be faked by the browser.
grant insert (id, transaction_type, description, amount, item_name, quantity, unit)
  on public.transactions to authenticated;
grant update (full_name, role, is_active) on public.profiles to authenticated;
grant update (shared_visibility, updated_at) on public.app_settings to authenticated;

-- The server key is used only to create logins and reset passwords.
grant select, insert, update on public.profiles to service_role;
grant select on public.transactions, public.audit_logs, public.app_settings to service_role;

create policy "Read own profile, admins read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Admins manage profiles" on public.profiles
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Read own records, or all when permitted" on public.transactions
  for select to authenticated
  using (
    (user_id = (select auth.uid()) and (select public.is_active_user()))
    or (select public.can_view_all())
  );

create policy "Record under your own name only" on public.transactions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'active'
    and (select public.is_active_user())
  );
-- No update or delete policy: corrections go through the functions below.

create policy "Admins read the audit history" on public.audit_logs
  for select to authenticated
  using ((select public.is_admin()));

create policy "Active users read settings" on public.app_settings
  for select to authenticated
  using ((select public.is_active_user()));

create policy "Admins change settings" on public.app_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- 6. Administrator actions. Each one writes its audit entry in the same
--    database transaction, so a change without history is impossible.
-- ---------------------------------------------------------------------------

create function public.correct_transaction(
  p_id uuid, p_reason text, p_description text,
  p_amount numeric default null, p_item_name text default null,
  p_quantity numeric default null, p_unit text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.transactions;
  v_new public.transactions;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can correct a transaction.' using errcode = '42501';
  end if;

  select * into v_old from public.transactions where id = p_id for update;
  if not found then
    raise exception 'Transaction not found.';
  end if;
  if v_old.status = 'voided' then
    raise exception 'A voided transaction cannot be corrected. Restore it first.';
  end if;

  update public.transactions set
    description = nullif(btrim(p_description), ''),
    amount      = case when v_old.transaction_type = 'cash' then p_amount end,
    item_name   = case when v_old.transaction_type = 'food' then btrim(p_item_name) end,
    quantity    = case when v_old.transaction_type = 'food' then p_quantity end,
    unit        = case when v_old.transaction_type = 'food' then btrim(p_unit) end,
    updated_at  = now()
  where id = p_id
  returning * into v_new;

  insert into public.audit_logs (transaction_id, admin_id, action, reason, previous_data, new_data)
  values (p_id, auth.uid(), 'corrected', btrim(p_reason), to_jsonb(v_old), to_jsonb(v_new));
end;
$$;

create function public.set_transaction_status(p_id uuid, p_status text, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.transactions;
  v_new public.transactions;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can void or restore a transaction.' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('active', 'voided') then
    raise exception 'Unknown status.';
  end if;

  select * into v_old from public.transactions where id = p_id for update;
  if not found then
    raise exception 'Transaction not found.';
  end if;
  if v_old.status = p_status then
    return;
  end if;

  update public.transactions set status = p_status, updated_at = now()
  where id = p_id
  returning * into v_new;

  insert into public.audit_logs (transaction_id, admin_id, action, reason, previous_data, new_data)
  values (
    p_id, auth.uid(),
    case p_status when 'voided' then 'voided' else 'restored' end,
    btrim(p_reason), to_jsonb(v_old), to_jsonb(v_new)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Reading functions. The totals run with the caller's own permissions, so
--    a family member only ever adds up the records they are allowed to see.
--    Voided records are left out. p_from is included, p_to is not.
-- ---------------------------------------------------------------------------

-- Names only (no emails) of the people whose records the caller can see.
create function public.member_directory()
returns table (id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name
  from public.profiles p
  where public.is_active_user()
    and (p.id = auth.uid() or public.can_view_all())
  order by p.full_name;
$$;

-- The history list. Every filter is optional. The search text is matched as
-- plain text against the item, purpose, unit, ID, person's name and amount.
create function public.search_transactions(
  p_type text default null, p_member uuid default null,
  p_from timestamptz default null, p_to timestamptz default null,
  p_search text default null
) returns setof public.transactions
language sql stable set search_path = '' as $$
  select t.*
  from public.transactions t
  where (p_type is null or t.transaction_type = p_type)
    and (p_member is null or t.user_id = p_member)
    and (p_from is null or t.created_at >= p_from)
    and (p_to is null or t.created_at < p_to)
    and (
      p_search is null
      or strpos(lower(concat_ws(' ', t.item_name, t.description, t.unit)), lower(p_search)) > 0
      or strpos(lower(t.reference), lower(p_search)) > 0
      or t.amount::text in (
        regexp_replace(p_search, '[₦,[:space:]]', '', 'g'),
        regexp_replace(p_search, '[₦,[:space:]]', '', 'g') || '.00'
      )
      or t.user_id in (
        select m.id from public.member_directory() m
        where strpos(lower(m.full_name), lower(p_search)) > 0
      )
    );
$$;

create function public.totals_by_member(
  p_from timestamptz default null, p_to timestamptz default null
) returns table (user_id uuid, cash_total numeric, cash_count bigint, food_count bigint)
language sql stable set search_path = '' as $$
  select t.user_id,
         coalesce(sum(t.amount), 0),
         count(*) filter (where t.transaction_type = 'cash'),
         count(*) filter (where t.transaction_type = 'food')
  from public.transactions t
  where t.status = 'active'
    and (p_from is null or t.created_at >= p_from)
    and (p_to is null or t.created_at < p_to)
  group by t.user_id
  order by 2 desc, 4 desc;
$$;

create function public.totals_by_day(p_from timestamptz, p_to timestamptz)
returns table (day date, cash_total numeric, cash_count bigint, food_count bigint)
language sql stable set search_path = '' as $$
  select (t.created_at at time zone 'Africa/Lagos')::date,
         coalesce(sum(t.amount), 0),
         count(*) filter (where t.transaction_type = 'cash'),
         count(*) filter (where t.transaction_type = 'food')
  from public.transactions t
  where t.status = 'active' and t.created_at >= p_from and t.created_at < p_to
  group by 1
  order by 1 desc;
$$;

-- "Rice" and "rice " count as the same item. One row per person, item and unit.
create function public.food_totals(
  p_from timestamptz default null, p_to timestamptz default null
) returns table (user_id uuid, item_name text, unit text, quantity numeric, times bigint)
language sql stable set search_path = '' as $$
  select t.user_id, min(btrim(t.item_name)), min(t.unit), sum(t.quantity), count(*)
  from public.transactions t
  where t.status = 'active' and t.transaction_type = 'food'
    and (p_from is null or t.created_at >= p_from)
    and (p_to is null or t.created_at < p_to)
  group by t.user_id, lower(btrim(t.item_name)), lower(t.unit)
  order by lower(min(btrim(t.item_name))), 4 desc;
$$;

-- Suggestions for the food form: names used before, most frequent first.
create function public.food_suggestions()
returns table (item_name text)
language sql stable set search_path = '' as $$
  select min(btrim(t.item_name))
  from public.transactions t
  where t.status = 'active' and t.transaction_type = 'food'
  group by lower(btrim(t.item_name))
  order by count(*) desc
  limit 50;
$$;

-- ---------------------------------------------------------------------------
-- 8. Only signed-in people may call the functions
-- ---------------------------------------------------------------------------

revoke execute on function
  public.is_active_user(), public.is_admin(), public.can_view_all(),
  public.correct_transaction(uuid, text, text, numeric, text, numeric, text),
  public.set_transaction_status(uuid, text, text),
  public.member_directory(),
  public.search_transactions(text, uuid, timestamptz, timestamptz, text),
  public.totals_by_member(timestamptz, timestamptz),
  public.totals_by_day(timestamptz, timestamptz),
  public.food_totals(timestamptz, timestamptz),
  public.food_suggestions()
from public, anon;

revoke execute on function
  public.handle_new_user(), public.stamp_transaction(), public.block_delete(), public.keep_one_admin()
from public, anon, authenticated;

grant execute on function
  public.is_active_user(), public.is_admin(), public.can_view_all(),
  public.correct_transaction(uuid, text, text, numeric, text, numeric, text),
  public.set_transaction_status(uuid, text, text),
  public.member_directory(),
  public.search_transactions(text, uuid, timestamptz, timestamptz, text),
  public.totals_by_member(timestamptz, timestamptz),
  public.totals_by_day(timestamptz, timestamptz),
  public.food_totals(timestamptz, timestamptz),
  public.food_suggestions()
to authenticated;
