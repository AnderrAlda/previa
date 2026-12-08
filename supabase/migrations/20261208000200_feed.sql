-- Feed: the check-ins of the people you follow, newest first, paginated by the cursor
-- (created_at, id) of the last row you already have. Security invoker, so the checkins
-- RLS still decides what each viewer sees: a night or venue that is not for you never shows.
create index checkins_user_time_idx on public.checkins (user_id, created_at desc, id desc);
drop index public.checkins_user_idx; -- the new index leads with user_id too

create function public.feed(p_before_at timestamptz default null, p_before_id uuid default null, p_limit int default 20)
returns setof public.checkins
language sql stable security invoker set search_path = '' as $$
  select c.*
  from public.checkins c
  where c.user_id in (select f.followee_id from public.follows f where f.follower_id = auth.uid())
    and (p_before_at is null or (c.created_at, c.id) < (p_before_at, p_before_id))
  order by c.created_at desc, c.id desc
  limit least(greatest(p_limit, 1), 50)
$$;

revoke execute on function public.feed(timestamptz, uuid, int) from public, anon;
grant execute on function public.feed(timestamptz, uuid, int) to authenticated;
