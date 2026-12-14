-- Only for the hosted Supabase project that iOS runs against in CI, never for production.
-- Runs on every reset before seed.sql (apps/mobile/e2e/native.sh):
--   pnpm dlx supabase@3.5.0 db reset --remote="$DB_URL" --sql-paths ci/hosted.sql --sql-paths seed.sql
-- `db reset --remote` rebuilds the public schema from the migrations but keeps auth and storage,
-- so this empties them to let the seed insert its users again. Steps for the operator: docs/ci-ios.md.

delete from auth.users;
set storage.allow_delete_query to 'true';
delete from storage.objects;

-- No mail leaves the test project: its send-email hook (enabled in the dashboard, Postgres
-- function public.ci_send_email) keeps the code here, and the Maestro flows read it with the
-- service key (apps/mobile/e2e/scripts/otp.js). RLS: only the hook writes and only service_role reads.
create table public.ci_otp (
  email text not null,
  token text not null,
  sent_at timestamptz not null default now()
);
alter table public.ci_otp enable row level security;
revoke all on public.ci_otp from anon, authenticated;
grant select on public.ci_otp to service_role;
grant insert on public.ci_otp to supabase_auth_admin;
create policy ci_otp_hook on public.ci_otp for insert to supabase_auth_admin with check (true);

create function public.ci_send_email(event jsonb) returns jsonb
language sql
as $$
  insert into public.ci_otp (email, token)
  values (event -> 'user' ->> 'email', event -> 'email_data' ->> 'token');
  select '{}'::jsonb;
$$;
revoke execute on function public.ci_send_email(jsonb) from public, anon, authenticated;
grant execute on function public.ci_send_email(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
