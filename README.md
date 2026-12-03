# Sandy Stoneworks website

Built with [Astro](https://astro.build) and Tailwind CSS, hosted on Netlify.

## Running it locally

```sh
npm install      # first time only
npm run dev      # preview at http://localhost:4321
npm run build    # production build into dist/
```

## Adding a portfolio project

1. Create a new folder in `src/content/projects/`. The folder name becomes the URL,
   e.g. `src/content/projects/oak-bay-patio/` → `sandystoneworks.com/portfolio/oak-bay-patio`.
2. Copy the photos into that folder (JPG, PNG, WebP or AVIF). Every photo is added to the
   gallery automatically, sorted by file name, so name them `01.jpg`, `02.jpg`… to control order.
   Full-size originals are fine: they are resized and compressed during the build.
3. Add an `index.md` file in the folder:

```md
---
title: Oak Bay Patio
date: 2025-07-15
location: Oak Bay, Victoria, BC
summary: One or two sentences shown on the project page and in search results.
services: [flagstone-patios, retaining-walls]
cover: ./05.jpg        # optional, defaults to the first photo
featured: true         # optional, show on the home page
draft: true            # optional, hide from the live site
captions:              # optional
  01.jpg: Before
  05.jpg: Finished patio at sunset
---

Write about the project here. Normal paragraphs, **bold**, lists and
## headings all work.
```

Allowed `services` values (from `src/data/services.ts`): `flagstone-pathways`,
`flagstone-patios`, `drystack-walls`, `retaining-walls`, `stone-stairs`, `stone-pillars`,
`exterior-stone`, `chimneys`, `masonry-repairs`.

Projects are listed newest first by `date`.

## Where things live

| What | File |
| --- | --- |
| Phone, email, testimonials | `src/data/site.ts` |
| Services list and images | `src/data/services.ts`, `src/assets/services/` |
| Home / About / Contact pages | `src/pages/` |
| Colours and fonts | `src/styles/global.css` |
| Site photos (hero, about) | `src/assets/site/` |
| Old URL redirects | `netlify.toml` |

## Deploying

Pushing to the connected Git repository triggers a Netlify build automatically.
Contact form submissions appear in the Netlify dashboard under **Forms**; set up email
notifications there (Forms → Form notifications).
