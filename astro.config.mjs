// @ts-check
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

const { SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'SITE_URL');

export default defineConfig({
  site: SITE_URL || 'https://machupicchu.com.pe',
  output: 'static',
  devToolbar: { enabled: false },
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
