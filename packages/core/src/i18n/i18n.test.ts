import { describe, expect, it } from 'vitest';
import { en } from './en';
import { es } from './es';
import { locale, pickLocale, setLocale, t } from './index';

function shape(o: object): unknown {
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, typeof v === 'object' && v ? shape(v) : typeof v]),
  );
}

describe('i18n', () => {
  it('picks English only for English phones', () => {
    expect(pickLocale('en-US')).toBe('en');
    expect(pickLocale('EN')).toBe('en');
    expect(pickLocale('es-ES')).toBe('es');
    expect(pickLocale('eu-ES')).toBe('es');
    expect(pickLocale('en_GB')).toBe('en');
    expect(pickLocale('eng')).toBe('es');
    expect(pickLocale(undefined)).toBe('es');
  });

  it('defaults to Spanish outside a phone or browser', () => {
    expect(locale()).toBe('es');
  });

  it('switches the catalog', () => {
    setLocale('en');
    expect(t).toBe(en);
    setLocale('es');
    expect(t).toBe(es);
  });

  it('has the same keys in both catalogs', () => {
    expect(shape(en)).toEqual(shape(es));
  });
});
