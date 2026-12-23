import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import wordmarkWhite from "../assets/site/wordmark-white.webp";
import { newsletter, site } from "../data/site";
import siteConfig from "../data/site-config.json";
import {
  EMAIL_COLORS,
  EMAIL_INNER_WIDTH,
  EMAIL_PROJECT_IMAGE_WIDTH,
  EMAIL_WIDTH,
  WORDMARK_IMAGE_WIDTH,
  WORDMARK_WIDTH,
  inline,
} from "./email-styles";
import { html } from "./html";
import { getCover, getProjects, type Project } from "./projects";
import {
  decodeHtmlEntities,
  escapeHtml,
  formatNewsDate,
  getMarkdownProcessor,
  getNewsPhotos,
  parseHtmlAttributes,
  resolveNewsImage,
  type NewsPost,
} from "./news";

export interface NewsletterEmailPayload {
  slug: string;
  title: string;
  subject: string;
  previewText: string;
  date: string;
  formattedDate: string;
  from: string;
  replyTo: string;
  defaultTestEmail: string;
  webUrl: string;
  previewWebUrl: string;
  emailPreviewUrl: string;
  resendBroadcastsUrl: string;
  broadcastHtml: string;
  previewHtml: string;
  text: string;
  previewTextBody: string;
}

const RESEND_BROADCASTS_URL = siteConfig.resendBroadcastsUrl;
const CANONICAL_SITE = siteConfig.siteUrl;

const EMAIL_PHOTO_WIDTH = 1080;
const EMAIL_COVER_WIDTH = 1120;
const EMAIL_PHOTO_QUALITY = 82;
const EMAIL_PROJECT_QUALITY = 80;

/**
 * Determine where generated email assets (JPEG/PNG) will be served from.
 * - Production builds use the canonical site URL (https://sandystoneworks.com).
 * - Netlify Deploy Previews use DEPLOY_PRIME_URL so draft test emails load newly uploaded images.
 */
function getAssetOrigin(astroSite?: URL): string {
  const canonical = (astroSite?.toString() || CANONICAL_SITE).replace(
    /\/$/,
    "",
  );
  const context = process.env.CONTEXT;
  const deployPrime = process.env.DEPLOY_PRIME_URL?.replace(/\/$/, "");

  if (context && context !== "production" && deployPrime) {
    return deployPrime;
  }
  return canonical;
}

function getLinkOrigin(astroSite?: URL): string {
  return (astroSite?.toString() || CANONICAL_SITE).replace(/\/$/, "");
}

