create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- pg_timezone_names lists only IANA names, so POSIX strings like 'XYZ+3',
-- which `at time zone` would accept, are rejected.
create function public.is_time_zone(p_time_zone text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone);
$$;

alter table public.cities
  add column time_zone text not null default 'Europe/Madrid'
    constraint cities_time_zone_valid check (public.is_time_zone(time_zone));

-- One prompt per city per week. week_of is the Monday of the city's local week.
create table public.night_prompts (
  city_id uuid not null references public.cities (id) on delete cascade,
  week_of date not null check (extract(isodow from week_of) = 1),
  fires_at timestamptz not null,
  sent_at timestamptz,
  primary key (city_id, week_of)
);
alter table public.night_prompts enable row level security;
revoke all on public.night_prompts from anon, authenticated;

-- A pseudo-random instant on Friday or Saturday night, 23:00 to 01:59 local.
-- Where the clocks jump forward at 01:00 (Atlantic/Canary, Europe/Lisbon),
-- 01:xx does not exist that night and `at time zone` would give 02:xx, so
-- the prompt moves one hour earlier.
create function public.night_prompt_fires_at(p_city uuid, p_week_of date, p_time_zone text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  -- Two-step mod, not abs(): abs() of the minimum bigint overflows.
  slot int := ((pg_catalog.hashtextextended(p_city::text || to_char(p_week_of, 'YYYY-MM-DD'), 0) % 360) + 360) % 360;
  local timestamp := p_week_of + case when slot < 180 then 4 else 5 end
    + time '23:00' + make_interval(mins => slot % 180);
  fires timestamptz := local at time zone p_time_zone;
begin
  if fires at time zone p_time_zone <> local then
    fires := (local - interval '1 hour') at time zone p_time_zone;
  end if;
  return fires;
end;
$$;

-- Creates this week's prompt for every city and claims the ones due now.
-- A row more than 30 minutes late is never sent (new city, cron outage).
-- Concurrent callers cannot both claim a row: the second waits on the row
-- lock and its `sent_at is null` re-check fails.
create function public.claim_night_prompts(p_now timestamptz default now())
returns table (city_id uuid, user_ids uuid[])
language sql
set search_path = ''
as $$
  insert into public.night_prompts (city_id, week_of, fires_at)
  select c.id, w.week_of, public.night_prompt_fires_at(c.id, w.week_of, c.time_zone)
  from public.cities c
  cross join lateral (select date_trunc('week', p_now at time zone c.time_zone)::date as week_of) w
  on conflict do nothing;

  with claimed as (
    update public.night_prompts np
    set sent_at = p_now
    where np.sent_at is null
      and np.fires_at <= p_now
      and np.fires_at > p_now - interval '30 minutes'
    returning np.city_id
  )
  select claimed.city_id, array_agg(p.id order by p.id)
  from claimed
  join public.profiles p on p.home_city_id = claimed.city_id
  group by claimed.city_id;
$$;

-- Supabase grants new functions to anon and authenticated by default.
revoke execute on function public.night_prompt_fires_at(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.claim_night_prompts(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_night_prompts(timestamptz) to service_role;

-- Production needs the Vault secrets project_url and service_role_key.
-- Without them (local, CI) the cron tick does nothing.
create function public.invoke_night_prompt()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  key text;
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'service_role_key';
  if url is null or key is null then
    return;
  end if;
  perform net.http_post(
    url := url || '/functions/v1/night-prompt',
    headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end;
$$;

revoke execute on function public.invoke_night_prompt() from public, anon, authenticated;

select cron.schedule('night-prompt', '*/5 * * * *', 'select public.invoke_night_prompt()');
