import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { serviceSlugs } from './data/services';

// Each project lives in its own folder: src/content/projects/<url-name>/index.md
// Every image in that folder is added to the project's gallery automatically.
const projects = defineCollection({
  loader: glob({
    base: './src/content/projects',
    pattern: '*/index.md',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      location: z.string().optional(),
      summary: z.string(),
      services: z.array(z.enum(serviceSlugs)).default([]),
      // Optional: defaults to the first photo in the folder.
      cover: image().optional(),
      // Optional: show on the home page.
      featured: z.boolean().default(false),
      // Optional: hide from the live site while still visible in `npm run dev`.
      draft: z.boolean().default(false),
      // Optional: captions keyed by file name, e.g. { "03.webp": "Before" }.
      captions: z.record(z.string(), z.string()).default({}),
    }),
});

export const collections = { projects };
