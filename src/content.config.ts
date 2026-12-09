import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Static legal pages, one Markdown file per language: src/content/legal/<page>/<locale>.md
const legal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/legal' }),
  schema: z.object({
    locale: z.enum(['en', 'es', 'pt']),
    urlSlug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string(),
    metaTitle: z.string(),
    description: z.string(),
  }),
});

export const collections = { legal };
