import data from "./service-list.json";

// The CMS omits empty optional fields when saving.
export const services: Array<{
  slug: string;
  name: string;
  description?: string;
  image: string;
  alt: string;
}> = data.services;
export const serviceSlugs = services.map((service) => service.slug);
if (new Set(serviceSlugs).size !== serviceSlugs.length) {
  throw new Error(
    "Each service must have a unique slug in src/data/service-list.json",
  );
}

export const serviceName = (slug: string) =>
  services.find((s) => s.slug === slug)?.name ?? slug;
