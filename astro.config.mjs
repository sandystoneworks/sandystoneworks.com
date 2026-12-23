// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: "https://sandystoneworks.com",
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
