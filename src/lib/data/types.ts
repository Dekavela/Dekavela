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
  liveAt?: string; // when it first went live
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
  liveAt?: string; // when it first went live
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

export interface OrgMemberSnap {
  name: string;
  role: string;
  division?: string; // matches a division slug; missing = core board
  photo?: string;
  term: string;
}

export interface OrgSnapshot {
  fullName: string;
  school: string;
  department: string;
  founded: string;
  term: string; // the current term
  intro: string;
  vision: string;
  missions: string[];
  divisions: { slug: string; name: string; description: string }[];
  members: OrgMemberSnap[]; // every term
  history: { year: string; title: string; text: string }[];
}

export interface ContentSnapshot {
  generatedAt: string;
  stamp?: string; // fingerprint of the published content this build was made from
  categories: Category[];
  events: RawEvent[];
  posts: RawPost[];
  products: RawProduct[];
  organization?: OrgSnapshot | null; // missing = the organization tables do not exist yet
}