import type { APIRoute } from "astro";
import siteCss from "../../styles/cms-preview.css?inline";
import { emailPreviewCss } from "../../lib/email-styles";

export const GET: APIRoute = () =>
  new Response(
    `${siteCss}\n/* Email preview (src/lib/email-styles.ts) */\n${emailPreviewCss()}\n`,
    {
      headers: { "Content-Type": "text/css; charset=utf-8" },
    },
  );
