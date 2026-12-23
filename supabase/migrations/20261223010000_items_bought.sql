-- ============================================================================
-- HOMEVAULT: items bought with collected cash
-- Run this once, after 20261223000000_homevault.sql.
-- ============================================================================

create table public.purchase_items (
  id              uuid primary key default gen_random_uuid(),
  transaction_id  uuid not null references public.transactions (id) on delete restrict,
  item_name       text not null check (char_length(btrim(item_name)) between 1 and 100),
  quantity        text check (char_length(quantity) <= 40),   -- free text, e.g. "2 loaves"
  price           numeric(12, 2) not null check (price > 0 and price < 1000000000),
  added_by        uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  -- A removed item stays visible, crossed out, so the list can be trusted.
  removed_at      timestamptz,
  removed_by      uuid references public.profiles (id) on delete restrict,
  check ((removed_at is null) = (removed_by is null))
);

create index purchase_items_transaction_idx on public.purchase_items (transaction_id, created_at);
create index purchase_items_added_by_idx on public.purchase_items (added_by);
create index purchase_items_removed_by_idx on public.purchase_items (removed_by);

create function public.stamp_purchase_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.added_by := auth.uid();
    new.created_at := now();
    new.removed_at := null;
    new.removed_by := null;
  end if;
  return new;
end;
$$;
create trigger purchase_items_stamp before insert on public.purchase_items
  for each row execute function public.stamp_purchase_item();
create trigger purchase_items_no_delete before delete on public.purchase_items
  for each row execute function public.block_delete();
create trigger purchase_items_no_truncate before truncate on public.purchase_items
  for each statement execute function public.block_delete();

-- May the caller list items for this record? Only the person who collected the
-- cash or an administrator, and only while the record is active.
create function public.can_itemise(p_transaction uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1 from public.transactions t
    where t.id = p_transaction and t.transaction_type = 'cash' and t.status = 'active'
      and (t.user_id = auth.uid() or public.is_admin())
  );
$$;

alter table public.purchase_items enable row level security;
revoke all on public.purchase_items from anon, authenticated, service_role;
grant select on public.purchase_items to authenticated, service_role;
grant insert (id, transaction_id, item_name, quantity, price) on public.purchase_items to authenticated;

-- The inner query follows the transaction rules, so items are visible to
-- exactly the people who can see the cash record.
create policy "Read items of visible records" on public.purchase_items
  for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));

create policy "List items on own cash, admins on any" on public.purchase_items
  for insert to authenticated
  with check (added_by = (select auth.uid()) and removed_at is null and public.can_itemise(transaction_id));

create function public.remove_purchase_item(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_transaction uuid;
begin
  select transaction_id into v_transaction from public.purchase_items where id = p_id;
  if v_transaction is null or not public.can_itemise(v_transaction) then
    raise exception 'This item cannot be removed.';
  end if;
  update public.purchase_items set removed_at = now(), removed_by = auth.uid()
  where id = p_id and removed_at is null;
end;
$$;

-- Total listed for each of the given cash records.
create function public.item_totals(p_ids uuid[])
returns table (transaction_id uuid, total numeric, items text)
language sql stable set search_path = '' as $$
  select i.transaction_id, sum(i.price),
         string_agg(i.item_name || coalesce(' (' || i.quantity || ')', '') || ' ' || i.price::text, '; ' order by i.created_at)
  from public.purchase_items i
  where i.transaction_id = any (p_ids) and i.removed_at is null
  group by i.transaction_id;
$$;

-- The same totals as before, plus how much of the cash has items listed.
drop function public.totals_by_member(timestamptz, timestamptz);
create function public.totals_by_member(
  p_from timestamptz default null, p_to timestamptz default null
) returns table (user_id uuid, cash_total numeric, cash_count bigint, food_count bigint, items_total numeric)
language sql stable set search_path = '' as $$
  select t.user_id,
         coalesce(sum(t.amount), 0),
         count(*) filter (where t.transaction_type = 'cash'),
         count(*) filter (where t.transaction_type = 'food'),
         coalesce(sum(i.total), 0)
  from public.transactions t
  left join (
    select p.transaction_id, sum(p.price) as total
    from public.purchase_items p where p.removed_at is null
    group by p.transaction_id
  ) i on i.transaction_id = t.id
  where t.status = 'active'
    and (p_from is null or t.created_at >= p_from)
    and (p_to is null or t.created_at < p_to)
  group by t.user_id
  order by 2 desc, 4 desc;
$$;

revoke execute on function
  public.stamp_purchase_item() from public, anon, authenticated;
revoke execute on function
  public.can_itemise(uuid), public.remove_purchase_item(uuid), public.item_totals(uuid[]),
  public.totals_by_member(timestamptz, timestamptz)
from public, anon;
grant execute on function
  public.can_itemise(uuid), public.remove_purchase_item(uuid), public.item_totals(uuid[]),
  public.totals_by_member(timestamptz, timestamptz)
to authenticated;
