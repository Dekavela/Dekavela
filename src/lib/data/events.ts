// src/lib/data/events.ts
import { rawEvents } from './source';
import type { RawEvent } from './types';

export type EventStatus = 'upcoming' | 'ongoing' | 'completed';

export interface DkvEvent extends RawEvent {
  status: EventStatus;
  year: number;
}

function computeStatus(e: RawEvent, now: Date): EventStatus {
  const start = new Date(e.start);
  // No explicit end => the event ends at the end of its start day (Jakarta time).
  const end = new Date(e.end ?? `${e.start.slice(0, 10)}T23:59:59+07:00`);
  if (now < start) return 'upcoming';
  if (now <= end) return 'ongoing';
  return 'completed';
}

function build(): DkvEvent[] {
  const now = new Date();
  return rawEvents
    .filter((e) => e.published)
    .map((e) => ({
      ...e,
      status: computeStatus(e, now),
      year: Number(e.start.slice(0, 4)),
    }));
}

// Built once per site build, so every page sees the same data and the work is not repeated.
let cache: DkvEvent[] | null = null;
const load = () => (cache ??= build());

const byStartAsc = (a: DkvEvent, b: DkvEvent) =>
  new Date(a.start).getTime() - new Date(b.start).getTime();

export function getAllEvents(): DkvEvent[] {
  return [...load()].sort(byStartAsc);
}

export function getEventBySlug(slug: string): DkvEvent | undefined {
  return load().find((e) => e.slug === slug);
}

/** Ongoing first, then upcoming; soonest first. */
export function getActiveEvents(): DkvEvent[] {
  return load()
    .filter((e) => e.status !== 'completed')
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'ongoing' ? -1 : 1;
      return byStartAsc(a, b);
    });
}

/** Completed events, newest first. */
export function getCompletedEvents(): DkvEvent[] {
  return load()
    .filter((e) => e.status === 'completed')
    .sort((a, b) => byStartAsc(b, a));
}

export function getRecentCompleted(limit = 3): DkvEvent[] {
  return getCompletedEvents().slice(0, limit);
}

/** Archive years (years that have completed events), newest first, with counts. */
export function getArchiveYears(): { year: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const e of getCompletedEvents()) {
    counts.set(e.year, (counts.get(e.year) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);
}

export function getCompletedByYear(year: number): DkvEvent[] {
  return getCompletedEvents().filter((e) => e.year === year);
}