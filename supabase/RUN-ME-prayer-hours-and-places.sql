-- Turns on prayer-hour sign-ups and the live places map on the Push page.
-- Paste this whole file into Supabase → SQL Editor → New query, and press Run.
-- Safe to run more than once.

-- Prayer hours for the push: people commit to pray for one hour on a push day.
-- Paste into the Supabase SQL editor and run once (safe to run again). Also in
-- schema.sql.
--
-- Anyone may commit (no sign-in) with just a first name. Nobody but an admin
-- can read the names back: the public page only sees how many people hold each
-- hour, through npl_prayer_counts. Whoever committed can take it back from the
-- same phone with the private token it kept (npl_prayer_cancel).

create table if not exists public.npl_prayer_slots (
  id         text primary key,
  event_id   text not null,
  day        date not null,
  hour       smallint not null,
  name       text not null,
  token      text not null,
  created_at timestamptz not null default now()
);

create index if not exists npl_prayer_slots_event_idx on public.npl_prayer_slots (event_id, day, hour);

alter table public.npl_prayer_slots drop constraint if exists npl_prayer_slots_sane;
alter table public.npl_prayer_slots add constraint npl_prayer_slots_sane check (
  length(btrim(event_id)) > 0 and length(event_id) <= 100
  and hour between 0 and 23
  and length(btrim(name)) > 0 and length(name) <= 60
  and length(token) between 16 and 64
);

alter table public.npl_prayer_slots enable row level security;

drop policy if exists "npl_prayer_slots anyone can commit" on public.npl_prayer_slots;
create policy "npl_prayer_slots anyone can commit" on public.npl_prayer_slots
  for insert to anon, authenticated with check (true);

drop policy if exists "npl_prayer_slots admin manage" on public.npl_prayer_slots;
create policy "npl_prayer_slots admin manage" on public.npl_prayer_slots
  for all to authenticated using (public.npl_is_admin()) with check (public.npl_is_admin());

-- How many people hold each hour. Counts only, never a name.
create or replace function public.npl_prayer_counts(p_event_id text)
returns table (day date, hour smallint, people bigint)
language sql stable security definer set search_path = public as $$
  select day, hour, count(*)::bigint
  from public.npl_prayer_slots
  where event_id = p_event_id
  group by day, hour
  order by day, hour;
$$;

-- Take back your own hour, from the phone that holds its token.
create or replace function public.npl_prayer_cancel(p_id text, p_token text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.npl_prayer_slots where id = p_id and token = p_token;
  return found;
end;
$$;

grant execute on function public.npl_prayer_counts(text) to anon, authenticated;
grant execute on function public.npl_prayer_cancel(text, text) to anon, authenticated;

-- Outreach spots: where teams went, pinned from the field. Paste into the
-- Supabase SQL editor and run once (safe to run again). Also in schema.sql.
--
-- Anyone may add a spot (teams do it from the street with no sign-in) and
-- anyone may read them back: a spot is a public place and a day, never a name,
-- a phone number or who was there. The database checks every row itself.

create table if not exists public.npl_push_spots (
  id         text primary key,
  event_id   text not null,
  day        date not null,
  region     text not null default '',
  place      text not null default '',
  lat        double precision not null,
  lon        double precision not null,
  created_at timestamptz not null default now()
);

create index if not exists npl_push_spots_event_idx on public.npl_push_spots (event_id, created_at);

alter table public.npl_push_spots drop constraint if exists npl_push_spots_sane;
alter table public.npl_push_spots add constraint npl_push_spots_sane check (
  length(btrim(event_id)) > 0 and length(event_id) <= 100
  and length(region) <= 120 and length(place) <= 120
  -- Southern California only: Ventura to San Diego, the coast to the desert.
  and lat between 32.5 and 35.2 and lon between -119.6 and -116.0
);

alter table public.npl_push_spots enable row level security;

drop policy if exists "npl_push_spots anyone can add" on public.npl_push_spots;
create policy "npl_push_spots anyone can add" on public.npl_push_spots
  for insert to anon, authenticated with check (true);

drop policy if exists "npl_push_spots anyone can read" on public.npl_push_spots;
create policy "npl_push_spots anyone can read" on public.npl_push_spots
  for select to anon, authenticated using (true);

drop policy if exists "npl_push_spots admin manage" on public.npl_push_spots;
create policy "npl_push_spots admin manage" on public.npl_push_spots
  for all to authenticated using (public.npl_is_admin()) with check (public.npl_is_admin());
