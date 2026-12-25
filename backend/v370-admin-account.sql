-- OMB Gas Service v370. Paste into Supabase > SQL Editor > Run (safe to run again).
-- Adds: Admin totals and search that work with any number of users, delete-my-own-account,
-- and two-step login protection for the Admin page.
-- If schema.sql or an older step is ever re-run, run this afterwards.
--
-- LOCKED OUT of Admin (lost your authenticator app)? Run this one line here, with your email:
--   delete from auth.mfa_factors where user_id = (select id from auth.users where lower(email) = 'you@example.com');

-- "is this the owner?" (shows the Admin button)
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- "may they use owner functions?" Once two-step login is on, the code must have been entered too.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() and (
    coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'));
$$;

-- one word for where each account stands (used by the two functions below; not callable from the app)
create or replace function public.sub_state(status text, trial_end timestamptz, comped boolean) returns text language sql stable set search_path = '' as $$
  select case when coalesce(comped, false) then 'free'
    when status = 'trialing' and trial_end > now() then 'trial'
    when status = 'trialing' then 'ended'
    when status = 'active' then 'paying'
    when status = 'past_due' then 'failed'
    else 'cancelled' end;
$$;

create or replace function public.admin_counts() returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'all',       count(*),
    'trial',     count(*) filter (where st = 'trial'),
    'paying',    count(*) filter (where st = 'paying'),
    'free',      count(*) filter (where st = 'free'),
    'ended',     count(*) filter (where st = 'ended'),
    'failed',    count(*) filter (where st = 'failed'),
    'cancelled', count(*) filter (where st = 'cancelled'),
    'ending',    count(*) filter (where st = 'trial' and trial_end <= now() + interval '3 days'))
  into out
  from (select public.sub_state(s.status, s.trial_end, s.comped) as st, s.trial_end
        from auth.users u left join public.subscriptions s on s.user_id = u.id) x;
  return out;
end $$;

-- a page of accounts, newest first, searched by email and filtered
create or replace function public.admin_users(q text default '', f text default 'all', lim int default 25, off_set int default 0)
returns table (user_id uuid, email text, created_at timestamptz, last_sign_in timestamptz, confirmed boolean, status text, trial_end timestamptz, period_end timestamptz, comped boolean, last_active timestamptz, total bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
  with x as (
    select u.id as uid, u.email::text as em, u.created_at as made, u.last_sign_in_at as seen, (u.email_confirmed_at is not null) as conf,
           s.status as st, s.trial_end as te, s.period_end as pe, coalesce(s.comped, false) as free
    from auth.users u left join public.subscriptions s on s.user_id = u.id
    where (coalesce(q, '') = '' or position(lower(q) in lower(u.email)) > 0)
      and (f = 'all'
        or public.sub_state(s.status, s.trial_end, s.comped) = f
        or (f = 'ending' and public.sub_state(s.status, s.trial_end, s.comped) = 'trial' and s.trial_end <= now() + interval '3 days'))
  ), page as (
    select x.*, count(*) over () as n from x order by made desc, uid limit least(greatest(lim, 1), 200) offset greatest(off_set, 0)
  )
  select p.uid, p.em, p.made, p.seen, p.conf, p.st, p.te, p.pe, p.free,
         (select max(d.server_at) from public.docs d where d.user_id = p.uid), p.n
  from page p order by p.made desc, p.uid;
end $$;

-- owner deleting someone: now also refuses a free-pass account that is still being charged
create or replace function public.admin_delete_user(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot delete your own account here'; end if;
  if exists (select 1 from public.admins where user_id = target) then raise exception 'You cannot delete an administrator'; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = target and s.status in ('active', 'past_due') and s.stripe_subscription_id is not null) then
    raise exception 'This person has a live paid subscription. Cancel it in Stripe first, then delete them.';
  end if;
  delete from auth.users where id = target;
end $$;

-- people deleting their own account. blocker is '' when they may, otherwise the reason they may not.
create or replace function public.delete_blocker() returns text language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return 'Please log in again.'; end if;
  if public.is_owner() then return 'The owner account cannot be deleted from the app.'; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.status in ('active', 'past_due') and s.stripe_subscription_id is not null) then
    return 'You still have a paid subscription. Cancel it first under Manage subscription. When the time you have paid for ends, you can delete your account. To do it sooner, email support@ombgas.com.';
  end if;
  if exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') and coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    return 'Enter your two-step code first.';
  end if;
  return '';
end $$;

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public as $$
declare why text := public.delete_blocker();
begin
  if why <> '' then raise exception '%', why; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- photos and signatures: people may remove their own (needed to delete an account properly)
drop policy if exists files_delete on storage.objects;
create policy files_delete on storage.objects for delete using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

revoke all on function public.sub_state(text, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.is_owner(), public.is_admin(), public.admin_counts(), public.admin_users(text, text, int, int), public.admin_delete_user(uuid), public.delete_blocker(), public.delete_my_account() from public, anon;
grant execute on function public.is_owner(), public.is_admin(), public.admin_counts(), public.admin_users(text, text, int, int), public.admin_delete_user(uuid), public.delete_blocker(), public.delete_my_account() to authenticated;
