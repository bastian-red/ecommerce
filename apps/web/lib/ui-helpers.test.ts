import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryName } from './countries';
import { safeNext } from './safe-next';
import { slugify } from './slug';

describe('safeNext', () => {
  it('keeps a path on this site', () => {
    expect(safeNext('/orders?x=1')).toBe('/orders?x=1');
  });

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', '', undefined])(
    'refuses %s',
    (next) => expect(safeNext(next)).toBeNull(),
  );
});

describe('countries', () => {
  it('lists each country once, under a name and not a code', () => {
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(249);
    for (const { code, name } of COUNTRIES) expect(name).not.toBe(code);
    expect(countryName('CL')).toBe('Chile');
  });
});

describe('slugify', () => {
  it('writes the slug a product title would get', () => {
    expect(slugify('  Café Cup, Large ')).toBe('cafe-cup-large');
  });
});
