import type { ImageMetadata } from 'astro';
import flagstonePathways from '../assets/services/flagstone-pathways.webp';
import masonryRepairs from '../assets/services/masonry-repairs.webp';
import flagstonePatios from '../assets/services/flagstone-patios.webp';
import exteriorStone from '../assets/services/exterior-stone.webp';
import stoneStairs from '../assets/services/stone-stairs.webp';
import stonePillars from '../assets/services/stone-pillars.webp';
import drystackWalls from '../assets/services/drystack-walls.webp';
import chimneys from '../assets/services/chimneys.webp';
import retainingWalls from '../assets/services/retaining-walls.webp';

// The `slug` values are what project files use in their `services:` list.
export const serviceSlugs = [
  'flagstone-pathways',
  'masonry-repairs',
  'flagstone-patios',
  'exterior-stone',
  'stone-stairs',
  'stone-pillars',
  'drystack-walls',
  'chimneys',
  'retaining-walls',
] as const;

export type ServiceSlug = (typeof serviceSlugs)[number];

export interface Service {
  slug: ServiceSlug;
  name: string;
  image: ImageMetadata;
  alt: string;
}

export const services: Service[] = [
  {
    slug: 'flagstone-pathways',
    name: 'Flagstone Pathways',
    image: flagstonePathways,
    alt: 'A curved flagstone pathway made of slate, leading to a side entrance stairway',
  },
  {
    slug: 'flagstone-patios',
    name: 'Flagstone Patios',
    image: flagstonePatios,
    alt: 'A slate flagstone patio, top-down view amidst a garden with rock walls and steps',
  },
  {
    slug: 'drystack-walls',
    name: 'Drystack Walls',
    image: drystackWalls,
    alt: 'Drystack wall made of large stones enclosing an area',
  },
  {
    slug: 'retaining-walls',
    name: 'Retaining Walls',
    image: retainingWalls,
    alt: 'Stone retaining wall for a garden bed with a shrubbery and a tree',
  },
  {
    slug: 'stone-stairs',
    name: 'Stone Stairs',
    image: stoneStairs,
    alt: 'Stone stairs with flagstone steps leading up to a house',
  },
  {
    slug: 'stone-pillars',
    name: 'Stone Pillars',
    image: stonePillars,
    alt: 'Stone pillars at the base of wooden timbers supporting a roof',
  },
  {
    slug: 'exterior-stone',
    name: 'Exterior Stone',
    image: exteriorStone,
    alt: 'Exterior of window showing a stone sill and exterior facing',
  },
  {
    slug: 'chimneys',
    name: 'Chimneys',
    image: chimneys,
    alt: 'A tall stone chimney with a wide base in an A-frame house',
  },
  {
    slug: 'masonry-repairs',
    name: 'Masonry Repairs',
    image: masonryRepairs,
    alt: "A bucket of mortar with a mason's hand and trowel",
  },
];

export const serviceName = (slug: string) =>
  services.find((s) => s.slug === slug)?.name ?? slug;