function absolutizeUrl(href: string, origin: string): string {
  const trimmed = href.trim();
  if (!trimmed || /^(?:https?:|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("/")) return `${origin}${trimmed}`;
  return `${origin}/${trimmed}`;
}

async function toEmailJpeg(
  image: ImageMetadata,
  assetOrigin: string,
  maxWidth = EMAIL_PHOTO_WIDTH,
  quality = EMAIL_PHOTO_QUALITY,
): Promise<{ url: string; width: number; height: number }> {
  const targetWidth = Math.min(image.width, maxWidth);
  const out = await getImage({
    src: image,
    width: targetWidth,
    format: "jpg",
    quality,
  });
  const width = Number(out.attributes.width ?? targetWidth);
  const height = Number(
    out.attributes.height ?? Math.round((width / image.width) * image.height),
  );
  return {
    url: new URL(out.src, `${assetOrigin}/`).toString(),
    width,
    height,
  };
}

async function toEmailImage(
  image: ImageMetadata | string,
  assetOrigin: string,
  maxWidth = EMAIL_PHOTO_WIDTH,
  quality = EMAIL_PHOTO_QUALITY,
): Promise<{ url: string; width: number }> {
  if (typeof image === "string") {
    return { url: absolutizeUrl(image, assetOrigin), width: EMAIL_INNER_WIDTH };
  }
  const jpeg = await toEmailJpeg(image, assetOrigin, maxWidth, quality);
  return { url: jpeg.url, width: Math.min(jpeg.width, EMAIL_INNER_WIDTH) };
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

async function renderEmailBodyHtml(
  post: NewsPost,
  assetOrigin: string,
  linkOrigin: string,
): Promise<string> {
  const body = post.body?.trim() ?? "";
  if (!body) return "";

  const processor = await getMarkdownProcessor();
  let markup = (await processor.render(body)).code;

  // Rewrite relative links to absolute URLs and add inline link styles.
  markup = markup.replace(/<a\b([^>]*)>/gi, (full) => {
    const attrs = parseHtmlAttributes(full);
    const href = absolutizeUrl(attrs.href ?? "#", linkOrigin);
    return html`<a href="${escapeHtml(href)}" style="${inline("link")}"></a>`;
  });

  // Render standalone image paragraphs (with optional link + optional caption from title).
  markup = await replaceAsync(
    markup,
    /<p>\s*(?:(<a\b[^>]*>)\s*)?(<img\b[^>]*>)\s*(?:(<\/a>)\s*)?<\/p>/gi,
    async (match) => {
      const openLink = match[1] ?? "";
      const imgTag = match[2];
      const closeLink = match[3] ?? "";
      const attrs = parseHtmlAttributes(imgTag);
      const caption = attrs.title?.trim() ?? "";
      const imgHtml = await renderEmailImage(post.id, attrs, assetOrigin);
      const linkedImg = openLink
        ? `${openLink}${imgHtml}${closeLink}`
        : imgHtml;

      const captionHtml = caption
        ? html`<p style="${inline("caption")}">${escapeHtml(caption)}</p>`
        : "";

      return html`<table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="${inline("figure")}"
      >
        <tr>
          <td style="padding:0;">${linkedImg}${captionHtml}</td>
        </tr>
      </table>`;
    },
  );

  // Convert `<figure>` blocks emitted by Sveltia CMS's rich text editor into email-safe tables.
  markup = await replaceAsync(
    markup,
    /<figure\b[^>]*>([\s\S]*?)<\/figure>/gi,
    async (match) => {
      const inner = match[1];
      const imgMatch = inner.match(/<img\b[^>]*>/i);
      const captionMatch = inner.match(
        /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i,
      );
      const linkMatch = inner.match(/<a\b[^>]*>/i);

      if (!imgMatch) return inner;
      const attrs = parseHtmlAttributes(imgMatch[0]);
      const imgHtml = await renderEmailImage(post.id, attrs, assetOrigin);
      const linkedImg = linkMatch ? `${linkMatch[0]}${imgHtml}</a>` : imgHtml;
      const caption = (captionMatch?.[1] ?? attrs.title ?? "")
        .replace(/<[^>]+>/g, "")
        .trim();
      const captionHtml = caption
        ? html`<p style="${inline("caption")}">${caption}</p>`
        : "";

      return html`<table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="${inline("figure")}"
      >
        <tr>
          <td style="padding:0;">${linkedImg}${captionHtml}</td>
        </tr>
      </table>`;
    },
  );

  // Convert any remaining inline images.
  markup = await replaceAsync(markup, /<img\b[^>]*>/gi, async (match) => {
    if (match[0].includes('data-email-img="1"')) return match[0];
    const attrs = parseHtmlAttributes(match[0]);
    return renderEmailImage(post.id, attrs, assetOrigin);
  });

  // Inline-style standard Markdown elements for email clients.
  markup = markup
    .replace(/<h1\b[^>]*>/gi, html`<h1 style="${inline("h1")}"></h1>`)
    .replace(/<h2\b[^>]*>/gi, html`<h2 style="${inline("h2")}"></h2>`)
    .replace(/<h3\b[^>]*>/gi, html`<h3 style="${inline("h3")}"></h3>`)
    .replace(/<h4\b[^>]*>/gi, html`<h4 style="${inline("h4")}"></h4>`)
    .replace(/<p>/gi, html`<p style="${inline("p")}"></p>`)
    .replace(/<ul\b[^>]*>/gi, html`<ul style="${inline("ul")}"></ul>`)
    .replace(/<ol\b[^>]*>/gi, html`<ol style="${inline("ol")}"></ol>`)
    .replace(/<li\b[^>]*>/gi, html`<li style="${inline("li")}"></li>`)
    .replace(
      /<blockquote\b[^>]*>/gi,
      html`<blockquote style="${inline("blockquote")}"></blockquote>`,
    )
    .replace(/<hr\s*\/?>/gi, html`<hr style="${inline("hr")}" />`);

  return markup;
}

async function renderEmailImage(
  postId: string,
  attrs: Record<string, string>,
  assetOrigin: string,
): Promise<string> {
  const rawSrc = attrs.src ?? "";
  const alt = attrs.alt ?? "";
  const metadata = resolveNewsImage(postId, rawSrc);

  if (metadata) {
    const jpeg = await toEmailJpeg(metadata, assetOrigin);
    const displayWidth = Math.min(jpeg.width, EMAIL_INNER_WIDTH);
    return html`<img
      data-email-img="1"
      src="${escapeHtml(jpeg.url)}"
      alt="${escapeHtml(alt)}"
      width="${displayWidth}"
      style="${inline("photo")}"
    />`;
  }

  const resolvedUrl = absolutizeUrl(rawSrc, assetOrigin);
  return html`<img
    data-email-img="1"
    src="${escapeHtml(resolvedUrl)}"
    alt="${escapeHtml(alt)}"
    style="${inline("photo")}"
  />`;
}

function renderPlainText(
  post: NewsPost,
  featuredProjects: Project[],
  webUrl: string,
  linkOrigin: string,
  unsubscribeToken: string,
  fromMailingAddress: string,
): string {
  const lines: string[] = [];
  lines.push(site.name.toUpperCase());
  lines.push(formatNewsDate(post.data.date));
  lines.push("");
  lines.push(post.data.title);
  lines.push("=".repeat(Math.min(post.data.title.length, 60)));
  lines.push("");
  if (post.data.summary) {
    lines.push(post.data.summary.trim());
    lines.push("");
  }

  const rawBody = (post.body ?? "")
    // Convert Sveltia rich-text <figure> blocks into readable text notes
    .replace(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi, (_m, inner) => {
      const caption = inner
        .match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim();
      const alt = inner.match(/\balt="([^"]*)"/i)?.[1]?.trim();
      const label = caption || alt || "";
      return label ? `\n[Photo: ${label}]\n` : "\n";
    })
    // Convert Markdown images with captions into readable text notes
    .replace(/!\[([^\]]*)\]\([^)\s]+(?:\s+"([^"]*)")?\)/g, (_m, alt, title) => {
      const label = (title || alt || "").trim();
      return label ? `[Photo: ${label}]` : "";
    })
    // Convert Markdown links [text](url) -> text (url)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
      const abs = absolutizeUrl(url, linkOrigin);
      return `${label} (${abs})`;
    })
    // Strip any remaining inline HTML tags and simple Markdown formatting symbols
    .replace(/<[^>]+>/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();

  if (rawBody) {
    lines.push(decodeHtmlEntities(rawBody));
    lines.push("");
  }

  if (featuredProjects.length > 0) {
    lines.push("RECENT PROJECTS");
    lines.push("---------------");
    for (const project of featuredProjects) {
      lines.push(
        `* ${project.data.title}${project.data.location ? ` (${project.data.location})` : ""}`,
      );
      lines.push(`  ${project.data.summary}`);
      lines.push(`  ${linkOrigin}/portfolio/${project.id}`);
      lines.push("");
    }
  }

  const gallery = getNewsPhotos(post);
  if (gallery.length > 0) {
    lines.push(`View all ${gallery.length} gallery photos online: ${webUrl}`);
    lines.push("");
  }

  lines.push("---");
  lines.push(`Read this update online: ${webUrl}`);
  lines.push(`${site.name} · ${site.serviceArea}`);
  lines.push(`Phone: ${site.phone} · Email: ${site.email}`);
  if (fromMailingAddress) lines.push(fromMailingAddress);
  lines.push("");
  lines.push(`Unsubscribe: ${unsubscribeToken}`);

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function buildNewsletterEmail(
  post: NewsPost,
  astroSite?: URL,
): Promise<NewsletterEmailPayload> {
  const assetOrigin = getAssetOrigin(astroSite);
  const linkOrigin = getLinkOrigin(astroSite);

  const webUrl = `${linkOrigin}/news/${post.id}/`;
  const previewWebUrl = `${assetOrigin}/news/${post.id}/`;
  const emailPreviewUrl = `${assetOrigin}/news/${post.id}/email.html`;
  const formattedDate = formatNewsDate(post.data.date);

  const wordmarkOut = await getImage({
    src: wordmarkWhite,
    width: WORDMARK_IMAGE_WIDTH,
    format: "png",
  });
  const wordmarkUrl = new URL(wordmarkOut.src, `${assetOrigin}/`).toString();

  const cover = post.data.cover
    ? await toEmailImage(post.data.cover, assetOrigin, EMAIL_COVER_WIDTH)
    : undefined;

  const bodyHtml = await renderEmailBodyHtml(post, assetOrigin, linkOrigin);

  // Resolve featured portfolio projects
  const allProjects = await getProjects();
  const projectsById = new Map(allProjects.map((p) => [p.id, p]));
  const featuredProjects = post.data.featuredProjects
    .map((slug) => projectsById.get(slug))
    .filter((p): p is Project => Boolean(p));

  const featuredProjectsHtml = featuredProjects.length
    ? (
        await Promise.all(
          featuredProjects.map(async (project) => {
            const projectCover = await toEmailJpeg(
              getCover(project),
              assetOrigin,
              EMAIL_PHOTO_WIDTH,
              EMAIL_PROJECT_QUALITY,
            );
            const projectUrl = `${linkOrigin}/portfolio/${project.id}`;
            return html` <table
              role="presentation"
              width="100%"
              cellpadding="0"
              cellspacing="0"
              border="0"
              style="${inline("project")}"
            >
              <tr>
                <td style="padding:0;">
                  <a
                    href="${escapeHtml(projectUrl)}"
                    style="display:block;text-decoration:none;"
                  >
                    <img
                      src="${escapeHtml(projectCover.url)}"
                      alt="${escapeHtml(project.data.title)}"
                      width="${EMAIL_PROJECT_IMAGE_WIDTH}"
                      style="${inline("projectImage")}"
                    />
                  </a>
                </td>
              </tr>
              <tr>
                <td style="${inline("projectBody")}">
                  <h3 style="${inline("projectTitle")}">
                    <a
                      href="${escapeHtml(projectUrl)}"
                      style="${inline("projectTitleLink")}"
                      >${escapeHtml(project.data.title)}</a
                    >
                  </h3>
                  ${
                    project.data.location
                      ? html`<p style="${inline("projectLocation")}">
                          ${escapeHtml(project.data.location)}
                        </p>`
                      : ""
                  }
                  <p style="${inline("projectSummary")}">
                    ${escapeHtml(project.data.summary)}
                  </p>
                  <a
                    href="${escapeHtml(projectUrl)}"
                    style="${inline("button")}"
                    >View project &rarr;</a
                  >
                </td>
              </tr>
            </table>`;
          }),
        )
      ).join("")
    : "";

  // Render bottom photo gallery (single-column full-width for reliable mobile & Outlook rendering)
  const galleryPhotos = getNewsPhotos(post);
  const galleryHtml = galleryPhotos.length
    ? (
        await Promise.all(
          galleryPhotos.map(async (photo, i) => {
            const img = await toEmailImage(photo.image, assetOrigin);
            const alt = photo.caption ?? `${post.data.title}, photo ${i + 1}`;
            return html` <table
              role="presentation"
              width="100%"
              cellpadding="0"
              cellspacing="0"
              border="0"
              style="${inline("galleryItem")}"
            >
              <tr>
                <td style="padding:0;">
                  <a
                    href="${escapeHtml(webUrl)}"
                    style="display:block;text-decoration:none;"
                  >
                    <img
                      src="${escapeHtml(img.url)}"
                      alt="${escapeHtml(alt)}"
                      width="${img.width}"
                      style="${inline("photo")}"
                    />
                  </a>
                  ${
                    photo.caption
                      ? html`<p style="${inline("caption")}">
                          ${escapeHtml(photo.caption)}
                        </p>`
                      : ""
                  }
                </td>
              </tr>
            </table>`;
          }),
        )
      ).join("")
    : "";

  const mailingAddress = newsletter.mailingAddress?.trim() || site.location;
  const fromName = newsletter.fromName?.trim() || site.name;
  const fromEmail = newsletter.fromEmail.trim();
  const replyTo = newsletter.replyTo.trim() || site.email;
  const defaultTestEmail = newsletter.testEmail?.trim() || site.email;

  const renderDocument = (mode: "broadcast" | "preview"): string => {
    const unsubscribeHref =
      mode === "broadcast"
        ? "{{{RESEND_UNSUBSCRIBE_URL}}}"
        : "#unsubscribe-preview";
    const unsubscribeLabel =
      mode === "broadcast"
        ? "Unsubscribe"
        : "Unsubscribe (active in real broadcast)";

    const previewBanner =
      mode === "preview"
        ? html` <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="${inline("previewBanner")}"
          >
            <tr>
              <td style="${inline("previewBannerText")}">
                <strong style="${inline("previewBannerStrong")}">Test Preview</strong> &mdash;
                This preview was sent automatically from your draft.
                <br />
                <a
                  href="${escapeHtml(previewWebUrl)}"
                  style="${inline("previewBannerLink")}"
                  >View web preview</a
                >
                &nbsp;&middot;&nbsp;
                <a
                  href="${RESEND_BROADCASTS_URL}"
                  style="${inline("previewBannerLink")}"
                  >Open Resend Broadcasts &rarr;</a
                >
              </td>
            </tr>
          </table>`
        : "";

    return html`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />
          <meta name="x-apple-disable-message-reformatting" />
          <title>${escapeHtml(post.data.title)}</title>
        </head>
        <body
          style="${inline("page")};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;"
        >
          <div
            style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${EMAIL_COLORS.bg};"
          >
            ${escapeHtml(post.data.summary)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
          </div>
          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="background-color:${EMAIL_COLORS.bg};"
          >
            <tr>
              <td align="center" style="${inline("frame")}">
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="${inline("container")}"
                >
                  <tr>
                    <td style="padding:0;">
                      ${previewBanner}
                      <table
                        role="presentation"
                        width="100%"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="${inline("card")}"
                      >
                        <!-- Masthead -->
                        <tr>
                          <td align="center" style="${inline("masthead")}">
                            <a
                              href="${escapeHtml(linkOrigin)}"
                              style="display:inline-block;text-decoration:none;"
                            >
                              <img
                                src="${escapeHtml(wordmarkUrl)}"
                                alt="${escapeHtml(site.name)}"
                                width="${WORDMARK_WIDTH}"
                                style="${inline("wordmark")}"
                              />
                            </a>
                            <p style="${inline("dateline")}">
                              ${escapeHtml(formattedDate)} &middot;
                              ${escapeHtml(site.location)}
                            </p>
                          </td>
                        </tr>

                        ${
                          cover
                            ? html`<!-- Cover photo -->
                                <tr>
                                  <td style="padding:0;">
                                    <img
                                      src="${escapeHtml(cover.url)}"
                                      alt="${escapeHtml(post.data.title)}"
                                      width="${EMAIL_WIDTH}"
                                      style="${inline("cover")}"
                                    />
                                  </td>
                                </tr>`
                            : ""
                        }

                        <!-- Main content -->
                        <tr>
                          <td style="${inline("content")}">
                            <h1 style="${inline("title")}">
                              ${escapeHtml(post.data.title)}
                            </h1>
                            ${
                              post.data.summary
                                ? html`<p style="${inline("summary")}">
                                    ${escapeHtml(post.data.summary)}
                                  </p>`
                                : ""
                            }
                            ${bodyHtml}
                          </td>
                        </tr>

                        ${
                          featuredProjectsHtml
                            ? html`<!-- Featured projects -->
                                <tr>
                                  <td style="${inline("section")}">
                                    <h2 style="${inline("sectionHeading")}">
                                      Featured Projects
                                    </h2>
                                    ${featuredProjectsHtml}
                                  </td>
                                </tr>`
                            : ""
                        }
                        ${
                          galleryHtml
                            ? html`<!-- Photo gallery -->
                                <tr>
                                  <td style="${inline("section")}">
                                    <h2 style="${inline("sectionHeading")}">
                                      Photos
                                    </h2>
                                    ${galleryHtml}
                                  </td>
                                </tr>`
                            : ""
                        }

                        <!-- Warm sign-off / Contact CTA -->
                        <tr>
                          <td style="${inline("ctaWrap")}">
                            <table
                              role="presentation"
                              width="100%"
                              cellpadding="0"
                              cellspacing="0"
                              border="0"
                              style="${inline("cta")}"
                            >
                              <tr>
                                <td style="${inline("ctaText")}">
                                  <strong style="${inline("ctaStrong")}"
                                    >Have a project in mind, or know someone who
                                    does?</strong
                                  ><br />
                                  Simply reply to this email, call
                                  <a
                                    href="tel:${escapeHtml(site.phone)}"
                                    style="${inline("link")}"
                                    >${escapeHtml(site.phone)}</a
                                  >, or visit
                                  <a
                                    href="${escapeHtml(linkOrigin)}/contact"
                                    style="${inline("link")}"
                                    >sandystoneworks.com/contact</a
                                  >.
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

                      <!-- Footer -->
                      <table
                        role="presentation"
                        width="100%"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                      >
                        <tr>
                          <td align="center" style="${inline("footer")}">
                            <p style="${inline("footerParagraph")}">
                              <a
                                href="${escapeHtml(mode === "preview" ? previewWebUrl : webUrl)}"
                                style="${inline("footerLink")}"
                                >View this update on the website</a
                              >
                              &nbsp;&middot;&nbsp;
                              <a
                                href="${escapeHtml(linkOrigin)}/portfolio"
                                style="${inline("footerLink")}"
                                >Portfolio</a
                              >
                              &nbsp;&middot;&nbsp;
                              <a
                                href="${escapeHtml(linkOrigin)}/contact"
                                style="${inline("footerLink")}"
                                >Contact</a
                              >
                            </p>
                            <p style="${inline("footerParagraph")}">
                              ${escapeHtml(site.name)} &middot;
                              ${escapeHtml(site.serviceArea)}<br />
                              ${escapeHtml(mailingAddress)} &middot;
                              ${escapeHtml(site.phone)}
                            </p>
                            <p style="margin:0;">
                              You’re receiving this occasional update as a past
                              client or contact of ${escapeHtml(site.name)}.<br />
                              <a
                                href="${unsubscribeHref}"
                                style="${inline("footerLink")}"
                                >${unsubscribeLabel}</a
                              >
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>`;
  };

  return {
    slug: post.id,
    title: post.data.title,
    subject: post.data.title,
    previewText: post.data.summary,
    date: post.data.date.toISOString().slice(0, 10),
    formattedDate,
    from: `${fromName} <${fromEmail}>`,
    replyTo,
    defaultTestEmail,
    webUrl,
    previewWebUrl,
    emailPreviewUrl,
    resendBroadcastsUrl: RESEND_BROADCASTS_URL,
    broadcastHtml: renderDocument("broadcast"),
    previewHtml: renderDocument("preview"),
    text: renderPlainText(
      post,
      featuredProjects,
      webUrl,
      linkOrigin,
      "{{{RESEND_UNSUBSCRIBE_URL}}}",
      mailingAddress,
    ),
    previewTextBody: renderPlainText(
      post,
      featuredProjects,
      previewWebUrl,
      linkOrigin,
      "(Unsubscribe link active in real broadcast)",
      mailingAddress,
    ),
  };
}
