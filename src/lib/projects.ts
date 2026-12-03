import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

const photoModules = import.meta.glob<ImageMetadata>(
  '/src/content/projects/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' },
);

export interface Photo {
  file: string;
  image: ImageMetadata;
  caption?: string;
}

/** All published projects, newest first. */
export async function getProjects(): Promise<Project[]> {
  const projects = await getCollection('projects', ({ data }) =>
    import.meta.env.PROD ? !data.draft : true,
  );
  return projects.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Every photo in a project's folder, sorted by file name. */
export function getPhotos(project: Project): Photo[] {
  const prefix = `/src/content/projects/${project.id}/`;
  return Object.entries(photoModules)
    .filter(([path]) => path.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([path, image]) => {
      const file = path.slice(prefix.length);
      return { file, image, caption: project.data.captions[file] };
    });
}

export function getCover(project: Project): ImageMetadata {
  const cover = project.data.cover ?? getPhotos(project)[0]?.image;
  if (!cover) throw new Error(`Project "${project.id}" has no photos.`);
  return cover;
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', timeZone: 'UTC' });
