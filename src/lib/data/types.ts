// src/lib/data/types.ts
export interface ScheduleItem {
  time: string;
  title: string;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
}

export interface RawEvent {
  slug: string;
  title: string;
  summary: string;
  description: string[];
  start: string;
  end?: string;
  location: string;
  cover?: string;
  schedule?: ScheduleItem[];
  organizers?: string[];
  published: boolean;
}

export interface RawPost {
  slug: string;
  title: string;
  description: string[];
  author: string;
  date: string;
  category: string;
  tags: string[];
  image?: string;
  thumb?: string;
  width?: number;
  height?: number;
  alt?: string;
  download?: string;
  eventSlug?: string;
  published: boolean;
}

export interface RawProduct {
  slug: string;
  name: string;
  description: string[];
  priceIdr?: number; // missing = "ask for price"
  category: string;
  availability: 'available' | 'preorder' | 'sold_out';
  images: string[]; // display versions; the first is the main picture
  thumbs: string[]; // same order as images
  contactType?: 'whatsapp' | 'instagram' | 'email' | 'link';
  contactValue?: string;
  featured: boolean;
  date: string;
}

export interface ContentSnapshot {
  generatedAt: string;
  categories: Category[];
  events: RawEvent[];
  posts: RawPost[];
  products: RawProduct[];
}