import site from '../data/site.json';
import { blogPath, defaultLocale, localeSegment, localizedLocales, locales, pagePath, tourPath, type Locale, type TourCategory } from './site';

const strapiUrl = import.meta.env.STRAPI_URL || 'http://127.0.0.1:1337';
const token = import.meta.env.STRAPI_READ_TOKEN;
const published = { status: 'published' };
const onWorkersBuild = import.meta.env.WORKERS_CI === '1';
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const strapiBase = URL.canParse(strapiUrl) ? new URL(strapiUrl) : undefined;
const localStrapi = import.meta.env.PROD && strapiBase && loopbackHosts.has(strapiBase.hostname)
  ? strapiBase
  : undefined;

interface Media {
  url: string;
  width?: number;
  height?: number;
  alternativeText?: string | null;
  formats?: Record<string, Pick<Media, 'url' | 'width' | 'height'>> | null;
}

interface Seo {
  metaTitulo?: string | null;
  metaDescripcion?: string | null;
  metaImagen?: Media | null;
}

export interface Block {
  type: string;
  text?: string;
  children?: Block[];
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  url?: string;
  level?: number;
  format?: string;
  image?: Media;
  tableRows?: string[][];
  youtubeId?: string;
  youtubeTitle?: string;
}

interface Section {
  id: number;
  titulo: string;
  contenido: Block[];
}

type Price = number | string | null;

export interface Tour {
  documentId: string;
  locale: Locale;
  titulo: string;
  tituloCorto?: string | null;
  slug: string;
  categoriaTour?: Pick<TourCategory, 'documentId'>[] | null;
  imagen?: Media | null;
  descripcion?: Block[] | null;
  resumen?: Section[];
  itinerario?: Section[];
  informacionAdicional?: Block[] | null;
  incluye?: Block[] | null;
  noIncluye?: Block[] | null;
  seo?: Seo | null;
  precios?: {
    tarifario?: {
      categorias?: { id: number; estrellas?: string | null; hoteles?: Block[] | null; precioSimple?: Price; precioDoble?: Price; precioTriple?: Price }[];
      trenes?: { id: number; tren: Block[]; costo: Price }[];
    } | null;
  } | null;
}

export interface Page {
  documentId: string;
  locale: Locale;
  titulo: string;
  slug: string;
  publishedAt: string;
  imagenDestacada?: Media | null;
  contenido?: Block[] | null;
  seo?: Seo | null;
}

export interface TourInformation {
  datosLlegada?: Block[] | null;
  requisitosReserva?: Block[] | null;
  reservasConsultas?: { email: string; movil: string; enlaceMovil?: string | null }[];
}

