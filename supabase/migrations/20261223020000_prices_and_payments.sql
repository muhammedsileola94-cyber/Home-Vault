-- ============================================================================
-- HOMEVAULT: food item prices, outstanding balance and payments
-- Run this once, after 20261223010000_items_bought.sql.
-- Records you already have are kept.
-- ============================================================================

create table public.payments (
  id               uuid primary key default gen_random_uuid(),
  amount           numeric(14, 2) not null check (amount > 0 and amount < 1000000000000),
  item_count       integer not null check (item_count > 0),
  -- The records this payment covered, kept even if the payment is undone.
  transaction_ids  uuid[] not null,
  note             text check (char_length(note) <= 200),
  paid_by          uuid not null references public.profiles (id) on delete restrict,
  created_at       timestamptz not null default now(),
  undone_at        timestamptz,
  undone_by        uuid references public.profiles (id) on delete restrict,
  undone_reason    text check (char_length(undone_reason) <= 300),
  check ((undone_at is null) = (undone_by is null))
);
create index payments_created_idx on public.payments (created_at desc);
create index payments_paid_by_idx on public.payments (paid_by);
create index payments_undone_by_idx on public.payments (undone_by);

create trigger payments_no_delete before delete on public.payments
  for each row execute function public.block_delete();
create trigger payments_no_truncate before truncate on public.payments
  for each statement execute function public.block_delete();

-- price: the total owed to the shop for this food record. Older records have none.
-- payment_id: the payment that cleared it. Empty means still outstanding.
alter table public.transactions
  add column price numeric(12, 2),
  add column payment_id uuid references public.payments (id) on delete restrict,
  add constraint transactions_price check (
    price is null or (transaction_type = 'food' and price > 0 and price < 1000000000)
  ),
  add constraint transactions_paid_has_price check (payment_id is null or price is not null);

create index transactions_payment_idx on public.transactions (payment_id);
create index transactions_outstanding_idx on public.transactions (user_id, created_at desc)
  where transaction_type = 'food' and status = 'active' and payment_id is null;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

grant insert (price) on public.transactions to authenticated;

alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated, service_role;
grant select on public.payments to authenticated, service_role;

-- A payment shows the whole family's total, so it follows the shared setting.
create policy "Read payments when all records are visible" on public.payments
  for select to authenticated
  using ((select public.can_view_all()));
-- No insert or update policy: payments go through the functions below.

create or replace function public.stamp_transaction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
    new.created_at := now();
    new.updated_at := now();
    new.status := 'active';
    new.payment_id := null;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Clearing the balance. The money itself changes hands outside HOMEVAULT.
-- ---------------------------------------------------------------------------

-- Confirms that everything outstanding has been paid. p_expected is the balance shown on
-- the administrator's screen: if it has changed since, nothing is cleared.
-- p_id is made once by the screen, so a double tap counts only once.
create function public.pay_outstanding(p_id uuid, p_expected numeric, p_note text default null)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_total numeric;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can confirm a payment.' using errcode = '42501';
  end if;
  -- One payment at a time, so two parents cannot pay for the same items.
  perform pg_advisory_xact_lock(hashtext('homevault.payments'));

  select amount into v_total from public.payments where id = p_id;
  if found then
    return v_total;
  end if;

  select array_agg(o.id), sum(o.price) into v_ids, v_total
  from (
    select t.id, t.price from public.transactions t
    where t.transaction_type = 'food' and t.status = 'active'
      and t.payment_id is null and t.price is not null
    order by t.id
    for update
  ) o;

  if v_ids is null then
    raise exception 'The balance is already clear.';
  end if;
  if p_expected is distinct from v_total then
    raise exception 'The balance changed while this page was open. Check the new amount and try again.';
  end if;

  insert into public.payments (id, amount, item_count, transaction_ids, note, paid_by)
  values (p_id, v_total, cardinality(v_ids), v_ids, nullif(btrim(p_note), ''), auth.uid());
  update public.transactions set payment_id = p_id where id = any (v_ids);
  return v_total;
end;
$$;

-- For a payment recorded by mistake. The items become outstanding again and
-- the payment stays in the history, marked as undone.
create function public.undo_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can undo a payment.' using errcode = '42501';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'Give a short reason for undoing the payment.';
  end if;
  perform pg_advisory_xact_lock(hashtext('homevault.payments'));
  update public.payments
  set undone_at = now(), undone_by = auth.uid(), undone_reason = btrim(p_reason)
  where id = p_id and undone_at is null;
  if found then
    update public.transactions set payment_id = null where payment_id = p_id;
  end if;
end;
$$;

-- What each person still owes for. "unpriced" counts records without a price.
create function public.outstanding_by_member()
returns table (user_id uuid, total numeric, items bigint, unpriced bigint)
language sql stable set search_path = '' as $$
  select t.user_id, coalesce(sum(t.price), 0),
         count(*) filter (where t.price is not null),
         count(*) filter (where t.price is null)
  from public.transactions t
  where t.transaction_type = 'food' and t.status = 'active' and t.payment_id is null
  group by t.user_id
  order by 2 desc, 4 desc;
$$;

-- ---------------------------------------------------------------------------
-- Corrections and voids now know about prices and payments
-- ---------------------------------------------------------------------------

drop function public.correct_transaction(uuid, text, text, numeric, text, numeric, text);
create function public.correct_transaction(
  p_id uuid, p_reason text, p_description text,
  p_amount numeric default null, p_item_name text default null,
  p_quantity numeric default null, p_unit text default null,
  p_price numeric default null   -- null keeps the price as it is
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
  if v_old.payment_id is not null and p_price is not null and p_price <> v_old.price then
    raise exception 'This item is already paid, so its price cannot change. Undo the payment first.';
  end if;

  update public.transactions set
    description = nullif(btrim(p_description), ''),
    amount      = case when v_old.transaction_type = 'cash' then p_amount end,
    item_name   = case when v_old.transaction_type = 'food' then btrim(p_item_name) end,
    quantity    = case when v_old.transaction_type = 'food' then p_quantity end,
    unit        = case when v_old.transaction_type = 'food' then btrim(p_unit) end,
    price       = case when v_old.transaction_type = 'food' then coalesce(p_price, v_old.price) end,
    updated_at  = now()
  where id = p_id
  returning * into v_new;

  insert into public.audit_logs (transaction_id, admin_id, action, reason, previous_data, new_data)
  values (p_id, auth.uid(), 'corrected', btrim(p_reason), to_jsonb(v_old), to_jsonb(v_new));
end;
$$;

create or replace function public.set_transaction_status(p_id uuid, p_status text, p_reason text)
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
  if p_status = 'voided' and v_old.payment_id is not null then
    raise exception 'This item is already paid. Undo the payment before voiding it.';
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

revoke execute on function
  public.pay_outstanding(uuid, numeric, text), public.undo_payment(uuid, text),
  public.outstanding_by_member(),
  public.correct_transaction(uuid, text, text, numeric, text, numeric, text, numeric)
from public, anon;
grant execute on function
  public.pay_outstanding(uuid, numeric, text), public.undo_payment(uuid, text),
  public.outstanding_by_member(),
  public.correct_transaction(uuid, text, text, numeric, text, numeric, text, numeric)
to authenticated;

-- Tell the website's data service about the new columns straight away.
notify pgrst, 'reload schema';
