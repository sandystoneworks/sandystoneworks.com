import { z } from "astro/zod";
import rawSettings from "./settings.json";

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
  }),
  testimonials: z
    .array(z.object({ quote: z.string(), name: z.string() }))
    .default([]),
  newsletter: z
    .object({
      fromName: z.string().default("Sandy Stoneworks"),
      fromEmail: z.string().default("sandy@sandystoneworks.com"),
      replyTo: z.string().default("sandystoneworks@gmail.com"),
      testEmail: z.string().default(""),
      mailingAddress: z.string().default("Victoria, BC, Canada"),
    })
    .default({
      fromName: "Sandy Stoneworks",
      fromEmail: "sandy@sandystoneworks.com",
      replyTo: "sandystoneworks@gmail.com",
      testEmail: "",
      mailingAddress: "Victoria, BC, Canada",
    }),
});

const settings = settingsSchema.parse(rawSettings);

export const site = {
  name: "Sandy Stoneworks",
  owner: "Sandy Macdonald",
  description:
    "Sandy Stoneworks provides stonemasonry in Greater Victoria and Pender Island, BC: flagstone patios and pathways, stone walls, stairs, chimneys and masonry repairs.",
  ...settings.contact,
};

export const home = settings.home;
export const testimonials = settings.testimonials;
export const newsletter = settings.newsletter;

export const nav = [
  { href: "/", label: "Home" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];
