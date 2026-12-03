// src/data/organization.ts
// The About page content. It comes from the database (Dashboard → Organization) through the
// build snapshot. The values in `fallback` are used only while the database has no organization
// tables yet, and then they are the only source. Edit the content in the dashboard, not here.
import { rawOrganization } from '../lib/data/source';

export interface Division {
  slug: string;
  name: string;
  description: string;
}

export interface Member {
  name: string;
  role: string;
  division?: string; // matches a Division slug; omit for the core board
  photo?: string;
}

export interface Milestone {
  year: string;
  title: string;
  text: string;
}

export interface PastTerm {
  term: string;
  members: Member[];
}

const fallback = {
  name: 'Dekavela',
  fullName: 'Dekavela',
  school: 'SMKN 7 Malang',
  department: 'Desain Komunikasi Visual',
  founded: '20th November 2026',
  term: '2026/2027',

  intro:
    'lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',

  vision: 'visi dekavela...',

  missions: ['misi dekavela...', 'misi dekavela...', 'misi dekavela...'],

  history: [
    { year: '2026', title: 'The beginning', text: 'The organization is founded.' },
    { year: '2026', title: 'A milestone', text: 'A notable event or achievement occurs.' },
  ] as Milestone[],

  divisions: [
    { slug: 'core', name: 'Core Board', description: 'The core board of the organization, responsible for overall management and decision-making.' },
    { slug: 'development', name: 'Development', description: 'TODO: what this division does.' },
    { slug: 'creative', name: 'Creative', description: 'TODO: what this division does.' },
    { slug: 'documentation', name: 'Documentation', description: 'TODO: what this division does.' },
    { slug: 'event', name: 'Event', description: 'TODO: what this division does.' },
    { slug: 'public-relations', name: 'Public Relations', description: 'TODO: what this division does.' },
  ] as Division[],

  members: [
    { name: 'Pak Stevanus', role: 'Advisor' },
    { name: 'Pak Rokib', role: 'Advisor' },
    { name: 'Nukman', role: 'Web Developer', division: 'development' },
    { name: 'Ridwan 1', role: 'Illustrator', division: 'creative' },
    { name: 'Ridwan 2', role: 'Photography/Design Graphic', division: 'creative' },
  ] as Member[],

  pastTerms: [] as PastTerm[],
};

function build(): typeof fallback {
  const o = rawOrganization;
  if (!o) return fallback;

  const toMember = (m: (typeof o.members)[number]): Member => ({
    name: m.name,
    role: m.role,
    division: m.division,
    photo: m.photo,
  });

  const past = new Map<string, Member[]>();
  for (const m of o.members) {
    if (m.term === o.term) continue;
    past.set(m.term, [...(past.get(m.term) ?? []), toMember(m)]);
  }

  return {
    name: 'Dekavela',
    fullName: o.fullName,
    school: o.school,
    department: o.department,
    founded: o.founded,
    term: o.term,
    intro: o.intro,
    vision: o.vision,
    missions: o.missions,
    history: o.history,
    divisions: o.divisions,
    members: o.members.filter((m) => m.term === o.term).map(toMember),
    pastTerms: [...past.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([term, members]) => ({ term, members })),
  };
}

export const organization = build();