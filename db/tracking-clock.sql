-- Run after the matching production deployment. Only the KIT production
-- host receives the short-lived random ticket. No static secret in cron.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $check$
begin
  if not (select relrowsecurity from pg_class where oid='public.skilltrail_records'::regclass)
    or has_table_privilege('anon','public.skilltrail_records','select,insert,update,delete')
    or has_table_privilege('authenticated','public.skilltrail_records','select,insert,update,delete')
  then raise exception 'Apply the private SkillTrail store permissions first';
  end if;
end;
$check$;

create schema if not exists skilltrail_jobs;
revoke all on schema skilltrail_jobs from public, anon, authenticated;
create or replace function skilltrail_jobs.tick() returns void
language plpgsql security invoker set search_path = pg_catalog
as $tick$
declare
  ticket text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  request_id bigint;
begin
  -- pg_net sends only after commit. The server consumes the digest once by
  -- revision check and replaces it with an encrypted receipt.
  request_id := net.http_post(
    url := 'https://skill-trail-theta.vercel.app/api',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','SkillTrail ' || ticket),
    body := '{}'::jsonb, timeout_milliseconds := 55000);
  insert into public.skilltrail_records(key,revision,value)
    values ('tracking-ticket-v1',request_id*2,jsonb_build_object(
      'digest',encode(sha256(convert_to(ticket,'UTF8')),'hex'),
      'at',floor(extract(epoch from clock_timestamp())*1000)::bigint))
    on conflict (key) do update set revision=excluded.revision, value=excluded.value;
end;
$tick$;
revoke all on function skilltrail_jobs.tick() from public, anon, authenticated;
select cron.schedule('skilltrail-tracking-v1','* * * * *','select skilltrail_jobs.tick()');
