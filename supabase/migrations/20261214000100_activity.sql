-- Activity (#78): what other people did with you (followed you, reacted to or commented on
-- your night, copied your route) and the badges you unlocked. Rows are written only by the
-- triggers below, never by clients, and each person reads only their own.

create type public.activity_kind as enum ('follow', 'reaction', 'comment', 'route_save', 'badge');

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  -- Who the activity is for.
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.activity_kind not null,
  actor_id uuid references public.profiles (id) on delete cascade,
  night_id uuid references public.nights (id) on delete cascade,
  comment_id uuid references public.night_comments (id) on delete cascade,
  city_id uuid references public.cities (id) on delete cascade,
  reaction public.reaction,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (actor_id is distinct from user_id),
  check (case kind
    when 'follow' then actor_id is not null and night_id is null and comment_id is null and city_id is null and reaction is null
    when 'reaction' then actor_id is not null and night_id is not null and comment_id is null and city_id is null and reaction is not null
    when 'comment' then actor_id is not null and night_id is not null and comment_id is not null and city_id is null and reaction is null
    when 'route_save' then actor_id is not null and night_id is not null and comment_id is null and city_id is null and reaction is null
    when 'badge' then actor_id is null and night_id is null and comment_id is null and city_id is not null and reaction is null
  end),
  -- One row per follow, per reaction, per saved route, per comment and per badge.
  constraint activity_once unique nulls not distinct (user_id, kind, actor_id, night_id, comment_id, city_id)
);
create index activity_inbox_idx on public.activity (user_id, created_at desc);
create index activity_actor_idx on public.activity (actor_id);
create index activity_night_idx on public.activity (night_id);
create index activity_comment_idx on public.activity (comment_id);

alter table public.activity enable row level security;
revoke all on public.activity from anon, authenticated;
grant select on public.activity to authenticated;
create policy activity_read on public.activity for select to authenticated using (user_id = auth.uid());

-- Opening the activity screen marks read what it showed, nothing older.
create function public.read_activity(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update public.activity set read_at = now()
  where user_id = auth.uid() and id = any (p_ids) and read_at is null;
end;
$$;
revoke execute on function public.read_activity(uuid[]) from public, anon;
grant execute on function public.read_activity(uuid[]) to authenticated;

-- Push preferences, private to their owner. No row means the defaults.
create table public.push_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  activity boolean not null default true
);
alter table public.push_settings enable row level security;
revoke all on public.push_settings from anon, authenticated;
grant select, insert, update on public.push_settings to authenticated;
create policy push_settings_read on public.push_settings for select to authenticated using (user_id = auth.uid());
create policy push_settings_insert on public.push_settings for insert to authenticated with check (user_id = auth.uid());
create policy push_settings_update on public.push_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Writers. Each runs as the table owner: the person acting cannot write someone else's inbox.

create function public.activity_on_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity (user_id, kind, actor_id)
    values (new.followee_id, 'follow', new.follower_id)
    on conflict on constraint activity_once do nothing;
    return new;
  end if;
  delete from public.activity
  where user_id = old.followee_id and kind = 'follow' and actor_id = old.follower_id;
  return old;
end;
$$;
create trigger follows_activity after insert or delete on public.follows
  for each row execute function public.activity_on_follow();

-- Changing a reaction brings it back to the top, unread.
create function public.activity_on_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.activity
    where kind = 'reaction' and night_id = old.night_id and actor_id = old.user_id;
    return old;
  end if;
  select n.user_id into owner from public.nights n where n.id = new.night_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;
  insert into public.activity (user_id, kind, actor_id, night_id, reaction)
  values (owner, 'reaction', new.user_id, new.night_id, new.reaction)
  on conflict on constraint activity_once do update
    set reaction = excluded.reaction, created_at = now(), read_at = null;
  return new;
end;
$$;
create trigger night_reactions_activity after insert or update of reaction or delete on public.night_reactions
  for each row execute function public.activity_on_reaction();

-- A deleted comment takes its row with it (comment_id cascades).
create function public.activity_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select n.user_id into owner from public.nights n where n.id = new.night_id;
  if owner is not null and owner <> new.user_id then
    insert into public.activity (user_id, kind, actor_id, night_id, comment_id)
    values (owner, 'comment', new.user_id, new.night_id, new.id);
  end if;
  return new;
end;
$$;
create trigger night_comments_activity after insert on public.night_comments
  for each row execute function public.activity_on_comment();

create function public.activity_on_route_save()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.activity
    where kind = 'route_save' and night_id = old.night_id and actor_id = old.user_id;
    return old;
  end if;
  select n.user_id into owner from public.nights n where n.id = new.night_id;
  if owner is not null and owner <> new.user_id then
    insert into public.activity (user_id, kind, actor_id, night_id)
    values (owner, 'route_save', new.user_id, new.night_id)
    on conflict on constraint activity_once do nothing;
  end if;
  return new;
