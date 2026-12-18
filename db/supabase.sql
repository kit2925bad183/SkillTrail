-- Optional pilot store. Apply once to a dedicated Supabase project.
-- Only the Node server's secret can read or write. No direct client policy.
begin;
create table if not exists public.skilltrail_records(
  key text primary key,
  revision bigint not null default 0,
  value jsonb not null
);
alter table public.skilltrail_records enable row level security;
revoke all on table public.skilltrail_records from public, anon, authenticated;
grant select, insert, update, delete on table public.skilltrail_records to service_role;
commit;
