// @ts-check
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import { loadEnv } from 'vite';

const { SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'SITE_URL');

export default defineConfig({
  site: SITE_URL || 'https://machupicchu.com.pe',
  output: 'static',
  devToolbar: { enabled: false },
  // Self-hosted DM Sans (downloaded from Fontsource at build time). The variable range covers every
  // weight the site uses (font-normal 400 … font-extrabold 800). The sans-serif fallback gets
  // metric overrides so text does not shift when the web font arrives.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'DM Sans',
      cssVariable: '--font-dm-sans',
      weights: ['400 800'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['sans-serif'],
    },
  ],
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es', { path: 'pt-br', codes: ['pt-BR', 'pt'] }],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/cms-media/'),
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', es: 'es', 'pt-br': 'pt-BR' },
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
