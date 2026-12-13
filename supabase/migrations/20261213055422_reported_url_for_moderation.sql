-- Persist the exact public link submitted with every abuse report.
-- This table is service-role-only; the bearer URL is never exposed to anon/authenticated clients.
alter table public.abuse_reports
  add column if not exists reported_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'abuse_reports_reported_url_length_check'
      and conrelid = 'public.abuse_reports'::regclass
  ) then
    alter table public.abuse_reports
      add constraint abuse_reports_reported_url_length_check
      check (reported_url is null or char_length(reported_url) between 1 and 2048);
  end if;
end $$;

comment on column public.abuse_reports.reported_url is
  'Canonical public URL submitted by the reporter; readable only by service_role through the existing table grants.';
