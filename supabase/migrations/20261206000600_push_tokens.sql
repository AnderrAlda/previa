-- Push tokens: guard the format at the database and let a device move between accounts.
alter table public.push_tokens
  add constraint push_tokens_token_format check (token ~ '^Expo(nent)?PushToken\[[^\]]+\]$');

-- A device token belongs to whoever is signed in on it now. A plain upsert would
-- fail RLS when the row still belongs to the previous user, hence security definer.
create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = auth.uid(), platform = excluded.platform;
end;
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
