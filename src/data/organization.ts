// src/data/organization.ts
// All organization content lives here. Edit text here, not in the pages.
// Later (Phase 8) this moves to Supabase and pages keep the same shape.

export interface Division {
  slug: string;
  name: string;
  description: string;
}

export interface Member {
  name: string;
  role: string;
  division?: string; // matches a Division slug; omit for the core board
}

export interface Milestone {
  year: string;
  title: string;
  text: string;
}

export const organization = {
  name: 'Dekavela',
  fullName: 'TODO: full official name of the organization',
  school: 'TODO: school name',
  department: 'Desain Komunikasi Visual',
  founded: 'TODO: year',
  term: 'TODO: e.g. 2026/2027',

  intro:
    'TODO: two or three sentences introducing the organization: who you are, what you do, and who you do it for.',

  vision:
    'TODO: the organization vision statement, one or two sentences.',

  missions: [
    'TODO: first mission statement.',
    'TODO: second mission statement.',
    'TODO: third mission statement.',
  ],

  history: [
    {
      year: 'TODO',
      title: 'The beginning',
      text: 'TODO: how the organization started.',
    },
    {
      year: 'TODO',
      title: 'A milestone',
      text: 'TODO: a notable event or achievement.',
    },
    {
      year: '2026',
      title: 'The digital platform',
      text: 'The organization launches its own website to archive its work for future generations.',
    },
  ] as Milestone[],

  divisions: [
    {
      slug: 'creative',
      name: 'Creative',
      description: 'TODO: what this division does.',
    },
    {
      slug: 'documentation',
      name: 'Documentation',
      description: 'TODO: what this division does.',
    },
    {
      slug: 'event',
      name: 'Event',
      description: 'TODO: what this division does.',
    },
    {
      slug: 'public-relations',
      name: 'Public Relations',
      description: 'TODO: what this division does.',
    },
  ] as Division[],

  members: [
    { name: 'TODO Name', role: 'Chairperson' },
    { name: 'TODO Name', role: 'Vice Chairperson' },
    { name: 'TODO Name', role: 'Secretary' },
    { name: 'TODO Name', role: 'Treasurer' },
    { name: 'TODO Name', role: 'Head of Creative', division: 'creative' },
    { name: 'TODO Name', role: 'Head of Documentation', division: 'documentation' },
    { name: 'TODO Name', role: 'Head of Event', division: 'event' },
    { name: 'TODO Name', role: 'Head of Public Relations', division: 'public-relations' },
  ] as Member[],
};