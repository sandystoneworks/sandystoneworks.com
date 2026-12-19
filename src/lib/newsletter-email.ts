import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import wordmarkWhite from '../assets/site/wordmark-white.webp';
import { newsletter, site } from '../data/site';
import { getCover, getProjects, type Project } from './projects';
import {
  decodeHtmlEntities,
  escapeHtml,
  formatNewsDate,
  getMarkdownProcessor,
  getNewsPhotos,
  parseHtmlAttributes,
  resolveNewsImage,
  type NewsPost,
} from './news';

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

const RESEND_BROADCASTS_URL = 'https://resend.com/broadcasts';
const CANONICAL_SITE = 'https://sandystoneworks.com';

const COLORS = {
  bg: '#eeeee7',
  card: '#ffffff',
  border: '#ddded4',
  headerBg: '#242426',
  text: '#242426',
  textMuted: '#535357',
  textSubtle: '#77777c',
  moss: '#4f6346',
  mossDark: '#35452f',
  softBg: '#f7f7f2',
};

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

/**
 * Determine where generated email assets (JPEG/PNG) will be served from.
 * - Production builds use the canonical site URL (https://sandystoneworks.com).
 * - Netlify Deploy Previews use DEPLOY_PRIME_URL so draft test emails load newly uploaded images.
 */
function getAssetOrigin(astroSite?: URL): string {
  const canonical = (astroSite?.toString() || CANONICAL_SITE).replace(/\/$/, '');
  const context = process.env.CONTEXT;
  const deployPrime = process.env.DEPLOY_PRIME_URL?.replace(/\/$/, '');

  if (context && context !== 'production' && deployPrime) {
    return deployPrime;
  }
  return canonical;
}

function getLinkOrigin(astroSite?: URL): string {
  return (astroSite?.toString() || CANONICAL_SITE).replace(/\/$/, '');
}

