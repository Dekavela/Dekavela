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
  fullName: 'Dekavela',
  school: 'SMKN 7 Malang',
  department: 'Desain Komunikasi Visual',
  founded: '20th November 2026',
  term: '2026/2027',

  intro:
    'lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',

  vision:
    'visi dekavela...',

  missions: [
    'misi dekavela...',
    'misi dekavela...',
    'misi dekavela...',
  ],

  history: [
    {
      year: '2026',
      title: 'The beginning',
      text: 'The organization is founded.',
    },
    {
      year: '2026',
      title: 'A milestone',
      text: 'A notable event or achievement occurs.'
    },
  ] as Milestone[],

  divisions: [
    {
      slug: 'core',
      name: 'Core Board',
      description: 'The core board of the organization, responsible for overall management and decision-making.',
    },
    {
      slug: 'development',
      name: 'Development',
      description: 'TODO: what this division does.',
    },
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
    { name: 'Pak Stevanus', role: 'Advisor' },
    { name: 'Pak Rokib', role: 'Advisor' },
    { name: 'Nukman', role: 'Web Developer', division: 'development' },
    { name: 'Ridwan 1', role: 'Illustrator', division: 'creative' },
    { name: 'Ridwan 2', role: 'Photography/Design Graphic', division: 'creative' },
  ] as Member[],
};