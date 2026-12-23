import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { serviceSlugs } from "./data/services";

// Each project lives in its own folder: src/content/projects/<url-name>/index.md
// Projects are usually edited through the CMS at /admin (see public/admin/config.yml).
const projects = defineCollection({
  loader: glob({
    base: "./src/content/projects",
    pattern: "*/index.md",
    generateId: ({ entry }) => entry.split("/")[0],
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
      // Which part of the cover photo the project page banner keeps in view.
      bannerCrop: z
        .enum(["top", "upper", "center", "lower", "bottom"])
        .default("center"),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
      captions: z
        .array(z.object({ photo: image(), caption: z.string() }))
        .default([]),
    }),
});

const news = defineCollection({
  loader: glob({
    base: "./src/content/news",
    pattern: "*/index.md",
    generateId: ({ entry }) => entry.split("/")[0],
  }),
  schema: ({ image }) => {
    const photoRef = z.union([image(), z.url()]);
    return z.object({
      title: z.string(),
      // Drafts saved before picking a date can have an empty string; fall back to today.
      date: z.preprocess(
        (v) => (v === "" || v == null ? new Date() : v),
        z.coerce.date(),
      ),
      summary: z.string().default(""),
      cover: photoRef.optional(),
      bannerCrop: z
        .enum(["top", "upper", "center", "lower", "bottom"])
        .default("center"),
      featuredProjects: z.array(z.string()).default([]),
      // Bottom gallery photos in display order (distinct from inline rich-text photos).
      photos: z.array(photoRef).default([]),
      captions: z
        .array(z.object({ photo: photoRef, caption: z.string() }))
        .default([]),
      draft: z.boolean().default(false),
    });
  },
});

const pages = defineCollection({
  loader: glob({ base: "./src/content/pages", pattern: "*.md" }),
  schema: z.object({
    servicesHeading: z.string(),
    servicesIntro: z.string().optional(),
    introHeading: z.string(),
    bioHeading: z.string(),
    bio: z.string(),
  }),
});

export const collections = { projects, news, pages };
