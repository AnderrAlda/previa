-- Row-level security. Every visibility rule goes through can_see; child rows
-- (check-ins, ratings, list items, companions) are visible only when their
-- parent rows are, because the subqueries below run under the caller's RLS.

-- Security definer so it can read audience_members, which only owners see.
create function public.can_see(owner uuid, vis public.visibility) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when vis = 'public' then true
    when can_see.owner = auth.uid() then true
    when vis = 'followers' then exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.followee_id = can_see.owner)
    when vis = 'chosen' then exists (
      select 1 from public.audience_members a
      where a.owner_id = can_see.owner and a.member_id = auth.uid())
    else false
  end
$$;

-- Friends = mutual follow. Used by presence.
create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows where follower_id = a and followee_id = b)
     and exists (select 1 from public.follows where follower_id = b and followee_id = a)
$$;

alter table public.cities enable row level security;
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.audience_members enable row level security;
alter table public.venues enable row level security;
alter table public.nights enable row level security;
alter table public.night_companions enable row level security;
alter table public.checkins enable row level security;
alter table public.ratings enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.route_saves enable row level security;
alter table public.presence enable row level security;
alter table public.push_tokens enable row level security;

-- cities: read-only catalogue, written by migrations and seeds.
create policy cities_read on public.cities for select to authenticated using (true);

-- profiles
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- follows: the graph is public; you follow as yourself, and either side can end it.
create policy follows_read on public.follows for select to authenticated using (true);
create policy follows_insert on public.follows for insert to authenticated
  with check (follower_id = auth.uid());
create policy follows_delete on public.follows for delete to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());

-- audience_members: only the owner sees and edits their chosen audience.
create policy audience_owner on public.audience_members for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- venues
create policy venues_read on public.venues for select to authenticated
  using (public.can_see(created_by, visibility));
create policy venues_insert on public.venues for insert to authenticated
  with check (created_by = auth.uid());
create policy venues_update on public.venues for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy venues_delete on public.venues for delete to authenticated
  using (created_by = auth.uid());

-- nights
create policy nights_read on public.nights for select to authenticated
  using (public.can_see(user_id, visibility));
create policy nights_owner_write on public.nights for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- night_companions
create policy night_companions_read on public.night_companions for select to authenticated
  using (exists (select 1 from public.nights n where n.id = night_id));
create policy night_companions_owner_write on public.night_companions for all to authenticated
  using (exists (select 1 from public.nights n where n.id = night_id and n.user_id = auth.uid()))
  with check (exists (select 1 from public.nights n where n.id = night_id and n.user_id = auth.uid()));

-- checkins: visible when both the night and the venue are visible.
create policy checkins_read on public.checkins for select to authenticated
  using (
    exists (select 1 from public.nights n where n.id = night_id)
    and exists (select 1 from public.venues v where v.id = venue_id)
  );
create policy checkins_insert on public.checkins for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.venues v where v.id = venue_id)
  );
create policy checkins_update on public.checkins for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.venues v where v.id = venue_id));
create policy checkins_delete on public.checkins for delete to authenticated
  using (user_id = auth.uid());

-- ratings: visible with their check-in; written only on your own check-in.
create policy ratings_read on public.ratings for select to authenticated
  using (exists (select 1 from public.checkins c where c.id = checkin_id));
create policy ratings_owner_write on public.ratings for all to authenticated
  using (exists (select 1 from public.checkins c where c.id = checkin_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.checkins c where c.id = checkin_id and c.user_id = auth.uid()));

-- lists
create policy lists_read on public.lists for select to authenticated
  using (public.can_see(user_id, visibility));
create policy lists_owner_write on public.lists for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- list_items: visible when the list and the venue are visible.
create policy list_items_read on public.list_items for select to authenticated
  using (
    exists (select 1 from public.lists l where l.id = list_id)
    and exists (select 1 from public.venues v where v.id = venue_id)
  );
create policy list_items_owner_write on public.list_items for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (
    exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
    and exists (select 1 from public.venues v where v.id = venue_id)
  );

-- route_saves: private to the saver; you can only save a night you can see.
create policy route_saves_read on public.route_saves for select to authenticated
  using (user_id = auth.uid());
create policy route_saves_insert on public.route_saves for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.nights n where n.id = night_id));
create policy route_saves_delete on public.route_saves for delete to authenticated
  using (user_id = auth.uid());

-- presence: yourself, or a mutual follower when you are not in ghost mode.
create policy presence_read on public.presence for select to authenticated
  using (
    user_id = auth.uid()
    or (
      public.are_friends(user_id, auth.uid())
      and not exists (select 1 from public.profiles p where p.id = user_id and p.ghost_mode)
    )
  );
create policy presence_owner_write on public.presence for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- push_tokens
create policy push_tokens_owner on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Storage: check-in photos live at checkin-photos/<user_id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy checkin_photos_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy checkin_photos_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy checkin_photos_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Read: your own folder, or any photo of a check-in you can see.
create policy checkin_photos_read on storage.objects for select to authenticated
  using (
    bucket_id = 'checkin-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.checkins c
        where c.photo_front = objects.name or c.photo_back = objects.name)
    )
  );
