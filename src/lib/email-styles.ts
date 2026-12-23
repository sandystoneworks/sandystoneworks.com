/**
 * Single source of truth for newsletter email styles.
 *
 * `newsletter-email.ts` inlines these rules as `style="..."` attributes (email clients ignore
 * stylesheets), and `/admin/preview.css` turns the same rules into classes for the CMS live
 * email preview, so both always match.
 */

import tokens from "../data/email-tokens.json";

// System font stacks: most email clients (notably Gmail) can't load the site's web fonts.
export const EMAIL_COLORS = tokens.colors;
export const EMAIL_FONTS = tokens.fonts;

/** Email card width and horizontal padding (px). */
export const EMAIL_WIDTH = tokens.widths.email;
export const EMAIL_PADDING_X = tokens.widths.paddingX;
/** Usable image width inside the email content column (card minus horizontal padding). */
export const EMAIL_INNER_WIDTH = EMAIL_WIDTH - EMAIL_PADDING_X * 2;
/** Featured-project card image width (inner width minus the 1px card border on each side). */
export const EMAIL_PROJECT_IMAGE_WIDTH = EMAIL_INNER_WIDTH - 2;

/** Wordmark display width in the sent email and CMS preview (px). */
export const WORDMARK_WIDTH = tokens.widths.wordmark;
/** The generated wordmark PNG is 2× the display width for high-DPI screens. */
export const WORDMARK_IMAGE_WIDTH = WORDMARK_WIDTH * 2;

type StyleRule = Record<string, string>;

const c = EMAIL_COLORS;
const f = EMAIL_FONTS;

const image: StyleRule = {
  display: "block",
  width: "100%",
  maxWidth: "100%",
  height: "auto",
  border: "0",
};

const sectionHeading: StyleRule = {
  margin: "8px 0 16px 0",
  paddingTop: "20px",
  borderTop: `1px solid ${c.border}`,
  fontFamily: f.serif,
  fontSize: "22px",
  lineHeight: "1.3",
  fontWeight: "700",
  color: c.text,
};

