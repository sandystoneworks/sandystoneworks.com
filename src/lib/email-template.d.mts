import type { EmailStyleName } from "./email-styles";

export interface EmailNode {
  tag: string;
  attrs?: Record<string, string | number | undefined>;
  style?: EmailStyleName;
  className?: string;
  key?: string | number;
  keyPath?: string;
  focusable?: boolean;
  editorBody?: boolean;
  slot?: string;
  children?: Array<EmailNode | string | number | null | undefined>;
}

export interface EmailModel {
  mode: "broadcast" | "preview" | "cms";
  title: string;
  formattedDate: string;
  summary: string;
  wordmarkUrl: string;
  coverUrl?: string;
  projects?: Array<{
    key?: string | number;
    slug?: string;
    title: string;
    location?: string;
    summary: string;
    coverUrl?: string;
    url?: string;
  }>;
  gallery?: Array<{
    key?: string | number;
    index?: number;
    url: string;
    caption?: string;
    width?: number;
  }>;
  contact: {
    siteName: string;
    location: string;
    serviceArea: string;
    mailingAddress: string;
    phone: string;
  };
  homeUrl?: string;
  contactUrl?: string;
  contactLabel: string;
  portfolioUrl?: string;
  footerWebUrl?: string;
  galleryUrl?: string;
  previewWebUrl?: string;
  resendBroadcastsUrl?: string;
  unsubscribeHref?: string;
  unsubscribeLabel: string;
  widths?: {
    email?: number;
    inner?: number;
    projectImage?: number;
    wordmark?: number;
  };
}

export function buildEmail(model: EmailModel): EmailNode;
