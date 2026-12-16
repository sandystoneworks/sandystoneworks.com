# Sandy Stoneworks website

Built with [Astro](https://astro.build) and Tailwind CSS, hosted on Netlify. Content is edited
through [Sveltia CMS](https://sveltiacms.app).

## Editing the website (no coding needed)

1. Go to **https://sandystoneworks-com.netlify.app/admin/** on a computer or phone.
2. Click **Sign In with GitHub**.
3. Choose what to edit from the menu on the left:
   - **Projects**: the portfolio.
   - **Pages & settings**: contact details, home page text, testimonials and the About page.
4. Click **Save** to create or update a draft. The live website stays as it is.
5. When **Checking for Preview** changes to **View Preview**, open the link.
   For contact details, follow **Contact** from the preview home page.
   Make changes and save again as often as needed. Return to saved work under **Drafts**.
6. Click **Publish Entry** once you're happy. Only that entry goes live after Netlify finishes building.
   Each publication uses a production deploy. If you're preparing several projects for one
   release, leave them in **Drafts** and send the project names to the site maintainer.

### Adding a new project

1. Open **Projects** and click **New Project**.
2. Fill in the title, date, location and a short summary.
3. Tick the **Services** it falls under. These power the filter buttons on the Portfolio page.
4. Under **Photos**, click to upload. You can select many photos at once, and drag them to change the order.
   Big photos straight from a phone or camera are fine: they are shrunk automatically.
5. Optionally choose a **Cover photo**, write about the job in **Write-up**, add **Photo captions**,
   or switch on **Show on home page**.
6. Click **Save**, then **View Preview** and **Publish Entry** as above.

Leave **Hide from portfolio** off while drafting. Turning it on removes the project page
from the preview, so check the preview's Portfolio listing instead. Publish to take the page offline.
Upload photos inside the project form; standalone Asset Library changes can go straight to production.

## For developers

### Running it locally

```sh
npm install      # first time only
npm run dev      # preview at http://localhost:4321
npm run build    # production build into dist/
```

The editor also works locally at http://localhost:4321/admin/index.html. Use **Work with Local
Repository** (Chrome or Edge) to edit files on disk without signing in.

### How projects are stored

Each project is a folder in `src/content/projects/`. The folder name becomes the URL, e.g.
`oak-bay-patio/` → `/portfolio/oak-bay-patio`. Inside each folder:

- **`index.md`**: the project's details at the top (the "front matter") and the write-up below.
- **The photos**, stored next to `index.md`.

The front matter is validated by the schema in `src/content.config.ts`.

```md
---
title: Oak Bay Patio
date: 2025-07-15
location: Oak Bay, Victoria, BC
summary: One or two sentences shown on the project page and in search results.
services: [flagstone-patios, retaining-walls]
photos:              # gallery order; if omitted, every image in the folder is shown by file name
  - 01.webp
  - 02.webp
cover: 02.webp       # optional, defaults to the first photo
featured: true       # optional
draft: false         # optional
captions:            # optional
  - photo: 01.webp
    caption: Before
---

Write-up in Markdown.
```

Edit and reorder services under **Pages & settings → Services**. The project editor uses
this list automatically. Keep the filter ID stable when renaming a service, and remove
it from any projects before deleting it.

### Where things live

| What | File |
| --- | --- |
| Contact details, home page text, testimonials | `src/data/settings.json` (editable in the CMS) |
| About page text | `src/content/pages/about.md` (editable in the CMS) |
| CMS configuration | `public/admin/config.yml` |
| Services list and images | `src/data/service-list.json`, `src/assets/services/` |
| Page layouts | `src/pages/`, `src/components/` |
| Colours and fonts | `src/styles/global.css` |
| Site photos (hero, about) | `src/assets/site/` |
| Old URL redirects | `netlify.toml` |

### Deploying

When the custom domain points to Netlify, update `site_url` and `display_url` in
`public/admin/config.yml` and the editor link above.

Sveltia's [Preview Workflow](https://sveltiacms.app/docs/workflows/preview) saves each entry
to its own GitHub pull request. Keep Netlify Deploy Previews enabled for pull requests
targeting `main`. **Publish Entry** merges the PR into `main` for a production build.
GitHub sign-in needs permission to create and merge pull requests. Local repository mode
writes files directly and doesn't exercise this workflow.

For a one-off batch, pause editing, create a release branch from current `main` and merge
the approved draft branches into it with merge commits. Review the combined Netlify preview
on a release PR, then merge that PR into `main` **without squashing or rebasing** to retain
the draft commit history. Confirm the original PRs are closed and the CMS drafts have cleared.

Contact form submissions appear in the Netlify dashboard under **Forms**.

### CMS sign-in setup (one time)

The CMS signs in with GitHub, using Netlify as the OAuth provider:

1. On GitHub, go to **Settings → Developer settings → OAuth Apps → New OAuth App**.
   (For the `sandystoneworks` organization, use the organization's Settings instead.)
   - Homepage URL: `https://sandystoneworks.com`
   - Authorization callback URL: `https://api.netlify.com/auth/done`
2. Copy the **Client ID**, then generate and copy a **Client Secret**.
3. In Netlify, open the project and go to **Project configuration → Security → OAuth →
   Install provider → GitHub**, and paste both values.
4. Give each editor's GitHub account **Write** access to the repository.

