import type { ImageMetadata } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";

export type Project = CollectionEntry<"projects">;

const photoModules = import.meta.glob<ImageMetadata>(
  "/src/content/projects/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}",
  { eager: true, import: "default" },
);

export interface Photo {
  image: ImageMetadata;
  caption?: string;
}

/** All published projects, newest first. */
export async function getProjects(): Promise<Project[]> {
  const projects = await getCollection("projects", ({ data }) =>
    import.meta.env.PROD ? !data.draft : true,
  );
  return projects.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Rank by shared services, preserving the newest-first order from getProjects() for ties. */
export function getRelatedProjects(
  current: Project,
  projects: Project[],
): Project[] {
  const services = new Set(current.data.services);
  return projects
    .filter((project) => project.id !== current.id)
    .map((project) => ({
      project,
      shared: project.data.services.filter((service) => services.has(service))
        .length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ project }) => project);
}

/** Every image file in the project's folder, sorted by file name. */
function getFolderImages(project: Project): ImageMetadata[] {
  const prefix = `/src/content/projects/${project.id}/`;
  return Object.entries(photoModules)
    .filter(([path]) => path.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, image]) => image);
}

/** Gallery photos: the `photos` list if set, otherwise every image in the folder. */
export function getPhotos(project: Project): Photo[] {
  const { photos, captions } = project.data;
  const images = photos.length > 0 ? photos : getFolderImages(project);
  return images.map((image) => ({
    image,
    caption: captions.find((c) => c.photo.src === image.src)?.caption,
  }));
}

export function getCover(project: Project): ImageMetadata {
  const cover = project.data.cover ?? getPhotos(project)[0]?.image;
  if (!cover) throw new Error(`Project "${project.id}" has no photos.`);
  return cover;
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
