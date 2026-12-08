-- Night companions: the owner of a night names who came along, but only a
-- friend (you follow each other), never themselves and never a stranger, so
-- nobody gets tagged into a night by someone they don't know.
drop policy night_companions_owner_write on public.night_companions;

create policy night_companions_insert on public.night_companions for insert to authenticated
  with check (
    user_id <> auth.uid()
    and public.are_friends(user_id, auth.uid())
    and exists (select 1 from public.nights n where n.id = night_id and n.user_id = auth.uid())
  );
create policy night_companions_delete on public.night_companions for delete to authenticated
  using (exists (select 1 from public.nights n where n.id = night_id and n.user_id = auth.uid()));
-- A named friend can always take themselves off someone else's night.
create policy night_companions_delete_self on public.night_companions for delete to authenticated
  using (user_id = auth.uid());
