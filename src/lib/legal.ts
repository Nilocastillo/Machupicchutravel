import { getCollection, type CollectionEntry } from 'astro:content';
import { pagePath, type Locale } from './site';

export type LegalEntry = CollectionEntry<'legal'>;

// Entries live at <page>/<locale>.md, so the folder name groups the translations.
const pageKey = (entry: LegalEntry) => entry.id.split('/')[0];

export const legalPath = (entry: LegalEntry) => pagePath(entry.data.locale, entry.data.urlSlug);

export async function legalPaths() {
  const entries = await getCollection('legal');
  return entries.map((entry) => ({
    params: { path: legalPath(entry).slice(1, -1) },
    props: {
      entry,
      alternatives: Object.fromEntries(
        entries.filter((other) => pageKey(other) === pageKey(entry)).map((other) => [other.data.locale, legalPath(other)]),
      ) as Partial<Record<Locale, string>>,
    },
  }));
}

export async function privacyPath(locale: Locale) {
  const entry = (await getCollection('legal')).find((item) => pageKey(item) === 'privacy' && item.data.locale === locale);
  if (!entry) throw new Error(`Missing privacy policy for locale "${locale}"`);
  return legalPath(entry);
}
