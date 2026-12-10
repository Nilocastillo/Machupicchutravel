import type { ImageMetadata } from 'astro';
import site from '@/data/site.json';

export type Locale = keyof typeof site.copy;
export const defaultLocale = 'en';
export const locales = Object.keys(site.copy) as Locale[];
export const localizedLocales = locales.filter((locale) => locale !== defaultLocale);

// URL segment per locale; the default locale has no prefix.
const localeSegments: Record<Locale, string> = { en: '', es: 'es', pt: 'pt-br' };
export const localeSegment = (locale: Locale) => localeSegments[locale];

// BCP 47 tags for <html lang>, hreflang and the sitemap.
export const languageTags: Record<Locale, string> = { en: 'en', es: 'es', pt: 'pt-BR' };

export function homePath(locale: Locale) {
  return locale === defaultLocale ? '/' : `/${localeSegment(locale)}/`;
}

export function tourPath(locale: Locale, slug: string) {
  return `${homePath(locale)}${encodeURIComponent(slug)}/`;
}

export interface TourCategory {
  documentId: string;
  nombre: string;
}

export function pagePath(locale: Locale, slug: string) {
  return `${homePath(locale)}${encodeURIComponent(slug)}/`;
}

export function blogPath(locale: Locale, slug: string) {
  return `${homePath(locale)}blog/${encodeURIComponent(slug)}/`;
}

/** Re-keys an import.meta.glob result by file name, so lookups do not depend on how the glob path is written. */
export const byFileName = <T>(files: Record<string, T>) =>
  Object.fromEntries(Object.entries(files).map(([path, file]) => [path.slice(path.lastIndexOf('/') + 1), file])) as Record<string, T>;

const photos = byFileName(import.meta.glob<ImageMetadata>('@/assets/travel/*.webp', {
  eager: true,
  import: 'default',
}));

export function travelImage(name: string) {
  return photos[`${name}.webp`];
}

export const featured = new Map(site.featuredTours.map((tour) => [tour.documentId, tour]));
export const youtubeVideo = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const youtubeChannel = site.socials.find(({ label }) => label === 'YouTube')!.url;

export const externalLink = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function externalLinkAttributes(href: string) {
  return /^(?:https?:)?\/\//i.test(href) ? externalLink : {};
}
