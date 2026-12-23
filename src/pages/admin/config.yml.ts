import type { APIRoute } from "astro";
import configTemplate from "../../cms/config.yml?raw";
import siteConfig from "../../data/site-config.json";

/** Serves /admin/config.yml with values from src/data/site-config.json. */
export const GET: APIRoute = () => {
  const body = configTemplate
    .replaceAll("__SITE_URL__", siteConfig.siteUrl)
    .replaceAll("__REPO__", siteConfig.repo)
    .replaceAll("__BRANCH__", siteConfig.branch);
  return new Response(body, {
    headers: { "Content-Type": "text/yaml; charset=utf-8" },
  });
};
