// src/data/posts.ts
// SAMPLE DATA. Replace with your real posts.
//
// Images (optional for now):
//   image    -> full image, path inside /public, e.g. 'images/gallery/poster-hari-guru.webp'
//   thumb    -> small card image (about 640x800). Falls back to `image` if omitted.
//   width/height -> size of the full image in pixels (prevents layout shift)
//   download -> optional full-resolution file offered as a download
// `eventSlug` links a post to an event WITHOUT duplicating anything.

export interface RawPost {
  slug: string;
  title: string;
  description: string[];
  author: string;
  date: string; // ISO with +07:00
  category: string; // slug from categories.ts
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

export const rawPosts: RawPost[] = [
  {
    slug: 'poster-hari-guru-2026',
    title: 'Hari Guru 2026 Poster',
    description: ['TODO: describe the idea, the type and the colors behind this poster.'],
    author: 'TODO Name',
    date: '2026-11-20T10:00:00+07:00',
    category: 'poster',
    tags: ['typography', 'event'],
    eventSlug: 'hari-guru-2026',
    published: true,
  },
  {
    slug: 'hari-guru-behind-the-scenes',
    title: 'Hari Guru: Behind the Scenes',
    description: ['TODO: a short note about the photos and the day.'],
    author: 'TODO Name',
    date: '2026-11-26T09:00:00+07:00',
    category: 'photography',
    tags: ['documentation', 'event'],
    eventSlug: 'hari-guru-2026',
    published: true,
  },
  {
    slug: 'poster-year-end-exhibition-2026',
    title: 'Year-End Exhibition Poster',
    description: ['TODO: describe the poster for the upcoming exhibition.'],
    author: 'TODO Name',
    date: '2026-11-15T10:00:00+07:00',
    category: 'poster',
    tags: ['typography', 'event'],
    eventSlug: 'year-end-design-exhibition-2026',
    published: true,
  },
  {
    slug: 'independence-poster-winner-2026',
    title: 'Independence Challenge: Winning Poster',
    description: ['TODO: the winning entry and what made it work.'],
    author: 'TODO Name',
    date: '2026-08-18T10:00:00+07:00',
    category: 'poster',
    tags: ['competition', 'typography'],
    eventSlug: 'independence-poster-challenge-2026',
    published: true,
  },
  {
    slug: 'dekavela-identity-system',
    title: 'Dekavela Identity System',
    description: ['TODO: the logo, color and type decisions behind our identity.'],
    author: 'TODO Name',
    date: '2026-09-05T10:00:00+07:00',
    category: 'branding',
    tags: ['logo', 'identity'],
    published: true,
  },
  {
    slug: 'campus-light-study',
    title: 'Campus Light Study',
    description: ['TODO: a photo series on morning light across the campus.'],
    author: 'TODO Name',
    date: '2026-10-02T10:00:00+07:00',
    category: 'photography',
    tags: ['documentation', 'street'],
    published: true,
  },
  {
    slug: 'editorial-zine-issue-01',
    title: 'Zine, Issue 01',
    description: ['TODO: the first printed zine from the department.'],
    author: 'TODO Name',
    date: '2026-07-10T10:00:00+07:00',
    category: 'editorial',
    tags: ['print', 'typography'],
    published: true,
  },
  {
    slug: 'design-jam-2025-winning-concept',
    title: 'Design Jam 2025: Winning Concept',
    description: ['TODO: the winning app concept from Design Jam.'],
    author: 'TODO Name',
    date: '2025-10-29T10:00:00+07:00',
    category: 'ui-ux',
    tags: ['competition', 'interface'],
    eventSlug: 'design-jam-2025',
    published: true,
  },
];