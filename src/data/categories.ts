// src/data/categories.ts
export interface Category {
  slug: string;
  name: string;
  description: string;
}

export const categories: Category[] = [
  { slug: 'poster', name: 'Poster', description: 'Posters and printed graphics for events and campaigns.' },
  { slug: 'photography', name: 'Photography', description: 'Photo documentation and photographic studies.' },
  { slug: 'illustration', name: 'Illustration', description: 'Hand-drawn and digital illustration.' },
  { slug: 'branding', name: 'Branding', description: 'Identities, logos and visual systems.' },
  { slug: 'motion', name: 'Motion', description: 'Animation and motion graphics.' },
  { slug: 'editorial', name: 'Editorial', description: 'Layouts for print and digital publications.' },
  { slug: 'ui-ux', name: 'UI/UX', description: 'Interface and experience design.' },
];