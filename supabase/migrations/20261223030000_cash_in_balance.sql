-- ============================================================================
-- HOMEVAULT: cash collected counts in the outstanding balance
-- Run this once, after 20261223020000_prices_and_payments.sql.
-- Outstanding balance = cash collected + food items, until marked as cleared.
-- ============================================================================

alter table public.transactions
  drop constraint transactions_paid_has_price,
  add constraint transactions_paid_has_value check (
    payment_id is null or price is not null or amount is not null
  );

drop index public.transactions_outstanding_idx;
create index transactions_outstanding_idx on public.transactions (user_id, created_at desc)
  where status = 'active' and payment_id is null;

create or replace function public.pay_outstanding(p_id uuid, p_expected numeric, p_note text default null)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_total numeric;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can confirm a payment.' using errcode = '42501';
  end if;
  -- One payment at a time, so two parents cannot clear the same records.
  perform pg_advisory_xact_lock(hashtext('homevault.payments'));

  select amount into v_total from public.payments where id = p_id;
  if found then
    return v_total;
  end if;

  -- A cash record owes its amount, a food record its price.
  select array_agg(o.id), sum(o.owed) into v_ids, v_total
  from (
    select t.id, coalesce(t.amount, t.price) as owed from public.transactions t
    where t.status = 'active' and t.payment_id is null
      and coalesce(t.amount, t.price) is not null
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

drop function public.outstanding_by_member();
create function public.outstanding_by_member()
returns table (user_id uuid, total numeric, cash_total numeric, food_total numeric, items bigint, unpriced bigint)
language sql stable set search_path = '' as $$
  select t.user_id,
         coalesce(sum(coalesce(t.amount, t.price)), 0),
         coalesce(sum(t.amount), 0),
         coalesce(sum(t.price), 0),
         count(*) filter (where coalesce(t.amount, t.price) is not null),
         count(*) filter (where t.transaction_type = 'food' and t.price is null)
  from public.transactions t
  where t.status = 'active' and t.payment_id is null
  group by t.user_id
  order by 2 desc, 6 desc;
$$;
revoke execute on function public.outstanding_by_member() from public, anon;
grant execute on function public.outstanding_by_member() to authenticated;

create or replace function public.correct_transaction(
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
  if v_old.payment_id is not null and (
    (v_old.transaction_type = 'food' and p_price is not null and p_price <> v_old.price)
    or (v_old.transaction_type = 'cash' and p_amount is distinct from v_old.amount)
  ) then
    raise exception 'This record is already paid, so its amount cannot change. Undo the payment first.';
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

notify pgrst, 'reload schema';
