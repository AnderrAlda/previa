-- Reactions and comments on nights (#77). Both hang off a night and are visible
-- exactly when the night is: the policies below re-check the night through the
-- caller's RLS, so changing a night's audience also changes who sees them.
-- No counts anywhere: the app shows who reacted, not how many.

create type public.reaction as enum ('fuego', 'brindis', 'bailazo', 'envidia');

-- One reaction per person per night; reacting again changes it.
create table public.night_reactions (
  night_id uuid not null references public.nights (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reaction public.reaction not null,
  created_at timestamptz not null default now(),
  primary key (night_id, user_id)
);
create index night_reactions_user_idx on public.night_reactions (user_id);

create table public.night_comments (
  id uuid primary key default gen_random_uuid(),
  night_id uuid not null references public.nights (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default now()
);
create index night_comments_night_idx on public.night_comments (night_id, created_at);
create index night_comments_user_idx on public.night_comments (user_id);

create trigger night_comments_content_filter before insert or update of body on public.night_comments
  for each row execute function public.enforce_content_filter('body');

alter table public.night_reactions enable row level security;
alter table public.night_comments enable row level security;

-- Reactions: seen and given by whoever can see the night; each person owns theirs.
create policy night_reactions_read on public.night_reactions for select to authenticated
  using (exists (select 1 from public.nights n where n.id = night_id));
create policy night_reactions_insert on public.night_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.nights n where n.id = night_id));
create policy night_reactions_update on public.night_reactions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.nights n where n.id = night_id));
create policy night_reactions_delete on public.night_reactions for delete to authenticated
  using (user_id = auth.uid());

-- Comments: written by whoever can see the night; never edited; removed by
-- their writer or by the owner of the night.
create policy night_comments_read on public.night_comments for select to authenticated
  using (exists (select 1 from public.nights n where n.id = night_id));
create policy night_comments_insert on public.night_comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.nights n where n.id = night_id));
create policy night_comments_delete on public.night_comments for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.nights n where n.id = night_id and n.user_id = auth.uid())
  );