export const emailStyles = {
  page: {
    margin: "0",
    padding: "0",
    backgroundColor: c.bg,
    fontFamily: f.sans,
  },
  frame: { padding: "24px 12px 40px 12px" },
  flush: { padding: "0" },
  blockLink: { display: "block", textDecoration: "none" },
  inlineBlockLink: { display: "inline-block", textDecoration: "none" },
  container: { maxWidth: `${EMAIL_WIDTH}px`, width: "100%" },
  card: {
    backgroundColor: c.card,
    border: `1px solid ${c.border}`,
    borderRadius: "12px",
    overflow: "hidden",
  },
  masthead: {
    backgroundColor: c.headerBg,
    padding: "26px 28px 22px 28px",
    textAlign: "center",
  },
  wordmark: { ...image, width: `${WORDMARK_WIDTH}px`, margin: "0 auto" },
  dateline: {
    margin: "10px 0 0 0",
    fontFamily: f.sans,
    fontSize: "12px",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: c.headerText,
  },
  cover: image,
  content: {
    padding: `${EMAIL_PADDING_X}px ${EMAIL_PADDING_X}px 12px ${EMAIL_PADDING_X}px`,
  },
  title: {
    margin: "0 0 12px 0",
    fontFamily: f.serif,
    fontSize: "30px",
    lineHeight: "1.2",
    fontWeight: "700",
    color: c.text,
  },
  summary: {
    margin: "0 0 24px 0",
    fontFamily: f.sans,
    fontSize: "17px",
    lineHeight: "1.55",
    color: c.textMuted,
  },

  // Rich text body
  h1: {
    margin: "28px 0 12px 0",
    fontFamily: f.serif,
    fontSize: "26px",
    lineHeight: "1.25",
    fontWeight: "700",
    color: c.text,
  },
  h2: {
    margin: "28px 0 12px 0",
    fontFamily: f.serif,
    fontSize: "22px",
    lineHeight: "1.3",
    fontWeight: "700",
    color: c.text,
  },
  h3: {
    margin: "22px 0 8px 0",
    fontFamily: f.serif,
    fontSize: "18px",
    lineHeight: "1.35",
    fontWeight: "700",
    color: c.text,
  },
  h4: {
    margin: "18px 0 8px 0",
    fontFamily: f.sans,
    fontSize: "16px",
    lineHeight: "1.4",
    fontWeight: "700",
    color: c.text,
  },
  p: {
    margin: "0 0 16px 0",
    fontFamily: f.sans,
    fontSize: "16px",
    lineHeight: "1.65",
    color: c.text,
  },
  ul: {
    margin: "0 0 18px 0",
    paddingLeft: "22px",
    listStyleType: "disc",
    fontFamily: f.sans,
    fontSize: "16px",
    lineHeight: "1.65",
    color: c.text,
  },
  ol: {
    margin: "0 0 18px 0",
    paddingLeft: "22px",
    listStyleType: "decimal",
    fontFamily: f.sans,
    fontSize: "16px",
    lineHeight: "1.65",
    color: c.text,
  },
  li: { margin: "0 0 8px 0" },
  blockquote: {
    margin: "20px 0",
    padding: "12px 18px",
    borderLeft: `3px solid ${c.moss}`,
    backgroundColor: c.softBg,
    color: c.textMuted,
    fontStyle: "italic",
  },
  hr: { border: "0", borderTop: `1px solid ${c.border}`, margin: "28px 0" },
  link: { color: c.moss, textDecoration: "underline", fontWeight: "600" },
  figure: { margin: "24px 0" },
  photo: { ...image, borderRadius: "8px" },
  caption: {
    margin: "8px 0 0 0",
    fontFamily: f.sans,
    fontSize: "13px",
    lineHeight: "1.5",
    color: c.textSubtle,
    textAlign: "center",
    fontStyle: "italic",
  },

  // Featured projects & gallery
  section: {
    padding: `8px ${EMAIL_PADDING_X}px 12px ${EMAIL_PADDING_X}px`,
  },
  sectionHeading,
  project: {
    margin: "0 0 20px 0",
    border: `1px solid ${c.border}`,
    borderRadius: "10px",
    overflow: "hidden",
    backgroundColor: c.softBg,
  },
  projectImage: image,
  projectBody: { padding: "18px 20px 20px 20px" },
  projectTitle: {
    margin: "0 0 4px 0",
    fontFamily: f.serif,
    fontSize: "20px",
    lineHeight: "1.3",
    fontWeight: "700",
    color: c.text,
  },
  projectTitleLink: { color: c.text, textDecoration: "none" },
  projectLocation: {
    margin: "0 0 10px 0",
    fontFamily: f.sans,
    fontSize: "13px",
    color: c.textSubtle,
  },
  projectSummary: {
    margin: "0 0 14px 0",
    fontFamily: f.sans,
    fontSize: "15px",
    lineHeight: "1.55",
    color: c.textMuted,
  },
  button: {
    display: "inline-block",
    padding: "10px 18px",
    borderRadius: "999px",
    backgroundColor: c.moss,
    color: "#ffffff",
    fontFamily: f.sans,
    fontSize: "14px",
    fontWeight: "600",
    textDecoration: "none",
  },
  galleryItem: { margin: "0 0 18px 0" },

  // Sign-off & footer
  ctaWrap: {
    padding: `12px ${EMAIL_PADDING_X}px ${EMAIL_PADDING_X}px ${EMAIL_PADDING_X}px`,
  },
  cta: {
    backgroundColor: c.softBg,
    border: `1px solid ${c.border}`,
    borderRadius: "10px",
  },
  ctaText: {
    padding: "20px 22px",
    fontFamily: f.sans,
    fontSize: "15px",
    lineHeight: "1.55",
    color: c.textMuted,
  },
  ctaStrong: { color: c.text },
  footer: {
    padding: "22px 16px 0 16px",
    fontFamily: f.sans,
    fontSize: "12px",
    lineHeight: "1.7",
    color: c.textSubtle,
    textAlign: "center",
  },
  footerParagraph: { margin: "0 0 6px 0" },
  footerParagraphLast: { margin: "0" },
  footerLink: { color: c.textMuted, textDecoration: "underline" },

  // Test-email banner only (not shown in the CMS preview or real broadcasts)
  previewBanner: {
    margin: "0 0 16px 0",
    backgroundColor: c.mossDark,
    borderRadius: "10px",
  },
  previewBannerText: {
    padding: "14px 20px",
    fontFamily: f.sans,
    fontSize: "13px",
    lineHeight: "1.5",
    color: c.softBg,
  },
  previewBannerStrong: { color: c.card },
  previewBannerLink: {
    color: c.previewLink,
    textDecoration: "underline",
    fontWeight: "600",
  },
} satisfies Record<string, StyleRule>;