function absolutizeUrl(href: string, origin: string): string {
  const trimmed = href.trim();
  if (!trimmed || /^(?:https?:|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/')) return `${origin}${trimmed}`;
  return `${origin}/${trimmed}`;
}

async function toEmailJpeg(
  image: ImageMetadata,
  assetOrigin: string,
  maxWidth = 1080,
  quality = 82,
): Promise<{ url: string; width: number; height: number }> {
  const targetWidth = Math.min(image.width, maxWidth);
  const out = await getImage({
    src: image,
    width: targetWidth,
    format: 'jpg',
    quality,
  });
  const width = Number(out.attributes.width ?? targetWidth);
  const height = Number(out.attributes.height ?? Math.round((width / image.width) * image.height));
  return {
    url: new URL(out.src, `${assetOrigin}/`).toString(),
    width,
    height,
  };
}

async function toEmailImage(
  image: ImageMetadata | string,
  assetOrigin: string,
  maxWidth = 1080,
  quality = 82,
): Promise<{ url: string; width: number }> {
  if (typeof image === 'string') {
    return { url: absolutizeUrl(image, assetOrigin), width: 536 };
  }
  const jpeg = await toEmailJpeg(image, assetOrigin, maxWidth, quality);
  return { url: jpeg.url, width: Math.min(jpeg.width, 536) };
}

async function replaceAsync(
  input: string,
  regex: RegExp,
  replacer: (match: RegExpExecArray) => Promise<string>,
): Promise<string> {
  const matches: RegExpExecArray[] = [];
  const globalRegex = new RegExp(
    regex.source,
    regex.flags.includes('g') ? regex.flags : `${regex.flags}g`,
  );
  let m: RegExpExecArray | null;
  while ((m = globalRegex.exec(input)) !== null) {
    matches.push(m);
  }
  if (matches.length === 0) return input;

  const replacements = await Promise.all(matches.map((match) => replacer(match)));
  let out = '';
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
  const body = post.body?.trim() ?? '';
  if (!body) return '';

  const processor = await getMarkdownProcessor();
  let html = (await processor.render(body)).code;

  // Rewrite relative links to absolute URLs and add inline link styles.
  html = html.replace(/<a\b([^>]*)>/gi, (full) => {
    const attrs = parseHtmlAttributes(full);
    const href = absolutizeUrl(attrs.href ?? '#', linkOrigin);
    return `<a href="${escapeHtml(href)}" style="color:${COLORS.moss};text-decoration:underline;font-weight:600;">`;
  });

  // Render standalone image paragraphs (with optional link + optional caption from title).
  html = await replaceAsync(
    html,
    /<p>\s*(?:(<a\b[^>]*>)\s*)?(<img\b[^>]*>)\s*(?:(<\/a>)\s*)?<\/p>/gi,
    async (match) => {
      const openLink = match[1] ?? '';
      const imgTag = match[2];
      const closeLink = match[3] ?? '';
      const attrs = parseHtmlAttributes(imgTag);
      const caption = attrs.title?.trim() ?? '';
      const imgHtml = await renderEmailImage(post.id, attrs, assetOrigin);
      const linkedImg = openLink ? `${openLink}${imgHtml}${closeLink}` : imgHtml;

      const captionHtml = caption
        ? `<p style="margin:8px 0 0 0;font-family:${FONT_SANS};font-size:13px;line-height:1.5;color:${COLORS.textSubtle};text-align:center;font-style:italic;">${escapeHtml(caption)}</p>`
        : '';

      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;"><tr><td style="padding:0;">${linkedImg}${captionHtml}</td></tr></table>`;
    },
  );

  // Convert `<figure>` blocks emitted by Sveltia CMS's rich text editor into email-safe tables.
  html = await replaceAsync(
    html,
    /<figure\b[^>]*>([\s\S]*?)<\/figure>/gi,
    async (match) => {
      const inner = match[1];
      const imgMatch = inner.match(/<img\b[^>]*>/i);
      const captionMatch = inner.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
      const linkMatch = inner.match(/<a\b[^>]*>/i);

      if (!imgMatch) return inner;
      const attrs = parseHtmlAttributes(imgMatch[0]);
      const imgHtml = await renderEmailImage(post.id, attrs, assetOrigin);
      const linkedImg = linkMatch ? `${linkMatch[0]}${imgHtml}</a>` : imgHtml;
      const caption = (captionMatch?.[1] ?? attrs.title ?? '').replace(/<[^>]+>/g, '').trim();
      const captionHtml = caption
        ? `<p style="margin:8px 0 0 0;font-family:${FONT_SANS};font-size:13px;line-height:1.5;color:${COLORS.textSubtle};text-align:center;font-style:italic;">${caption}</p>`
        : '';

      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;"><tr><td style="padding:0;">${linkedImg}${captionHtml}</td></tr></table>`;
    },
  );

  // Convert any remaining inline images.
  html = await replaceAsync(html, /<img\b[^>]*>/gi, async (match) => {
    if (match[0].includes('data-email-img="1"')) return match[0];
    const attrs = parseHtmlAttributes(match[0]);
    return renderEmailImage(post.id, attrs, assetOrigin);
  });

  // Inline-style standard Markdown elements for email clients.
  html = html
    .replace(
      /<h1\b[^>]*>/gi,
      `<h1 style="margin:28px 0 12px 0;font-family:${FONT_SERIF};font-size:26px;line-height:1.25;font-weight:700;color:${COLORS.text};">`,
    )
    .replace(
      /<h2\b[^>]*>/gi,
      `<h2 style="margin:28px 0 12px 0;font-family:${FONT_SERIF};font-size:22px;line-height:1.3;font-weight:700;color:${COLORS.text};">`,
    )
    .replace(
      /<h3\b[^>]*>/gi,
      `<h3 style="margin:22px 0 8px 0;font-family:${FONT_SERIF};font-size:18px;line-height:1.35;font-weight:700;color:${COLORS.text};">`,
    )
    .replace(
      /<h4\b[^>]*>/gi,
      `<h4 style="margin:18px 0 8px 0;font-family:${FONT_SANS};font-size:16px;line-height:1.4;font-weight:700;color:${COLORS.text};">`,
    )
    .replace(
      /<p>/gi,
      `<p style="margin:0 0 16px 0;font-family:${FONT_SANS};font-size:16px;line-height:1.65;color:${COLORS.text};">`,
    )
    .replace(
      /<ul\b[^>]*>/gi,
      `<ul style="margin:0 0 18px 0;padding-left:22px;font-family:${FONT_SANS};font-size:16px;line-height:1.65;color:${COLORS.text};">`,
    )
    .replace(
      /<ol\b[^>]*>/gi,
      `<ol style="margin:0 0 18px 0;padding-left:22px;font-family:${FONT_SANS};font-size:16px;line-height:1.65;color:${COLORS.text};">`,
    )
    .replace(/<li\b[^>]*>/gi, `<li style="margin:0 0 8px 0;">`)
    .replace(
      /<blockquote\b[^>]*>/gi,
      `<blockquote style="margin:20px 0;padding:12px 18px;border-left:3px solid ${COLORS.moss};background-color:${COLORS.softBg};color:${COLORS.textMuted};font-style:italic;">`,
    )
    .replace(
      /<hr\s*\/?>/gi,
      `<hr style="border:0;border-top:1px solid ${COLORS.border};margin:28px 0;" />`,
    );

  return html;
}

async function renderEmailImage(
  postId: string,
  attrs: Record<string, string>,
  assetOrigin: string,
): Promise<string> {
  const rawSrc = attrs.src ?? '';
  const alt = attrs.alt ?? '';
  const metadata = resolveNewsImage(postId, rawSrc);

  if (metadata) {
    const jpeg = await toEmailJpeg(metadata, assetOrigin, 1080, 82);
    const displayWidth = Math.min(jpeg.width, 536);
    return `<img data-email-img="1" src="${escapeHtml(jpeg.url)}" alt="${escapeHtml(alt)}" width="${displayWidth}" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:8px;" />`;
  }

  const resolvedUrl = absolutizeUrl(rawSrc, assetOrigin);
  return `<img data-email-img="1" src="${escapeHtml(resolvedUrl)}" alt="${escapeHtml(alt)}" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:8px;" />`;
}

function renderPlainText(
  post: NewsPost,
  featuredProjects: Project[],
  webUrl: string,
  unsubscribeToken: string,
  fromMailingAddress: string,
): string {
  const lines: string[] = [];
  lines.push(site.name.toUpperCase());
  lines.push(formatNewsDate(post.data.date));
  lines.push('');
  lines.push(post.data.title);
  lines.push('='.repeat(Math.min(post.data.title.length, 60)));
  lines.push('');
  if (post.data.summary) {
    lines.push(post.data.summary.trim());
    lines.push('');
  }

  const rawBody = (post.body ?? '')
    // Convert Sveltia rich-text <figure> blocks into readable text notes
    .replace(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi, (_m, inner) => {
      const caption = inner.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1]?.replace(/<[^>]+>/g, '').trim();
      const alt = inner.match(/\balt="([^"]*)"/i)?.[1]?.trim();
      const label = caption || alt || '';
      return label ? `\n[Photo: ${label}]\n` : '\n';
    })
    // Convert Markdown images with captions into readable text notes
    .replace(/!\[([^\]]*)\]\([^)\s]+(?:\s+"([^"]*)")?\)/g, (_m, alt, title) => {
      const label = (title || alt || '').trim();
      return label ? `[Photo: ${label}]` : '';
    })
    // Convert Markdown links [text](url) -> text (url)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
      const abs = absolutizeUrl(url, CANONICAL_SITE);
      return `${label} (${abs})`;
    })
    // Strip any remaining inline HTML tags and simple Markdown formatting symbols
    .replace(/<[^>]+>/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  if (rawBody) {
    lines.push(decodeHtmlEntities(rawBody));
    lines.push('');
  }

  if (featuredProjects.length > 0) {
    lines.push('RECENT PROJECTS');
    lines.push('---------------');
    for (const project of featuredProjects) {
      lines.push(`* ${project.data.title}${project.data.location ? ` (${project.data.location})` : ''}`);
      lines.push(`  ${project.data.summary}`);
      lines.push(`  ${CANONICAL_SITE}/portfolio/${project.id}`);
      lines.push('');
    }
  }

  const gallery = getNewsPhotos(post);
  if (gallery.length > 0) {
    lines.push(`View all ${gallery.length} gallery photos online: ${webUrl}`);
    lines.push('');
  }

  lines.push('---');
  lines.push(`Read this update online: ${webUrl}`);
  lines.push(`${site.name} · ${site.serviceArea}`);
  lines.push(`Phone: ${site.phone} · Email: ${site.email}`);
  if (fromMailingAddress) lines.push(fromMailingAddress);
  lines.push('');
  lines.push(`Unsubscribe: ${unsubscribeToken}`);

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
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
    width: 440,
    format: 'png',
  });
  const wordmarkUrl = new URL(wordmarkOut.src, `${assetOrigin}/`).toString();

  const cover = post.data.cover
    ? await toEmailImage(post.data.cover, assetOrigin, 1120, 82)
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
            const projectCover = await toEmailJpeg(getCover(project), assetOrigin, 1080, 80);
            const projectUrl = `${linkOrigin}/portfolio/${project.id}`;
            return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;border:1px solid ${COLORS.border};border-radius:10px;overflow:hidden;background-color:${COLORS.softBg};">
                <tr>
                  <td style="padding:0;">
                    <a href="${escapeHtml(projectUrl)}" style="display:block;text-decoration:none;">
                      <img src="${escapeHtml(projectCover.url)}" alt="${escapeHtml(project.data.title)}" width="534" style="display:block;width:100%;max-width:100%;height:auto;border:0;" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td style="padding:18px 20px 20px 20px;">
                    <h3 style="margin:0 0 4px 0;font-family:${FONT_SERIF};font-size:20px;line-height:1.3;color:${COLORS.text};">
                      <a href="${escapeHtml(projectUrl)}" style="color:${COLORS.text};text-decoration:none;">${escapeHtml(project.data.title)}</a>
                    </h3>
                    ${
                      project.data.location
                        ? `<p style="margin:0 0 10px 0;font-family:${FONT_SANS};font-size:13px;color:${COLORS.textSubtle};">${escapeHtml(project.data.location)}</p>`
                        : ''
                    }
                    <p style="margin:0 0 14px 0;font-family:${FONT_SANS};font-size:15px;line-height:1.55;color:${COLORS.textMuted};">${escapeHtml(project.data.summary)}</p>
                    <a href="${escapeHtml(projectUrl)}" style="display:inline-block;padding:10px 18px;border-radius:999px;background-color:${COLORS.moss};color:#ffffff;font-family:${FONT_SANS};font-size:14px;font-weight:600;text-decoration:none;">View project &rarr;</a>
                  </td>
                </tr>
              </table>`;
          }),
        )
      ).join('')
    : '';

  // Render bottom photo gallery (single-column full-width for reliable mobile & Outlook rendering)
  const galleryPhotos = getNewsPhotos(post);
  const galleryHtml = galleryPhotos.length
    ? (
        await Promise.all(
          galleryPhotos.map(async (photo, i) => {
            const img = await toEmailImage(photo.image, assetOrigin, 1080, 82);
            const alt = photo.caption ?? `${post.data.title}, photo ${i + 1}`;
            return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;">
                <tr>
                  <td style="padding:0;">
                    <a href="${escapeHtml(webUrl)}" style="display:block;text-decoration:none;">
                      <img src="${escapeHtml(img.url)}" alt="${escapeHtml(alt)}" width="${img.width}" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:8px;" />
                    </a>
                    ${
                      photo.caption
                        ? `<p style="margin:8px 0 0 0;font-family:${FONT_SANS};font-size:13px;line-height:1.5;color:${COLORS.textSubtle};text-align:center;font-style:italic;">${escapeHtml(photo.caption)}</p>`
                        : ''
                    }
                  </td>
                </tr>
              </table>`;
          }),
        )
      ).join('')
    : '';

  const mailingAddress = newsletter.mailingAddress?.trim() || site.location;
  const fromName = newsletter.fromName?.trim() || site.name;
  const fromEmail = newsletter.fromEmail?.trim() || 'sandy@sandystoneworks.com';
  const replyTo = newsletter.replyTo?.trim() || site.email;
  const defaultTestEmail = newsletter.testEmail?.trim() || site.email;

  const renderDocument = (mode: 'broadcast' | 'preview'): string => {
    const unsubscribeHref =
      mode === 'broadcast' ? '{{{RESEND_UNSUBSCRIBE_URL}}}' : '#unsubscribe-preview';
    const unsubscribeLabel =
      mode === 'broadcast' ? 'Unsubscribe' : 'Unsubscribe (active in real broadcast)';

    const previewBanner =
      mode === 'preview'
        ? `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;background-color:#35452f;border-radius:10px;">
            <tr>
              <td style="padding:14px 20px;font-family:${FONT_SANS};font-size:13px;line-height:1.5;color:#f7f7f2;">
                <strong style="color:#ffffff;">Test Preview</strong> &mdash; This preview was sent automatically from your draft.
                <br />
                <a href="${escapeHtml(previewWebUrl)}" style="color:#d6e3cc;text-decoration:underline;font-weight:600;">View web preview</a>
                &nbsp;&middot;&nbsp;
                <a href="${RESEND_BROADCASTS_URL}" style="color:#d6e3cc;text-decoration:underline;font-weight:600;">Open Resend Broadcasts &rarr;</a>
              </td>
            </tr>
          </table>`
        : '';

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(post.data.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.bg};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${COLORS.bg};">
    ${escapeHtml(post.data.summary)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.bg};">
    <tr>
      <td align="center" style="padding:24px 12px 40px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="padding:0;">
              ${previewBanner}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.card};border:1px solid ${COLORS.border};border-radius:12px;overflow:hidden;">
                <!-- Masthead -->
                <tr>
                  <td align="center" style="background-color:${COLORS.headerBg};padding:26px 28px 22px 28px;">
                    <a href="${escapeHtml(linkOrigin)}" style="display:inline-block;text-decoration:none;">
                      <img src="${escapeHtml(wordmarkUrl)}" alt="${escapeHtml(site.name)}" width="220" style="display:block;width:220px;max-width:100%;height:auto;border:0;" />
                    </a>
                    <p style="margin:10px 0 0 0;font-family:${FONT_SANS};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#b9bac2;">
                      ${escapeHtml(formattedDate)} &middot; ${escapeHtml(site.location)}
                    </p>
                  </td>
                </tr>

                ${
                  cover
                    ? `<!-- Cover photo -->
                <tr>
                  <td style="padding:0;">
                    <img src="${escapeHtml(cover.url)}" alt="${escapeHtml(post.data.title)}" width="600" style="display:block;width:100%;max-width:100%;height:auto;border:0;" />
                  </td>
                </tr>`
                    : ''
                }

                <!-- Main content -->
                <tr>
                  <td style="padding:32px 32px 12px 32px;">
                    <h1 style="margin:0 0 12px 0;font-family:${FONT_SERIF};font-size:30px;line-height:1.2;font-weight:700;color:${COLORS.text};">
                      ${escapeHtml(post.data.title)}
                    </h1>
                    ${
                      post.data.summary
                        ? `<p style="margin:0 0 24px 0;font-family:${FONT_SANS};font-size:17px;line-height:1.55;color:${COLORS.textMuted};">${escapeHtml(post.data.summary)}</p>`
                        : ''
                    }
                    ${bodyHtml}
                  </td>
                </tr>

                ${
                  featuredProjectsHtml
                    ? `<!-- Featured projects -->
                <tr>
                  <td style="padding:8px 32px 12px 32px;">
                    <h2 style="margin:8px 0 16px 0;padding-top:20px;border-top:1px solid ${COLORS.border};font-family:${FONT_SERIF};font-size:22px;line-height:1.3;color:${COLORS.text};">
                      Featured Projects
                    </h2>
                    ${featuredProjectsHtml}
                  </td>
                </tr>`
                    : ''
                }

                ${
                  galleryHtml
                    ? `<!-- Photo gallery -->
                <tr>
                  <td style="padding:8px 32px 16px 32px;">
                    <h2 style="margin:8px 0 16px 0;padding-top:20px;border-top:1px solid ${COLORS.border};font-family:${FONT_SERIF};font-size:22px;line-height:1.3;color:${COLORS.text};">
                      Photos
                    </h2>
                    ${galleryHtml}
                  </td>
                </tr>`
                    : ''
                }

                <!-- Warm sign-off / Contact CTA -->
                <tr>
                  <td style="padding:12px 32px 32px 32px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.softBg};border:1px solid ${COLORS.border};border-radius:10px;">
                      <tr>
                        <td style="padding:20px 22px;font-family:${FONT_SANS};font-size:15px;line-height:1.55;color:${COLORS.textMuted};">
                          <strong style="color:${COLORS.text};">Have a project in mind, or know someone who does?</strong><br />
                          Simply reply to this email, call <a href="tel:${escapeHtml(site.phone)}" style="color:${COLORS.moss};text-decoration:underline;font-weight:600;">${escapeHtml(site.phone)}</a>, or visit <a href="${escapeHtml(linkOrigin)}/contact" style="color:${COLORS.moss};text-decoration:underline;font-weight:600;">sandystoneworks.com/contact</a>.
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Footer -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="padding:22px 16px 0 16px;font-family:${FONT_SANS};font-size:12px;line-height:1.7;color:${COLORS.textSubtle};">
                    <p style="margin:0 0 6px 0;">
                      <a href="${escapeHtml(mode === 'preview' ? previewWebUrl : webUrl)}" style="color:${COLORS.textMuted};text-decoration:underline;">View this update on the website</a>
                      &nbsp;&middot;&nbsp;
                      <a href="${escapeHtml(linkOrigin)}/portfolio" style="color:${COLORS.textMuted};text-decoration:underline;">Portfolio</a>
                      &nbsp;&middot;&nbsp;
                      <a href="${escapeHtml(linkOrigin)}/contact" style="color:${COLORS.textMuted};text-decoration:underline;">Contact</a>
                    </p>
                    <p style="margin:0 0 6px 0;">
                      ${escapeHtml(site.name)} &middot; ${escapeHtml(site.serviceArea)}<br />
                      ${escapeHtml(mailingAddress)} &middot; ${escapeHtml(site.phone)}
                    </p>
                    <p style="margin:0;">
                      You’re receiving this occasional update as a past client or contact of ${escapeHtml(site.name)}.<br />
                      <a href="${unsubscribeHref}" style="color:${COLORS.textMuted};text-decoration:underline;">${unsubscribeLabel}</a>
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
    broadcastHtml: renderDocument('broadcast'),
    previewHtml: renderDocument('preview'),
    text: renderPlainText(post, featuredProjects, webUrl, '{{{RESEND_UNSUBSCRIBE_URL}}}', mailingAddress),
    previewTextBody: renderPlainText(
      post,
      featuredProjects,
      previewWebUrl,
      '(Unsubscribe link active in real broadcast)',
      mailingAddress,
    ),
  };
}
