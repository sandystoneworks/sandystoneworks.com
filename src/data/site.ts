import { z } from 'astro/zod';
import rawSettings from './settings.json';

// settings.json is edited through the CMS (/admin), so validate it to get a
// clear build error if something is missing.
const settingsSchema = z.object({
  contact: z.object({
    phone: z.string(),
    email: z.string(),
    location: z.string(),
    serviceArea: z.string(),
  }),
  home: z.object({
    headline: z.string(),
    intro: z.string(),
    servicesTitle: z.string(),
    servicesIntro: z.string(),
    aboutTitle: z.string(),
    aboutText: z.string(),
    highlights: z.array(z.object({ title: z.string(), text: z.string() })).default([]),
  }),
  testimonials: z.array(z.object({ quote: z.string(), name: z.string() })).default([]),
});

const settings = settingsSchema.parse(rawSettings);

export const site = {
  name: 'Sandy Stoneworks',
  owner: 'Sandy Macdonald',
  description:
    'Sandy Stoneworks provides stonemasonry in Greater Victoria and Pender Island, BC: flagstone patios and pathways, stone walls, stairs, chimneys and masonry repairs.',
  ...settings.contact,
};

export const home = settings.home;
export const testimonials = settings.testimonials;

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];
