-- v339: let receipts sync to the account. Paste into Supabase > SQL Editor > Run (safe to run again).
alter table public.docs drop constraint if exists docs_kind_check;
alter table public.docs add constraint docs_kind_check check (kind in ('customer','record','invoice','settings','booking','expense'));
