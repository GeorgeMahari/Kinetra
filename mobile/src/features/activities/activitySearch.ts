import type { SportCategory } from '@/api/onboarding';

export interface CatalogueItem {
  code: string;
  category: SportCategory;
}

/**
 * Lower case without diacritics, so "inot" finds "Înot" and "sah" finds "Șah". Romanian ă/â/î/ș/ț
 * and Russian ё decompose into a letter and a combining mark under NFD; the marks are dropped, so
 * "ежик" also finds "ёжик". Russian й stays й.
 */
export function normalise(s: string): string {
  return s
    .normalize('NFD')
    // The breve makes Romanian ă (dropped) and Russian й, a letter of its own (kept).
    .replace(/[\u0418\u0438]\u0306/g, '\u0439')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[_-]+/g, ' ')
    .trim();
}

/**
 * The catalogue items whose name (in the app's language or in English) or code contains every word
 * of the query, in catalogue order. An empty query returns everything.
 */
export function searchCatalogue<T extends CatalogueItem>(
  items: readonly T[],
  query: string,
  names: (code: string) => readonly string[],
): T[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...items];
  return items.filter((it) => {
    const hay = [it.code, ...names(it.code)].map(normalise).join(' ');
    return words.every((w) => hay.includes(w));
  });
}

/**
 * Items in alphabetical order of their name in the app's language, grouped under each name's first
 * letter (A, B, C…; Romanian Î and Ș and Russian letters keep their own place in that alphabet).
 * "Other" is not a sport name, so it always comes last, on its own, with no letter.
 */
export function groupByLetter<T extends CatalogueItem>(
  items: readonly T[],
  name: (code: string) => string,
  locale: string,
): { letter: string | null; items: T[] }[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const sorted = items.filter((it) => it.code !== 'other').sort((a, b) => collator.compare(name(a.code), name(b.code)));
  // A Map, not "same as the previous letter": a collator that sorts Î with I must not split I in two.
  const byLetter = new Map<string, T[]>();
  for (const it of sorted) {
    const letter = name(it.code).charAt(0).toLocaleUpperCase(locale);
    if (!byLetter.has(letter)) byLetter.set(letter, []);
    byLetter.get(letter)!.push(it);
  }
  const groups: { letter: string | null; items: T[] }[] = [...byLetter].map(([letter, list]) => ({ letter, items: list }));
  const other = items.filter((it) => it.code === 'other');
  if (other.length) groups.push({ letter: null, items: other });
  return groups;
}
