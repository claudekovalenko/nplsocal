-- Run once, before switching on Google sign-in. Paste into Supabase -> SQL Editor
-- -> New query, put your own Google address in the insert, and press Run.
-- Safe to run again.

-- 1. With Google on, anybody can create a login. A login alone must not be enough
--    to read the organizers' names and emails: only listed members can.
drop policy if exists "npl_members read" on public.npl_members;
create policy "npl_members read" on public.npl_members
  for select to authenticated using (public.npl_can_see_leads());

-- 2. Give your Google address admin access. Keep it lower case.
insert into public.npl_members (email, role, name)
values (lower('you@example.com'), 'admin', 'Your Name')
on conflict (email) do update set role = 'admin';

-- 3. Shows every account that has access.
select email, role, name, added_at from public.npl_members order by role, email;
