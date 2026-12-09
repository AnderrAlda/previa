# Delete account

`borrar cuenta` in `ajustes`: confirm, the app removes the user's photos through the Storage API, calls
`delete_account()` (everything else cascades from `auth.users`) and signs out locally.

- Web flow: `verify.sh flow apps/mobile/e2e/web/delete-account.mjs web`. Signs up a fresh email,
  checks in at La Polilla Insomne (two photos), cancels once, deletes, and checks in Postgres that no
  user, profile, push token or photo is left; then signs the same email and username up from scratch.
- pgTAP: `supabase/tests/delete_account.test.sql` (nobody deletes anyone else; refused while photos remain).
- Trap: SQL cannot delete from `storage.objects` (`storage.protect_delete`) unless
  `storage.allow_delete_query` is `'true'`; the test sets it to stand in for the Storage API.
