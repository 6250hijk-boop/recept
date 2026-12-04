begin;

create table if not exists public.stores (
  id text primary key,
  name text not null,
  address text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180)
);
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.stores,
  purchase_date date,
  posted_at timestamptz not null default now(),
  fingerprint text not null unique,
  actor_hash text not null
);
create index if not exists receipts_actor_time on public.receipts (actor_hash, posted_at desc);
create index if not exists receipts_posted_at on public.receipts (posted_at desc);
create table if not exists public.price_entries (
  id bigint generated always as identity primary key,
  receipt_id uuid not null references public.receipts on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  variant text not null check (char_length(variant) between 1 and 60),
  price integer not null check (price between 1 and 100000000)
);
create index if not exists price_entries_receipt on public.price_entries (receipt_id);
alter table public.stores enable row level security;
alter table public.receipts enable row level security;
alter table public.price_entries enable row level security;
revoke all on public.stores, public.receipts, public.price_entries from public, anon, authenticated;

-- Browser roles use search_prices for public results. The server publishes through publish_receipt.
drop policy if exists block_direct_access on public.stores;
create policy block_direct_access on public.stores
  as restrictive for all to anon, authenticated using (false) with check (false);
drop policy if exists block_direct_access on public.receipts;
create policy block_direct_access on public.receipts
  as restrictive for all to anon, authenticated using (false) with check (false);
drop policy if exists block_direct_access on public.price_entries;
create policy block_direct_access on public.price_entries
  as restrictive for all to anon, authenticated using (false) with check (false);

create or replace function public.publish_receipt(p_store jsonb, p_items jsonb, p_purchase_date date, p_actor text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  receipt_key uuid;
  store_key text := p_store->>'id';
  fingerprint_key text;
begin
  if p_purchase_date > (now() at time zone 'Asia/Seoul')::date then
    raise exception 'future_purchase_date';
  end if;
  perform pg_advisory_xact_lock(78141351);
  if (select count(*) from public.receipts where posted_at >= now() - interval '1 hour') >= 120
    or (select count(*) from public.receipts where actor_hash = p_actor and posted_at >= now() - interval '1 hour') >= 12 then
    raise exception 'publish_limit';
  end if;
  select encode(sha256(convert_to(jsonb_build_array(store_key,
    coalesce(p_purchase_date, (now() at time zone 'Asia/Seoul')::date),
    jsonb_agg(item order by item))::text, 'UTF8')), 'hex')
    into fingerprint_key from jsonb_array_elements(p_items) as items(item);
  insert into public.stores (id, name, address, lat, lng)
  values (store_key, p_store->>'name', p_store->>'address', (p_store->>'lat')::float8, (p_store->>'lng')::float8)
  on conflict (id) do update set name = excluded.name, address = excluded.address, lat = excluded.lat, lng = excluded.lng;
  insert into public.receipts (store_id, purchase_date, fingerprint, actor_hash)
  values (store_key, p_purchase_date, fingerprint_key, p_actor) returning id into receipt_key;
  insert into public.price_entries (receipt_id, name, variant, price)
  select receipt_key, item->>'name', item->>'variant', (item->>'price')::integer
  from jsonb_array_elements(p_items) as items(item);
  return receipt_key;
end;
$$;

create or replace function public.search_prices(p_query text, p_variant text, p_lat double precision, p_lng double precision, p_sort text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with matches as (
    select e.id, e.name, e.variant, e.price, r.posted_at, r.purchase_date,
      s.id as store_id, s.name as store_name, s.address, s.lat, s.lng,
      12742 * asin(least(1.0, sqrt(
        power(sin(radians(s.lat - p_lat) / 2), 2) +
        cos(radians(p_lat)) * cos(radians(s.lat)) * power(sin(radians(s.lng - p_lng) / 2), 2)
      ))) * case when p_lat is null then null else 1 end as distance_km
    from public.price_entries e
    join public.receipts r on r.id = e.receipt_id
    join public.stores s on s.id = r.store_id
    where char_length(trim(p_query)) between 1 and 80
      and strpos(lower(regexp_replace(e.name, '\s+', '', 'g')), lower(regexp_replace(trim(p_query), '\s+', '', 'g'))) > 0
  ), products as (
    select distinct name, variant from matches order by name, variant limit 40
  ), ranked as (
    select *, row_number() over (partition by store_id, lower(name), lower(variant) order by posted_at desc, id desc) as position
    from matches
    where (p_variant = '' or lower(name || ' / ' || variant) = lower(p_variant))
      and (p_lat is null or distance_km <= 3)
  ), latest as (
    select *, row_number() over (order by
      case when p_sort = 'price' then price end,
      case when p_sort = 'distance' then distance_km end nulls last,
      posted_at desc, id desc) as display_order from ranked where position = 1
  ), limited as (
    select * from latest where display_order <= 100
  )
  select jsonb_build_object(
    'variants', coalesce((select jsonb_agg(name || ' / ' || variant order by name, variant) from products), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(to_jsonb(l) || jsonb_build_object('history', coalesce(
      (select jsonb_agg(to_jsonb(h) order by h.position) from ranked h
        where h.store_id = l.store_id and lower(h.name) = lower(l.name)
          and lower(h.variant) = lower(l.variant) and h.position between 2 and 6), '[]'::jsonb))
      order by l.display_order) from limited l), '[]'::jsonb)
  );
$$;

alter function public.publish_receipt(jsonb, jsonb, date, text) owner to postgres;
alter function public.search_prices(text,text,double precision,double precision,text) owner to postgres;
revoke execute on function public.publish_receipt(jsonb, jsonb, date, text) from public, anon, authenticated;
grant execute on function public.publish_receipt(jsonb, jsonb, date, text) to service_role;
revoke execute on function public.search_prices(text,text,double precision,double precision,text) from public;
grant execute on function public.search_prices(text,text,double precision,double precision,text) to anon, authenticated;

commit;
