import type { APIRoute } from "astro";
import templateSource from "../../lib/email-template.mjs?raw";

/** Browser-loadable copy of the shared email markup builder (used by public/admin/previews.js). */
export const GET: APIRoute = () =>
  new Response(templateSource, {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
