-- RLS / privilege tests. Two users (alice, bob), an anonymous visitor and the service role.
-- Any failed expectation raises an exception => non-zero exit (psql -v ON_ERROR_STOP=1).
-- Works on plain PostgreSQL with 00_supabase_stub.sql, and on a real Supabase database.
set client_min_messages = notice;

create temp table t_results (name text, ok boolean);
grant all on t_results to public;
create temp table t_ids (name text primary key, id uuid not null);
grant all on t_ids to public;

create function pg_temp.act_as(who text, uid uuid default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  perform set_config('request.jwt.claims', case when uid is null then '' else json_build_object('sub', uid, 'role', who)::text end, true);
  execute format('set local role %s', case who when 'anon' then 'anon' when 'service_role' then 'service_role' when 'authenticated' then 'authenticated' else 'postgres' end);
end $$;

create function pg_temp.check_that(name text, cond boolean) returns void language plpgsql as $$
begin
  insert into t_results values (name, coalesce(cond, false));
  if coalesce(cond, false) then raise notice 'PASS  %', name; else raise exception 'FAIL  %', name; end if;
end $$;

-- run a count query; -1 when the role is not even allowed to run it
create function pg_temp.count_or_denied(sql text) returns bigint language plpgsql as $$
declare n bigint;
begin execute sql into n; return n; exception when insufficient_privilege then return -1; end $$;

-- run `sql`; return the SQLSTATE of the error, or 'ok'
create function pg_temp.sqlstate_of(sql text) returns text language plpgsql as $function$
begin
  execute sql;
  return 'ok';
exception when others then
  return sqlstate;
end $function$;

create function pg_temp.make_proposal(p_key text, p_title text, p_config jsonb) returns uuid
language plpgsql as $function$
declare v_id uuid;
begin
  insert into public.proposals (title, template_key, draft_config)
  values (p_title, 'classic-interactive', p_config)
  returning id into v_id;
  insert into pg_temp.t_ids(name, id) values (p_key, v_id);
  return v_id;
end;
$function$;

create function pg_temp.proposal_id(p_key text) returns uuid
language sql as $function$
  select id from pg_temp.t_ids where name = p_key
$function$;

create function pg_temp.make_asset(p_key text, p_proposal_key text, p_owner uuid, p_filename text) returns uuid
language plpgsql as $function$
declare v_id uuid;
begin
  insert into public.proposal_assets (proposal_id, owner_id, storage_path, asset_type, mime_type, size_bytes)
  values (pg_temp.proposal_id(p_proposal_key), p_owner,
          p_owner::text || '/' || pg_temp.proposal_id(p_proposal_key)::text || '/' || p_filename,
          'image', 'image/jpeg', 1000)
  returning id into v_id;
  insert into pg_temp.t_ids(name, id) values (p_key, v_id);
  return v_id;
end;
$function$;

-- The production hardening migration revokes PUBLIC's default function EXECUTE grant.
-- These temporary assertion helpers are intentionally callable after SET ROLE in this test.
grant execute on all functions in schema pg_temp to public;

begin;
select pg_temp.act_as('postgres');
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.test');
select pg_temp.check_that('signup trigger creates a profile per user', (select count(*) from public.profiles) = 2);

-- ---------------------------------------------------------------- proposals: owner isolation
select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.make_proposal('alice', 'Alice draft', '{"v":1}'::jsonb);
select pg_temp.check_that('alice can INSERT her own proposal (owner_id defaults to auth.uid())',
  (select owner_id from public.proposals where id = pg_temp.proposal_id('alice')) = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.check_that('alice SELECT sees exactly her proposal', (select count(*) from public.proposals) = 1);
select pg_temp.check_that('alice cannot INSERT a proposal owned by bob (column not grantable)',
  pg_temp.sqlstate_of($q$insert into public.proposals (owner_id, draft_config) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '{}')$q$) = '42501');
select pg_temp.check_that('alice cannot read share_token_hash', pg_temp.sqlstate_of('select share_token_hash from public.proposals') = '42501');
select pg_temp.check_that('alice cannot read published_snapshot', pg_temp.sqlstate_of('select published_snapshot from public.proposals') = '42501');
select pg_temp.check_that('alice cannot set status/expiry herself',
  pg_temp.sqlstate_of($q$update public.proposals set status = 'published'$q$) = '42501'
  and pg_temp.sqlstate_of($q$update public.proposals set expires_at = now() + interval '30 days'$q$) = '42501'
  and pg_temp.sqlstate_of($q$update public.proposals set share_token_hash = repeat('a', 64)$q$) = '42501');
update public.proposals set title = 'Alice renamed' where id = pg_temp.proposal_id('alice');
select pg_temp.check_that('alice can UPDATE title of her own draft', (select title from public.proposals) = 'Alice renamed');
select pg_temp.check_that('alice cannot call publish_proposal directly',
  pg_temp.sqlstate_of($q$select public.publish_proposal('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',pg_temp.proposal_id('alice'),repeat('a',64),6,'{}')$q$) = '42501');
select pg_temp.check_that('alice cannot call lookup_publication / mark_expired / rate limit',
  pg_temp.sqlstate_of($q$select * from public.lookup_publication(repeat('a',64))$q$) = '42501'
  and pg_temp.sqlstate_of('select public.mark_expired()') = '42501'
  and pg_temp.sqlstate_of($q$select public.consume_rate_limit('x','y',1,60)$q$) = '42501');

select pg_temp.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.check_that('bob SELECT sees none of alice''s proposals', (select count(*) from public.proposals) = 0);
select pg_temp.check_that('bob SELECT by guessed id returns nothing', (select count(*) from public.proposals where id = pg_temp.proposal_id('alice')) = 0);
update public.proposals set title = 'hacked' where id = pg_temp.proposal_id('alice');
delete from public.proposals where id = pg_temp.proposal_id('alice');
select pg_temp.act_as('postgres');
select pg_temp.check_that('bob UPDATE/DELETE of alice''s proposal changed nothing',
  (select title from public.proposals where id = pg_temp.proposal_id('alice')) = 'Alice renamed');
select pg_temp.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.make_proposal('bob', 'Bob draft', '{}'::jsonb);
select pg_temp.check_that('bob sees exactly his own proposal', (select count(*) from public.proposals) = 1);
select pg_temp.check_that('bob cannot hand his proposal to alice (UPDATE owner_id)',
  pg_temp.sqlstate_of($q$update public.proposals set owner_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$) = '42501');

select pg_temp.act_as('anon');
select pg_temp.check_that('anonymous visitor cannot SELECT proposals', pg_temp.sqlstate_of('select 1 from public.proposals') = '42501');
select pg_temp.check_that('anonymous visitor cannot INSERT proposals', pg_temp.sqlstate_of($q$insert into public.proposals (draft_config) values ('{}')$q$) = '42501');
select pg_temp.check_that('anonymous visitor cannot read profiles or assets',
  pg_temp.sqlstate_of('select 1 from public.profiles') = '42501' and pg_temp.sqlstate_of('select 1 from public.proposal_assets') = '42501');
select pg_temp.check_that('anonymous visitor cannot read internal tables',
  pg_temp.sqlstate_of('select 1 from public.rate_events') = '42501' and pg_temp.sqlstate_of('select 1 from public.storage_delete_queue') = '42501'
  and pg_temp.sqlstate_of('select 1 from public.abuse_reports') = '42501');
select pg_temp.check_that('templates are readable by anonymous visitors', (select count(*) from public.templates) >= 1);

-- ---------------------------------------------------------------- profiles
select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.check_that('alice sees only her own profile', (select count(*) from public.profiles) = 1);
update public.profiles set display_name = 'Alice' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
update public.profiles set display_name = 'pwned' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select pg_temp.act_as('postgres');
select pg_temp.check_that('profile UPDATE only affects the caller',
  (select display_name from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 'Alice'
  and (select display_name from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = '');

-- ---------------------------------------------------------------- assets + storage
select pg_temp.act_as('service_role');
select pg_temp.make_asset('alice_asset', 'alice', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'asset.jpg');
select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.check_that('alice sees her asset', (select count(*) from public.proposal_assets) = 1);
select pg_temp.check_that('authenticated users cannot INSERT assets directly (server-validated only)',
  pg_temp.sqlstate_of($q$insert into public.proposal_assets (proposal_id, owner_id, storage_path, asset_type, mime_type, size_bytes) values (pg_temp.proposal_id('alice'),'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','x','image','image/png',1)$q$) = '42501');
select pg_temp.check_that('storage path column is not exposed to clients', pg_temp.sqlstate_of('select storage_path from public.proposal_assets') = '42501');
select pg_temp.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.check_that('bob cannot see alice''s asset', (select count(*) from public.proposal_assets) = 0);
delete from public.proposal_assets where id = pg_temp.proposal_id('alice_asset');
select pg_temp.act_as('postgres');
select pg_temp.check_that('bob cannot DELETE alice''s asset', (select count(*) from public.proposal_assets) = 1);

-- storage.objects policies (private bucket, owner folder only)
select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into storage.objects (bucket_id, name) values ('proposal-media', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/' || pg_temp.proposal_id('alice')::text || '/f.jpg');
select pg_temp.check_that('alice can upload into her own folder', true);
select pg_temp.check_that('alice cannot upload into bob''s folder',
  pg_temp.sqlstate_of($q$insert into storage.objects (bucket_id, name) values ('proposal-media', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/x/f.jpg')$q$) = '42501');
select pg_temp.check_that('alice cannot upload to another bucket', pg_temp.sqlstate_of($q$insert into storage.objects (bucket_id, name) values ('other', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x.jpg')$q$) in ('42501', '23503'));
select pg_temp.check_that('path traversal in the folder segment is rejected',
  pg_temp.sqlstate_of($q$insert into storage.objects (bucket_id, name) values ('proposal-media', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/../bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/f.jpg')$q$) = '42501');
select pg_temp.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.check_that('bob cannot read alice''s files', (select count(*) from storage.objects) = 0);
delete from storage.objects;
select pg_temp.act_as('anon');
select pg_temp.check_that('anon cannot read any files (denied or zero rows)', pg_temp.count_or_denied('select count(*) from storage.objects') in (-1, 0));
select pg_temp.act_as('postgres');
select pg_temp.check_that('bob''s DELETE on storage.objects removed nothing', (select count(*) from storage.objects where name like 'aaaaaaaa%') >= 1);

-- ---------------------------------------------------------------- publishing lifecycle (service role only)
select pg_temp.act_as('service_role');
select pg_temp.check_that('invalid duration is rejected (max 24h)',
  pg_temp.sqlstate_of($q$select public.publish_proposal('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',pg_temp.proposal_id('alice'),repeat('a',64),48,'{}')$q$) = '22023');
select pg_temp.check_that('bob cannot publish alice''s proposal',
  pg_temp.sqlstate_of($q$select public.publish_proposal('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',pg_temp.proposal_id('alice'),repeat('b',64),6,'{}')$q$) = 'P0002');
select public.publish_proposal('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', pg_temp.proposal_id('alice'), repeat('a', 64), 6, '{"hello":"world"}');
select pg_temp.check_that('live link resolves to its snapshot', (select state from public.lookup_publication(repeat('a', 64))) = 'live'
  and (select snapshot ->> 'hello' from public.lookup_publication(repeat('a', 64))) = 'world');
select pg_temp.check_that('expiry is ~6h from the database clock',
  (select expires_at from public.lookup_publication(repeat('a', 64))) between now() + interval '5 hours 59 minutes' and now() + interval '6 hours 1 minute');
select pg_temp.check_that('unknown token => missing', (select state from public.lookup_publication(repeat('f', 64))) = 'missing');

select pg_temp.act_as('postgres');
update public.proposals set expires_at = now() - interval '1 second' where id = pg_temp.proposal_id('alice');
select pg_temp.act_as('service_role');
select pg_temp.check_that('expired link is denied immediately (before any cleanup job ran)',
  (select state from public.lookup_publication(repeat('a', 64))) = 'expired' and (select snapshot from public.lookup_publication(repeat('a', 64))) is null);
select pg_temp.check_that('mark_expired flips exactly one published+expired proposal', public.mark_expired() = 1);
select pg_temp.check_that('...and schedules its cleanup', (select cleanup_status from public.proposals where id = pg_temp.proposal_id('alice')) = 'pending'
  and (select status from public.proposals where id = pg_temp.proposal_id('alice')) = 'expired');

select public.publish_proposal('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', pg_temp.proposal_id('alice'), repeat('c', 64), 1, '{"n":2}');
select pg_temp.check_that('re-publish rotates the token: old link dead, new link live',
  (select state from public.lookup_publication(repeat('a', 64))) = 'missing' and (select state from public.lookup_publication(repeat('c', 64))) = 'live');
select public.revoke_publication('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', pg_temp.proposal_id('alice'));
select pg_temp.check_that('revoked link is denied and cleanup is pending',
  (select state from public.lookup_publication(repeat('c', 64))) = 'revoked'
  and (select cleanup_status from public.proposals where id = pg_temp.proposal_id('alice')) = 'pending');
select pg_temp.check_that('bob cannot revoke alice''s link',
  pg_temp.sqlstate_of($q$select public.revoke_publication('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',pg_temp.proposal_id('alice'))$q$) = 'P0002');

-- ---------------------------------------------------------------- rate limiting, cleanup helpers
select pg_temp.check_that('rate limiter allows N then blocks',
  public.consume_rate_limit('ip1', 'view', 3, 60) and public.consume_rate_limit('ip1', 'view', 3, 60) and public.consume_rate_limit('ip1', 'view', 3, 60)
  and not public.consume_rate_limit('ip1', 'view', 3, 60) and public.consume_rate_limit('ip2', 'view', 3, 60));

select pg_temp.act_as('postgres');
update storage.objects set created_at = now() - interval '3 hours' where name like '%/f.jpg';
select pg_temp.act_as('service_role');
select pg_temp.check_that('orphan sweep queues unregistered old uploads', public.queue_orphan_uploads() >= 1);
select pg_temp.check_that('proposal_usage totals assets', (select asset_count from public.proposal_usage(pg_temp.proposal_id('alice'))) = 1
  and (select total_bytes from public.proposal_usage(pg_temp.proposal_id('alice'))) = 1000);

-- ---------------------------------------------------------------- deletes cascade and queue file removal
select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
delete from public.proposals where id = pg_temp.proposal_id('alice');
select pg_temp.act_as('service_role');
select pg_temp.check_that('deleting a proposal cascades to assets and queues the files for removal',
  (select count(*) from public.proposal_assets) = 0
  and exists (select 1 from public.storage_delete_queue where path like '%/asset.jpg'));

-- ---------------------------------------------------------------- creation limits
select pg_temp.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
do $$ begin
  for i in 1..19 loop insert into public.proposals (template_key, draft_config) values ('classic-interactive', '{}'); end loop;
end $$;
select pg_temp.check_that('21st proposal within an hour is refused (abuse guard)',
  pg_temp.sqlstate_of($q$insert into public.proposals (template_key, draft_config) values ('classic-interactive', '{}')$q$) = 'P0001');

-- Moderation account block: immediate public denial + prevention of new drafts.
select pg_temp.act_as('postgres');
insert into auth.users (id, email) values
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'carol@example.test');
select pg_temp.act_as('authenticated', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
select pg_temp.make_proposal('carol', 'Carol draft', '{}'::jsonb);
select pg_temp.act_as('service_role');
select public.publish_proposal('cccccccc-cccc-cccc-cccc-cccccccccccc', pg_temp.proposal_id('carol'), repeat('d', 64), 6, '{"blocked":true}');
insert into public.user_blocks (user_id, reason, created_by)
values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'test block', 'rls test');
select pg_temp.check_that('blocked creator links are denied during public resolution',
  (select state from public.lookup_publication(repeat('d', 64))) = 'revoked'
  and (select snapshot from public.lookup_publication(repeat('d', 64))) is null);
select pg_temp.act_as('authenticated', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
select pg_temp.check_that('blocked account cannot create another proposal',
  pg_temp.sqlstate_of($q$insert into public.proposals (template_key, draft_config) values ('classic-interactive', '{}')$q$) = '42501');
update public.proposals set title = 'blocked update' where owner_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select pg_temp.act_as('postgres');
select pg_temp.check_that('blocked account cannot edit existing drafts',
  (select count(*) from public.proposals where owner_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc' and title = 'blocked update') = 0);
select pg_temp.act_as('authenticated', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
select pg_temp.check_that('blocklist table is not readable by normal users',
  pg_temp.sqlstate_of('select user_id from public.user_blocks') = '42501');

select pg_temp.act_as('postgres');
select pg_temp.check_that('draft_config must be a JSON object', pg_temp.sqlstate_of($q$insert into public.proposals (owner_id, template_key, draft_config) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'classic-interactive', '[]')$q$) = '23514');
delete from auth.users where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select pg_temp.check_that('account deletion cascades (profile and proposals removed)',
  (select count(*) from public.proposals where owner_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0
  and (select count(*) from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0);
-- Backend-only operational tables: browser roles must have no SQL access at all.
select pg_temp.act_as('anon');
select pg_temp.check_that('anon cannot query moderation or operational tables',
  pg_temp.sqlstate_of('select * from public.abuse_reports') = '42501'
  and pg_temp.sqlstate_of('select * from public.cleanup_runs') = '42501'
  and pg_temp.sqlstate_of('select * from public.rate_events') = '42501'
  and pg_temp.sqlstate_of('select * from public.storage_delete_queue') = '42501'
  and pg_temp.sqlstate_of('select * from public.user_blocks') = '42501');

select pg_temp.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.check_that('authenticated users cannot query moderation or operational tables',
  pg_temp.sqlstate_of('select * from public.abuse_reports') = '42501'
  and pg_temp.sqlstate_of('select * from public.cleanup_runs') = '42501'
  and pg_temp.sqlstate_of('select * from public.rate_events') = '42501'
  and pg_temp.sqlstate_of('select * from public.storage_delete_queue') = '42501'
  and pg_temp.sqlstate_of('select * from public.user_blocks') = '42501');

select pg_temp.act_as('service_role');
select pg_temp.check_that('service role retains required backend table access',
  has_table_privilege('service_role', 'public.abuse_reports', 'SELECT')
  and has_table_privilege('service_role', 'public.cleanup_runs', 'SELECT')
  and has_table_privilege('service_role', 'public.rate_events', 'SELECT')
  and has_table_privilege('service_role', 'public.storage_delete_queue', 'SELECT')
  and has_table_privilege('service_role', 'public.user_blocks', 'SELECT'));

do $$ begin raise notice '== % checks passed ==', (select count(*) filter (where ok) from t_results); end $$;
rollback;
