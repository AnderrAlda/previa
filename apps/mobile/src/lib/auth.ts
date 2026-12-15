import { AVATARS_BUCKET, CHECKIN_PHOTOS_BUCKET, DataFailure, removeAllPhotos, toDataError, UserId } from '@previa/core';
import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { forgetPushToken } from '../push';
import { supabase } from './supabase';

// signedOut -> (code verified) -> needsProfile -> (onboarding) -> ready.
// A returning user goes straight from signedOut to ready.
export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'needsProfile'; session: Session }
  | { status: 'ready'; session: Session }
  // Signed in, but the profile lookup failed, so we cannot tell which of the two.
  | { status: 'unreachable'; session: Session };

let state: AuthState = { status: 'loading' };
const listeners = new Set<() => void>();

function set(next: AuthState) {
  state = next;
  for (const listener of listeners) listener();
}

// Only the newest lookup may write: a sign-out or another sign-in can land
// while an older one is still in flight.
let lookup = 0;

async function resolve(session: Session) {
  const mine = ++lookup;
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', session.user.id)
    .maybeSingle();
  if (mine !== lookup) return;
  if (error) set({ status: 'unreachable', session });
  else set({ status: data ? 'ready' : 'needsProfile', session });
}

// Emits INITIAL_SESSION on subscribe, so the persisted session resolves 'loading'.
supabase.auth.onAuthStateChange((_event, session) => {
  if (!session) {
    lookup++;
    set({ status: 'signedOut' });
    return;
  }
  // A token refresh for the same user changes nothing the gate decides on.
  if (
    (state.status === 'needsProfile' || state.status === 'ready') &&
    state.session.user.id === session.user.id
  ) {
    set({ ...state, session });
    return;
  }
  // supabase-js holds its auth lock during this callback; querying inside it deadlocks.
  setTimeout(() => void resolve(session), 0);
});

// After onboarding writes the profile, and to retry an unreachable lookup.
export function recheckProfile() {
  if ('session' in state) void resolve(state.session);
}

export async function signOut() {
  await forgetPushToken();
  await supabase.auth.signOut();
}

// Photos first: delete_account refuses while any remain. A failure after they are
// gone leaves the account with its rows but without photos; trying again finishes it.
export async function deleteAccount(me: UserId) {
  await removeAllPhotos(supabase.storage.from(CHECKIN_PHOTOS_BUCKET), me);
  await removeAllPhotos(supabase.storage.from(AVATARS_BUCKET), me);
  const { error } = await supabase.rpc('delete_account');
  if (error) throw new DataFailure(toDataError(error));
  // The token row went with the account; this only forgets it locally.
  await forgetPushToken();
  // The user no longer exists, so there is no server session left to revoke.
  await supabase.auth.signOut({ scope: 'local' });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state);
}

export function useMyId(): UserId | null {
  const auth = useAuth();
  return 'session' in auth ? UserId.parse(auth.session.user.id) : null;
}
