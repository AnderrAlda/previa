// The string catalog. Spanish is the default; English when the phone is in
// English. Users' own text is never translated.
import { es } from './es';
import { en } from './en';

export type Strings = typeof es;
export type Locale = 'es' | 'en';

const CATALOGS: Record<Locale, Strings> = { es, en };

export function pickLocale(tag: string | undefined): Locale {
  return tag?.toLowerCase().startsWith('en') ? 'en' : 'es';
}

// Web reads the browser language; React Native reads the device locale through
// Intl. Plain Node (tests, scripts) stays in Spanish so results never depend on
// the machine running them.
function deviceTag(): string | undefined {
  const nav = (globalThis as { navigator?: { language?: string; product?: string } }).navigator;
  try {
    if (typeof (globalThis as { document?: unknown }).document !== 'undefined') return nav?.language;
    if (nav?.product === 'ReactNative') return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    // no Intl: default locale
  }
  return undefined;
}

let current: Locale = pickLocale(deviceTag());

/** The catalog for the current locale. Read it at render time. */
export let t: Strings = CATALOGS[current];

export function locale(): Locale {
  return current;
}

export function setLocale(next: Locale): void {
  current = next;
  t = CATALOGS[next];
}
