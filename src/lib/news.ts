import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { getCollection, type CollectionEntry } from "astro:content";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";

export type NewsPost = CollectionEntry<"news">;
export type NewsImageRef = ImageMetadata | string;

export interface NewsPhoto {
  image: NewsImageRef;
  caption?: string;
}

const photoKey = (ref: NewsImageRef) =>
  typeof ref === "string" ? ref : ref.src;

const newsPhotoModules = import.meta.glob<ImageMetadata>(
  "/src/content/news/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}",
  { eager: true, import: "default" },
);

const assetPhotoModules = import.meta.glob<ImageMetadata>(
  "/src/assets/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}",
  { eager: true, import: "default" },
);

let markdownProcessorPromise:
  ReturnType<typeof createSatteriMarkdownProcessor> | undefined;

export function getMarkdownProcessor() {
  markdownProcessorPromise ??= createSatteriMarkdownProcessor();
  return markdownProcessorPromise;
}

/** All published news posts, newest first. */
export async function getNews(): Promise<NewsPost[]> {
  const posts = await getCollection("news", ({ data }) =>
    import.meta.env.PROD ? !data.draft : true,
  );
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Bottom gallery photos in the order listed in front matter. */
export function getNewsPhotos(post: NewsPost): NewsPhoto[] {
  const { photos, captions } = post.data;
  return photos.map((image) => ({
    image,
    caption: captions.find((c) => photoKey(c.photo) === photoKey(image))
      ?.caption,
  }));
}

/** Optional cover photo: explicit `cover` field, or the first gallery photo. */
export function getNewsCover(post: NewsPost): NewsImageRef | undefined {
  return post.data.cover ?? getNewsPhotos(post)[0]?.image;
}

/** Resolve an image path written inside a news post's Markdown body. */
export function resolveNewsImage(
  postId: string,
  rawSrc: string,
): ImageMetadata | undefined {
  if (!rawSrc || /^(?:https?:|data:|\/\/)/i.test(rawSrc)) return undefined;

  let cleaned = rawSrc.trim();
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // Keep original string if malformed percent-encoding.
  }

  if (cleaned.startsWith("/src/assets/")) return assetPhotoModules[cleaned];
  if (cleaned.startsWith("src/assets/"))
    return assetPhotoModules[`/${cleaned}`];
  if (cleaned.startsWith("/src/content/news/"))
    return newsPhotoModules[cleaned];

  const relative = cleaned.replace(/^\.\//, "");
  return newsPhotoModules[`/src/content/news/${postId}/${relative}`];
}

export const formatNewsDate = (date: Date) =>
  date.toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function decodeHtmlEntities(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

export function parseHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z0-9:_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  // Skip the tag name itself
  const body = tag.replace(/^<[a-zA-Z0-9:-]+\s*/, "").replace(/\/?>$/, "");
  for (const match of body.matchAll(attrRegex)) {
    const key = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(rawVal);
  }
  // @astrojs/markdown-satteri encodes local Markdown image props as JSON inside `__ASTRO_IMAGE_`.
  if (attrs.__astro_image_) {
    try {
      const parsed = JSON.parse(attrs.__astro_image_) as Record<
        string,
        unknown
      >;
      for (const field of ["src", "alt", "title"] as const) {
        if (typeof parsed[field] === "string" && !attrs[field]) {
          attrs[field] = parsed[field];
        }
      }
    } catch {
      // Ignore malformed JSON.
    }
  }
  return attrs;
}

async function replaceAsync(
  input: string,
  regex: RegExp,
  replacer: (match: RegExpExecArray) => Promise<string>,
): Promise<string> {
  const matches: RegExpExecArray[] = [];
  const globalRegex = new RegExp(
    regex.source,
    regex.flags.includes("g") ? regex.flags : `${regex.flags}g`,
  );
  let m: RegExpExecArray | null;
  while ((m = globalRegex.exec(input)) !== null) {
    matches.push(m);
  }
  if (matches.length === 0) return input;

  const replacements = await Promise.all(
    matches.map((match) => replacer(match)),
  );
  let out = "";
  let lastIndex = 0;
  matches.forEach((match, i) => {
    out += input.slice(lastIndex, match.index) + replacements[i];
    lastIndex = match.index + match[0].length;
  });
  out += input.slice(lastIndex);
  return out;
}

/**
 * Render the Markdown body for `/news/<slug>/`:
 * - Resolves and optimizes local images via Astro's `getImage()`
 * - Turns standalone images (with optional Markdown title) into styled `<figure>` + `<figcaption>`
 */
export async function renderNewsBodyHtml(post: NewsPost): Promise<string> {
  const body = post.body?.trim() ?? "";
  if (!body) return "";

  const processor = await getMarkdownProcessor();
  let html = (await processor.render(body)).code;

  // Replace standalone image paragraphs (`<p><img ...></p>` or `<p><a ...><img ...></a></p>`)
  html = await replaceAsync(
    html,
    /<p>\s*(?:(<a\b[^>]*>)\s*)?(<img\b[^>]*>)\s*(?:(<\/a>)\s*)?<\/p>/gi,
    async (match) => {
      const openLink = match[1] ?? "";
      const imgTag = match[2];
      const closeLink = match[3] ?? "";
      const attrs = parseHtmlAttributes(imgTag);
      const caption = attrs.title?.trim() ?? "";
      const renderedImg = await buildWebImgTag(post.id, attrs);

      const inner = openLink
        ? `${openLink}${renderedImg}${closeLink}`
        : renderedImg;
      const figcaption = caption
        ? `<figcaption class="mt-2.5 text-center text-sm text-stone-600">${escapeHtml(caption)}</figcaption>`
        : "";

      return `<figure class="not-prose my-8">${inner}${figcaption}</figure>`;
    },
  );

  // Style native `<figure>` / `<figcaption>` blocks emitted by Sveltia CMS's rich text editor
  html = html
    .replace(/<figure\b[^>]*>/gi, '<figure class="not-prose my-8">')
    .replace(
      /<figcaption\b[^>]*>/gi,
      '<figcaption class="mt-2.5 text-center text-sm text-stone-600">',
    );

  // Also optimize any remaining inline <img> tags that weren't standalone paragraphs
  html = await replaceAsync(html, /<img\b[^>]*>/gi, async (match) => {
    if (match[0].includes('data-news-img="1"')) return match[0];
    const attrs = parseHtmlAttributes(match[0]);
    return buildWebImgTag(post.id, attrs);
  });

  return html;
}

async function buildWebImgTag(
  postId: string,
  attrs: Record<string, string>,
): Promise<string> {
  const rawSrc = attrs.src ?? "";
  const alt = attrs.alt ?? "";
  const metadata = resolveNewsImage(postId, rawSrc);

  if (metadata) {
    const optimized = await getImage({
      src: metadata,
      width: Math.min(metadata.width, 1200),
      quality: 80,
    });
    const width = optimized.attributes.width ?? metadata.width;
    const height = optimized.attributes.height ?? metadata.height;
    return `<img data-news-img="1" src="${escapeHtml(optimized.src)}" alt="${escapeHtml(alt)}" width="${width}" height="${height}" loading="lazy" class="w-full rounded-xl bg-stone-200 shadow-sm" />`;
  }

  return `<img data-news-img="1" src="${escapeHtml(rawSrc)}" alt="${escapeHtml(alt)}" loading="lazy" class="w-full rounded-xl bg-stone-200 shadow-sm" />`;
}
