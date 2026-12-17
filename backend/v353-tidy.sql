-- Tidy-up from Supabase's checker. Applied to the live database on 17 Dec 2026. Safe to run again.
-- If schema.sql or an older step is ever re-run, run this afterwards.

-- not callable by people who are signed out
revoke all on function public.admin_overview(), public.has_access() from public, anon;
grant execute on function public.admin_overview(), public.has_access() to authenticated;
-- only ever run by the sign-up trigger
revoke all on function public.start_trial() from public, anon, authenticated;

alter function public.touch_server_at() set search_path = '';

-- check the login once per query, not once per row
alter policy docs_read on public.docs using (user_id = (select auth.uid()));
alter policy docs_insert on public.docs with check (user_id = (select auth.uid()) and public.has_access());
alter policy docs_update on public.docs using (user_id = (select auth.uid()) and public.has_access()) with check (user_id = (select auth.uid()));
alter policy subs_read on public.subscriptions using (user_id = (select auth.uid()));
alter policy feedback_insert on public.feedback with check (user_id = (select auth.uid()));
alter policy "own reminder log" on public.reminder_log using (user_id = (select auth.uid()));

create index if not exists feedback_user_id_idx on public.feedback (user_id);
