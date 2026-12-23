import type { APIRoute } from "astro";
import { bannerCropPositions } from "../../lib/banner-crops";
import {
  EMAIL_INNER_WIDTH,
  EMAIL_PROJECT_IMAGE_WIDTH,
  EMAIL_WIDTH,
  WORDMARK_WIDTH,
} from "../../lib/email-styles";
import { newsletter, site } from "../../data/site";
import siteConfig from "../../data/site-config.json";

const rawBase = `https://raw.githubusercontent.com/${siteConfig.repo}/${siteConfig.branch}/`;

/** Shared values for the static scripts in public/admin/ (previews.js, image-preview.js, newsletter-actions.js). */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      siteUrl: siteConfig.siteUrl,
      resendBroadcastsUrl: siteConfig.resendBroadcastsUrl,
      rawBase,
      portfolioBannerUrl: `${rawBase}src/assets/site/portfolio-banner.webp`,
      bannerCropPositions,
      emailWidths: {
        email: EMAIL_WIDTH,
        inner: EMAIL_INNER_WIDTH,
        projectImage: EMAIL_PROJECT_IMAGE_WIDTH,
        wordmark: WORDMARK_WIDTH,
      },
      contact: {
        siteName: site.name,
        phone: site.phone,
        location: site.location,
        serviceArea: site.serviceArea,
        mailingAddress: newsletter.mailingAddress || site.location,
      },
    }),
    { headers: { "Content-Type": "application/json; charset=utf-8" } },
  );