async function readStrapi<T>(endpoint: string, locale: Locale, query: Record<string, string>) {
  const url = new URL(`${strapiUrl.replace(/\/$/, '')}/api/${endpoint}`);
  url.search = new URLSearchParams({ ...published, locale, ...query }).toString();
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Strapi /api/${endpoint} (${locale}): HTTP ${response.status}`);
  return response.json() as Promise<{ data: T; meta?: { pagination?: { pageCount: number } } }>;
}

async function readCollection<T>(endpoint: string, locale: Locale, fields: Record<string, string>) {
  const entries: T[] = [];
  let pageCount = 1;
  for (let page = 1; page <= pageCount; page++) {
    const result = await readStrapi<T[]>(endpoint, locale, {
      'pagination[pageSize]': '50',
      'pagination[page]': String(page),
      'sort[0]': 'titulo:asc',
      'sort[1]': 'documentId:asc',
      ...fields,
    });
    entries.push(...result.data);
    pageCount = result.meta?.pagination?.pageCount ?? 1;
  }
  return entries;
}

const tourFields = {
  'populate[categoriaTour][fields][0]': 'documentId',
  'populate[imagen]': 'true',
  'populate[resumen]': 'true',
  'populate[itinerario]': 'true',
  'populate[seo][populate][metaImagen]': 'true',
  'populate[precios][populate][tarifario][populate][categorias]': 'true',
  'populate[precios][populate][tarifario][populate][trenes]': 'true',
};

const catalog = new Map<Locale, ReturnType<typeof fetchTours>>();
const information = new Map<Locale, Promise<TourInformation | null>>();
type PageCollection = 'paginas' | 'blogs';
const pages = new Map<`${PageCollection}:${Locale}`, Promise<Page[]>>();
const tourCategories = new Map<Locale, Promise<TourCategory[]>>();

async function fetchTours(locale: Locale) {
  if (onWorkersBuild && localStrapi) {
    throw new Error('Workers Builds no puede acceder a Strapi en localhost. Ejecuta bun run deploy en tu máquina con Strapi encendido.');
  }
  try {
    const tours = await readCollection<Tour>('tours', locale, tourFields);
    return { tours, unavailable: false };
  } catch (error) {
    if (import.meta.env.STRAPI_REQUIRED === '1' || onWorkersBuild) {
      throw new Error(`No se pudo cargar el catálogo de Strapi (${locale}).`, { cause: error });
    }
    console.warn(`No se pudo cargar el catálogo de Strapi (${locale}).`, error);
    return { tours: [], unavailable: true };
  }
}

export function getTours(locale: Locale) {
  const cached = catalog.get(locale);
  if (cached) return cached;
  const result = fetchTours(locale);
  if (import.meta.env.PROD) catalog.set(locale, result);
  return result;
}

export function getTourCategories(locale: Locale) {
  const cached = tourCategories.get(locale);
  if (cached) return cached;

  const result = readCollection<TourCategory>('categorias-tour', locale, {
    'sort[0]': 'orden:asc',
    'sort[1]': 'nombre:asc',
    'sort[2]': 'documentId:asc',
  }).catch((error) => {
    const message = `No se pudieron cargar las categorías de tours de Strapi (${locale}).`;
    if (import.meta.env.STRAPI_REQUIRED === '1' || onWorkersBuild) {
      throw new Error(message, { cause: error });
    }
    console.warn(message, error);
    return [];
  });
  if (import.meta.env.PROD) tourCategories.set(locale, result);
  return result;
}

export function tourMenuGroups(categories: TourCategory[], tours: Tour[]) {
  const groups = categories.map((category) => ({
    ...category,
    tours: tours.filter((tour) => tour.categoriaTour?.some(({ documentId }) => documentId === category.documentId)),
  })).filter((category) => category.tours.length > 0);

  const promotions = groups.find(({ documentId }) => documentId === site.promotionsCategory);
  const sections = groups.filter(({ documentId }) => documentId !== site.promotionsCategory);
  if (promotions) sections.unshift({ ...promotions, nombre: 'Top Tours' });
  return sections;
}

function getPages(collection: PageCollection, locale: Locale) {
  const key = `${collection}:${locale}` as const;
  const cached = pages.get(key);
  if (cached) return cached;

  const result = readCollection<Page>(collection, locale, {
    'populate[imagenDestacada]': 'true',
    'populate[seo][populate][metaImagen]': 'true',
  }).catch((error) => {
    const message = `No se pudo cargar /api/${collection} de Strapi (${locale}).`;
    if (import.meta.env.STRAPI_REQUIRED === '1' || onWorkersBuild) {
      throw new Error(message, { cause: error });
    }
    console.warn(message, error);
    return [];
  });
  if (import.meta.env.PROD) pages.set(key, result);
  return result;
}

export async function getLandingPages(locale: Locale) {
  const entries = await getPages('paginas', locale);
  // The localized homepages already own /es/ and /pt-br/.
  return entries.filter(({ slug }) => locale !== defaultLocale || !localizedLocales.some((language) => localeSegment(language) === slug));
}

function getTourInformation(locale: Locale) {
  const cached = information.get(locale);
  if (cached) return cached;

  const result = readStrapi<TourInformation | null>('informacion-tour', locale, {
    'populate[reservasConsultas]': 'true',
  }).then(({ data }) => data).catch((error) => {
    console.warn(`No se pudo cargar la información general de tours (${locale}).`, error);
    return null;
  });
  if (import.meta.env.PROD) information.set(locale, result);
  return result;
}

function localUploadFilename(value: string) {
  if (!localStrapi || !URL.canParse(value, localStrapi)) return undefined;
  const url = new URL(value, localStrapi);
  if (!loopbackHosts.has(url.hostname) || url.protocol !== localStrapi.protocol || url.port !== localStrapi.port) {
    return undefined;
  }
  return /^\/uploads\/([\w-][\w.-]*\.[\w-]+)$/.exec(url.pathname)?.[1];
}

export async function localUploadPaths() {
  if (!localStrapi) return [];
  const filenames = new Set<string>();

  function collect(value: unknown) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if ((key === 'url' || key === 'enlaceMovil') && typeof child === 'string') {
        const filename = localUploadFilename(child.trim());
        if (filename) filenames.add(filename);
      } else {
        collect(child);
      }
    }
  }

  const content = await Promise.all(locales.flatMap((locale) =>
    [getTours(locale), getTourInformation(locale), getPages('paginas', locale), getPages('blogs', locale)],
  ));
  collect(content);
  return Array.from(filenames, (filename) => ({
    params: { filename },
    props: { source: new URL(`/uploads/${filename}`, localStrapi).href },
  }));
}

export function safeUrl(value?: string | null, kind: 'link' | 'image' = 'link') {
  const raw = value?.trim();
  if (!raw) return undefined;
  const filename = localUploadFilename(raw);
  if (filename) return `/cms-media/${filename}`;
  try {
    const url = new URL(raw, kind === 'image' ? strapiUrl : 'https://example.invalid/');
    const protocols = kind === 'image' ? ['https:', 'http:'] : ['https:', 'http:', 'mailto:', 'tel:', 'sms:'];
    if (!protocols.includes(url.protocol)) return undefined;
    return kind !== 'image' && url.origin === 'https://example.invalid' ? raw : url.href;
  } catch {
    return undefined;
  }
}

// Strapi generates thumbnail (245w, admin only), small (500w), medium (750w), large (1000w) and keeps the
// original. Serve at most three sizes (phone, tablet, desktop) and never an image wider than this.
const maxImageWidth = 1600;

export function mediaUrls(image?: Media | null) {
  const src = safeUrl(image?.url, 'image');
  if (!src) return undefined;

  const { small, medium, large } = image?.formats ?? {};
  const original = image?.width && image.width <= maxImageWidth ? image : undefined;
  const variants = new Map<number, string>();
  for (const format of [small, medium, original ?? large ?? medium]) {
    const url = safeUrl(format?.url, 'image');
    if (url && format?.width) variants.set(format.width, url);
  }

  return {
    src,
    width: image?.width,
    height: image?.height,
    alt: image?.alternativeText,
    srcset: variants.size
      ? [...variants].sort(([a], [b]) => a - b).map(([width, url]) => `${url} ${width}w`).join(', ')
      : undefined,
  };
}

export function hasContent(blocks?: Block[] | null): boolean {
  return blocks?.some((block) => Boolean(
    block.text?.trim() || youtubeBlock(block) || tableRows(block)?.some(row => row.some(cell => cell.trim())) ||
    (block.type === 'image' && safeUrl(block.image?.url, 'image')) || hasContent(block.children),
  )) ?? false;
}

export function youtubeBlock(block: Block) {
  if (block.type !== 'code' || typeof block.youtubeId !== 'string' || !/^[\w-]{11}$/.test(block.youtubeId)) return;
  return {
    id: block.youtubeId,
    title: typeof block.youtubeTitle === 'string' && block.youtubeTitle.trim() ? block.youtubeTitle : 'YouTube',
  };
}

export function tableRows(block: Block) {
  const rows = block.tableRows;
  if (block.type !== 'code' || !Array.isArray(rows) || !rows.length) return undefined;
  return rows.every(row => Array.isArray(row) && row.length > 0 &&
    row.length === rows[0].length && row.every(cell => typeof cell === 'string')) ? rows : undefined;
}

export function blockText(blocks?: Block[] | null): string {
  return (blocks ?? []).map((block) => block.text ?? tableRows(block)?.flat().join(' ') ?? blockText(block.children))
    .join(' ').replace(/\s+/g, ' ').trim();
}

export function tourTitle(tour: Tour) {
  return tour.tituloCorto?.trim() || tour.titulo;
}

async function detailRoutes(targets: Locale[]) {
  const catalogs = new Map(await Promise.all(locales.map(async (locale) =>
    [locale, (await getTours(locale)).tours] as const,
  )));
  const all = [...catalogs.values()].flat();
  const translations = new Map<string, Partial<Record<Locale, string>>>();

  for (const tour of all) {
    const paths = translations.get(tour.documentId) ?? {};
    paths[tour.locale] = tourPath(tour.locale, tour.slug);
    translations.set(tour.documentId, paths);
  }

  const general = new Map(await Promise.all(targets.map(async (locale) =>
    [locale, await getTourInformation(locale)] as const,
  )));

  return all.filter(({ locale }) => targets.includes(locale)).map((tour) => ({
    tour,
    catalog: catalogs.get(tour.locale) ?? [],
    alternatives: translations.get(tour.documentId) ?? {},
    information: general.get(tour.locale) ?? null,
  }));
}

export async function defaultTourPaths() {
  return (await detailRoutes([defaultLocale])).map((props) => ({
    params: { slug: props.tour.slug },
    props,
  }));
}

export async function localizedTourPaths() {
  return (await detailRoutes(localizedLocales)).map((props) => ({
    params: { locale: localeSegment(props.tour.locale), slug: props.tour.slug },
    props,
  }));
}

export async function contentPaths(collection: PageCollection, localized = false) {
  const targets = localized ? localizedLocales : [defaultLocale];
  const pathFor = collection === 'blogs' ? blogPath : pagePath;
  const all = (await Promise.all(locales.map((locale) =>
    collection === 'blogs' ? getPages(collection, locale) : getLandingPages(locale),
  ))).flat();
  const translations = new Map<string, Partial<Record<Locale, string>>>();

  for (const page of all) {
    const paths = translations.get(page.documentId) ?? {};
    paths[page.locale] = pathFor(page.locale, page.slug);
    translations.set(page.documentId, paths);
  }

  return all.filter(({ locale }) => targets.includes(locale)).map((page) => ({
    params: localized ? { locale: localeSegment(page.locale), slug: page.slug } : { slug: page.slug },
    props: {
      page,
      alternatives: translations.get(page.documentId) ?? {},
    },
  }));
}

// Pages and tours share the /[locale]/[slug]/ namespace, so a slug may belong to only one of them.
export async function slugPaths(localized = false) {
  const [pages, tours] = await Promise.all([
    contentPaths('paginas', localized),
    localized ? localizedTourPaths() : defaultTourPaths(),
  ]);
  const routes = [
    ...pages.map(({ params, props }) => ({ params, props: { kind: 'page' as const, ...props } })),
    ...tours.map(({ params, props }) => ({ params, props: { kind: 'tour' as const, ...props } })),
  ];
  const seen = new Set<string>();

  for (const { params } of routes) {
    const path = `${'locale' in params ? `/${params.locale}` : ''}/${params.slug}/`;
    if (seen.has(path)) throw new Error(`El slug ${path} está repetido entre una página y un tour de Strapi.`);
    seen.add(path);
  }

  return routes;
}
