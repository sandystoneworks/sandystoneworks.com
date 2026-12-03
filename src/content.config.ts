import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { serviceSlugs } from './data/services';

// Each project lives in its own folder: src/content/projects/<url-name>/index.md
// Projects are usually edited through the CMS at /admin (see public/admin/config.yml).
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
      // Gallery photos in display order. If empty, every image in the folder is shown.
      photos: z.array(image()).default([]),
      // Optional: defaults to the first photo.
      cover: image().optional(),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
      captions: z.array(z.object({ photo: image(), caption: z.string() })).default([]),
    }),
});

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '*.md' }),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    heading: z.string(),
    experience: z.array(z.object({ year: z.coerce.string(), text: z.string() })).default([]),
  }),
});

export const collections = { projects, pages };
