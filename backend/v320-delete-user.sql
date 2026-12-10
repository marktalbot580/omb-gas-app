-- OMB Gas Service – lets the owner delete a user from the Admin page.
-- Paste into Supabase > SQL Editor > Run (safe to run again).
-- Deleting a user also erases all of their customers, records, invoices, bookings and feedback (they are removed automatically with the account).
create or replace function public.admin_delete_user(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot delete your own account here'; end if;
  if exists (select 1 from public.admins where user_id = target) then raise exception 'You cannot delete an administrator'; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = target and s.status in ('active', 'past_due') and s.stripe_subscription_id is not null and not coalesce(s.comped, false)) then
    raise exception 'This person has a live paid subscription. Cancel it in Stripe first, then delete them.';
  end if;
  delete from auth.users where id = target;
end $$;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
