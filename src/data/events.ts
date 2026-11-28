// src/data/events.ts
// SAMPLE DATA. Replace with your real events.
// Later (Phase 5+) this file is replaced by Supabase; pages won't change.
//
// Date rules:
//  - Always write dates as ISO strings WITH the Jakarta offset: +07:00
//  - `end` is optional. If omitted, the event ends at the end of its start day.
//  - Status (upcoming/ongoing/completed) is computed automatically.

export interface ScheduleItem {
  time: string;
  title: string;
}

export interface RawEvent {
  slug: string;            // used in the URL: /events/<slug>/
  title: string;
  summary: string;         // one sentence, used on cards and in search previews
  description: string[];   // paragraphs
  start: string;
  end?: string;
  location: string;
  cover?: string;          // path inside /public, e.g. 'images/events/hari-guru.webp'
  schedule?: ScheduleItem[];
  organizers?: string[];
  published: boolean;      // false = hidden from the site
}

export const rawEvents: RawEvent[] = [
  {
    slug: 'year-end-design-exhibition-2026',
    title: 'Year-End Design Exhibition',
    summary: 'A showcase of the best student work from the year.',
    description: [
      'TODO: describe the exhibition. What will visitors see, and who is it for?',
      'TODO: add practical details such as entry, dress code or what to bring.',
    ],
    start: '2026-12-19T09:00:00+07:00',
    end: '2026-12-19T16:00:00+07:00',
    location: 'School Hall',
    schedule: [
      { time: '09:00', title: 'Doors open' },
      { time: '10:00', title: 'Opening remarks' },
      { time: '13:00', title: 'Artist talk' },
      { time: '16:00', title: 'Closing' },
    ],
    organizers: ['Event Division', 'Creative Division'],
    published: true,
  },
  {
    slug: 'poster-workshop-2027',
    title: 'Poster Design Workshop',
    summary: 'A hands-on session on layout, type and visual hierarchy.',
    description: ['TODO: describe the workshop.'],
    start: '2027-02-06T13:00:00+07:00',
    location: 'DKV Studio',
    organizers: ['Creative Division'],
    published: true,
  },
  {
    slug: 'hari-guru-2026',
    title: 'Hari Guru 2026',
    summary: 'Our creative tribute to teachers on National Teachers’ Day.',
    description: [
      'TODO: describe what the organization did for Hari Guru.',
      'TODO: mention the posters, performances or activities.',
    ],
    start: '2026-11-25T07:30:00+07:00',
    end: '2026-11-25T12:00:00+07:00',
    location: 'School Courtyard',
    organizers: ['Event Division', 'Documentation Division'],
    published: true,
  },
  {
    slug: 'independence-poster-challenge-2026',
    title: 'Independence Poster Challenge',
    summary: 'A department-wide poster competition for 17 August.',
    description: ['TODO: describe the challenge and the winners.'],
    start: '2026-08-14T08:00:00+07:00',
    end: '2026-08-17T15:00:00+07:00',
    location: 'DKV Studio',
    organizers: ['Creative Division'],
    published: true,
  },
  {
    slug: 'design-jam-2025',
    title: 'Design Jam 2025',
    summary: 'A one-day sprint where teams answered a single design brief.',
    description: ['TODO: describe the Design Jam.'],
    start: '2025-10-28T09:00:00+07:00',
    end: '2025-10-28T17:00:00+07:00',
    location: 'Computer Lab 2',
    organizers: ['Event Division'],
    published: true,
  },
];