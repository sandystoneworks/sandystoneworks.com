import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import home from "../assets/site/hero.webp";
import portfolio from "../assets/site/portfolio-banner.webp";
import about from "../assets/site/about-banner.webp";
import contact from "../assets/site/contact-banner.webp";

export const banners = { home, portfolio, about, contact };

export function bannerProps(src: ImageMetadata) {
  return src === home
    ? {
        src,
        widths: [640, 1024, 1500],
        width: 1500,
        quality: 70,
        sizes: "100vw",
      }
    : {
        src,
        widths: [640, 1280, 1800],
        width: 1800,
        quality: 65,
        sizes: "100vw",
      };
}

export async function bannerSrcset(src: ImageMetadata) {
  const image = await getImage(bannerProps(src));
  return image.srcSet.attribute;
}
