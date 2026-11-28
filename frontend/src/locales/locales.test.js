import { describe, expect, it } from 'vitest';
import en from './en.json';
import hi from './hi.json';

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]));
const vars = (s) => [...s.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const english = Object.fromEntries(flatten(en));
  const hindi = Object.fromEntries(flatten(hi));

  it('has every English key in Hindi and nothing extra', () => {
    expect(Object.keys(hindi).sort()).toEqual(Object.keys(english).sort());
  });

  it('uses the same {{placeholders}} in both languages', () => {
    for (const [key, text] of Object.entries(english)) expect([key, vars(hindi[key])]).toEqual([key, vars(text)]);
  });

  it('has no empty strings, and Hindi copy is actually in Devanagari', () => {
    expect(Object.entries(hindi).filter(([, v]) => !String(v).trim())).toEqual([]);
    const devanagari = Object.values(hindi).filter((v) => /[ऀ-ॿ]/.test(v)).length;
    expect(devanagari / Object.keys(hindi).length).toBeGreaterThan(0.85);
  });
});