end;
$$;
create trigger route_saves_activity after insert or delete on public.route_saves
  for each row execute function public.activity_on_route_save();

-- The check-in that makes you a local of a city (see local_badges) unlocks the badge, once.
create function public.activity_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  city uuid;
begin
  select n.city_id into city from public.nights n where n.id = new.night_id;
  if (
    select count(distinct n.night_of)
    from public.nights n
    where n.user_id = new.user_id
      and n.city_id = city
      and exists (select 1 from public.checkins k where k.night_id = n.id)
  ) >= 20 then
    insert into public.activity (user_id, kind, city_id)
    values (new.user_id, 'badge', city)
    on conflict on constraint activity_once do nothing;
  end if;
  return new;
end;
$$;
create trigger checkins_activity after insert on public.checkins
  for each row execute function public.activity_on_checkin();

-- Locals from before activity existed already have their badge: recorded as read.
insert into public.activity (user_id, kind, city_id, read_at)
select n.user_id, 'badge', n.city_id, now()
from public.nights n
where exists (select 1 from public.checkins k where k.night_id = n.id)
group by n.user_id, n.city_id
having count(distinct n.night_of) >= 20
on conflict on constraint activity_once do nothing;

revoke execute on function public.activity_on_follow() from public, anon, authenticated;
revoke execute on function public.activity_on_reaction() from public, anon, authenticated;
revoke execute on function public.activity_on_comment() from public, anon, authenticated;
revoke execute on function public.activity_on_route_save() from public, anon, authenticated;
revoke execute on function public.activity_on_checkin() from public, anon, authenticated;

-- Push for what matters (not reactions), unless its owner turned activity pushes off.
-- The copy matches activityText in packages/core/src/activity.ts. Null means no push.
create function public.activity_push_message(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'user_ids', jsonb_build_array(a.user_id),
    'title', case when a.kind = 'badge' then 'insignia nueva' else '@' || p.username end,
    'body', case a.kind
      when 'follow' then 'te sigue.'
      when 'comment' then 'ha comentado tu noche.'
      when 'route_save' then 'se ha copiado tu ruta.'
      when 'badge' then 'ya eres local de ' || c.name || '.'
    end,
    'data', jsonb_build_object('url', '/activity')
  )
  from public.activity a
  left join public.profiles p on p.id = a.actor_id
  left join public.cities c on c.id = a.city_id
  where a.id = p_id
    and a.kind <> 'reaction'
    and coalesce((select s.activity from public.push_settings s where s.user_id = a.user_id), true)
$$;
revoke execute on function public.activity_push_message(uuid) from public, anon, authenticated;

-- At most one push per sender and kind every 10 minutes, so following and unfollowing in a
-- loop, or a flood of comments, does not become a flood of pushes. The row stays in activity.
create table public.activity_pushes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  kind public.activity_kind not null,
  sent_at timestamptz not null default now(),
  constraint activity_pushes_once unique nulls not distinct (user_id, actor_id, kind)
);
alter table public.activity_pushes enable row level security;
revoke all on public.activity_pushes from anon, authenticated;

-- The message for a fresh activity row, or null when it should not push; records the push.
create function public.claim_activity_push(p_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  message jsonb := public.activity_push_message(p_id);
  claimed boolean;
begin
  if message is null then
    return null;
  end if;
  insert into public.activity_pushes (user_id, actor_id, kind)
  select a.user_id, a.actor_id, a.kind from public.activity a where a.id = p_id
  on conflict on constraint activity_pushes_once do update
    set sent_at = now()
    where public.activity_pushes.sent_at < now() - interval '10 minutes'
  returning true into claimed;
  return case when claimed then message end;
end;
$$;
revoke execute on function public.claim_activity_push(uuid) from public, anon, authenticated;

-- Same Vault secrets as the night prompt; without them (local, CI) nothing is sent.
-- pg_net queues the request and sends it after commit, so the writer never waits on Expo.
create function public.push_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  key text;
  message jsonb := public.claim_activity_push(new.id);
begin
  if message is null then
    return null;
  end if;
  select decrypted_secret into url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'service_role_key';
  if url is null or key is null then
    return null;
  end if;
  perform net.http_post(
    url := url || '/functions/v1/push',
    headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'Content-Type', 'application/json'),
    body := message
  );
  return null;
end;
$$;
revoke execute on function public.push_activity() from public, anon, authenticated;
-- Only for fresh rows: a reaction changed or a backfilled badge never pushes.
create trigger activity_push after insert on public.activity
  for each row when (new.read_at is null) execute function public.push_activity();
