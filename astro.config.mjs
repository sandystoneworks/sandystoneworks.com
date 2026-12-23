// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import siteConfig from "./src/data/site-config.json" with { type: "json" };

// https://astro.build/config
export default defineConfig({
  site: siteConfig.siteUrl,
  trailingSlash: "ignore",
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes("/admin/") &&
        !page.endsWith("/email.html") &&
        !page.endsWith("/email.json"),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