export type EmailStyleName = keyof typeof emailStyles;

const toKebab = (prop: string) =>
  prop.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);

/** Inline style attribute value for email HTML, e.g. `style="${inline('p')}"`. */
export function inline(...names: EmailStyleName[]): string {
  return names
    .flatMap((name) => Object.entries(emailStyles[name]))
    .map(([prop, value]) => `${toKebab(prop)}:${value}`)
    .join(";");
}

/** Selectors used by the CMS live email preview (`public/admin/previews.js`). */
const PREVIEW_SELECTORS: Partial<Record<EmailStyleName, string>> = {
  page: ".ssw-email",
  frame: ".ssw-email",
  flush: ".ssw-email-flush",
  blockLink: ".ssw-email-block-link",
  inlineBlockLink: ".ssw-email-inline-link",
  container: ".ssw-email-container",
  card: ".ssw-email-card",
  masthead: ".ssw-email-masthead",
  wordmark: ".ssw-email-wordmark",
  dateline: ".ssw-email-dateline",
  cover: ".ssw-email-cover",
  content: ".ssw-email-content",
  title: ".ssw-email-title",
  summary: ".ssw-email-summary",
  h1: ".ssw-email-body h1",
  h2: ".ssw-email-body h2",
  h3: ".ssw-email-body h3",
  h4: ".ssw-email-body h4",
  p: ".ssw-email-body p",
  ul: ".ssw-email-body ul",
  ol: ".ssw-email-body ol",
  li: ".ssw-email-body li",
  blockquote: ".ssw-email-body blockquote",
  hr: ".ssw-email-body hr",
  link: ".ssw-email-body a, .ssw-email-cta-text a",
  figure: ".ssw-email-body figure",
  photo: ".ssw-email-body img, .ssw-email-photo",
  caption: ".ssw-email-caption, .ssw-email figcaption",
  section: ".ssw-email-section",
  sectionHeading: ".ssw-email-section-heading",
  project: ".ssw-email-project",
  projectImage: ".ssw-email-project-image",
  projectBody: ".ssw-email-project-body",
  projectTitle: ".ssw-email-project-title",
  projectTitleLink: ".ssw-email-project-title a",
  projectLocation: ".ssw-email-project-location",
  projectSummary: ".ssw-email-project-summary",
  button: ".ssw-email-button",
  galleryItem: ".ssw-email-gallery-item",
  ctaWrap: ".ssw-email-cta-wrap",
  cta: ".ssw-email-cta",
  ctaText: ".ssw-email-cta-text",
  ctaStrong: ".ssw-email-cta-text strong",
  footer: ".ssw-email-footer",
  footerParagraph: ".ssw-email-footer p",
  footerParagraphLast: ".ssw-email-footer p:last-child",
  footerLink: ".ssw-email-footer a",
};

/** The email styles as a stylesheet for the CMS live preview. */
export function emailPreviewCss(): string {
  return (Object.entries(PREVIEW_SELECTORS) as [EmailStyleName, string][])
    .map(([name, selector]) => `${selector} { ${inline(name).replaceAll(";", "; ")}; }`)
    .join("\n");
}
