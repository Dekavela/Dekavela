// src/lib/review.ts
// Shared by the three editor pages, the review queue, the content list and the dashboard.
// This only decides what the interface SHOWS. The database enforces who may submit,
// approve, schedule and publish, and it sets the timers itself.

export type Status = 'draft' | 'pending' | 'scheduled' | 'published';

export const statusLabel = (s: string) =>
  s === 'published' ? 'Published' : s === 'pending' ? 'In review' : s === 'scheduled' ? 'Scheduled' : 'Draft';

/** "in 14 min", "in 1 min" or "any moment now". */
export function untilText(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = Math.ceil((Date.parse(iso) - Date.now()) / 60000);
  if (m <= 0) return 'any moment now';
  return m === 1 ? 'in 1 min' : `in ${m} min`;
}

const whenFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Jakarta',
});

/** "25 Nov 2026, 09:00 WIB" */
export const whenText = (iso: string) => `${whenFmt.format(new Date(iso))} WIB`;

// The form works in Jakarta time; the database stores UTC.
export const scheduleToInput = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
export const scheduleFromInput = (value: string) => new Date(`${value}:00+07:00`).toISOString();

export interface ReviewButtons {
  save: HTMLButtonElement;
  submit: HTMLButtonElement;
  publish: HTMLButtonElement;
  unpublish: HTMLButtonElement;
  sendBack: HTMLButtonElement;
  withdraw: HTMLButtonElement;
  schedule: HTMLButtonElement;
  cancelSchedule: HTMLButtonElement;
}

/** Shows the right buttons for the item's status and the person's permission. */
export function applyReviewButtons(b: ReviewButtons, status: Status | null, canPublish: boolean) {
  const s: Status = status ?? 'draft';

  b.save.textContent = s === 'draft' ? 'Save draft' : 'Save changes';
  b.save.dataset.target = s;                       // saving keeps the current status

  b.submit.hidden = !(s === 'draft' && !canPublish);
  b.publish.hidden = !(canPublish && s !== 'published');
  b.publish.textContent = s === 'pending' ? 'Approve & publish' : s === 'scheduled' ? 'Publish now' : 'Publish';
  b.sendBack.hidden = !(canPublish && s === 'pending');
  b.withdraw.hidden = !(!canPublish && s === 'pending');
  b.unpublish.hidden = !(canPublish && s === 'published');
  b.schedule.hidden = !(canPublish && (s === 'draft' || s === 'pending'));
  b.cancelSchedule.hidden = !(canPublish && s === 'scheduled');
}

/** The sentence shown above the buttons. */
export function reviewInfo(
  row: {
    status: string;
    auto_publish_at?: string | null;
    scheduled_at?: string | null;
    review_note?: string | null;
  } | null,
  canPublish: boolean
): string {
  if (!row) return '';
  if (row.status === 'scheduled' && row.scheduled_at) {
    return `Scheduled. It goes live automatically on ${whenText(row.scheduled_at)}.`;
  }
  if (row.status === 'pending') {
    if (row.auto_publish_at) {
      return canPublish
        ? `Waiting for your review. It publishes automatically ${untilText(row.auto_publish_at)} if nobody acts.`
        : `Waiting for review. If no admin reviews it, it publishes automatically ${untilText(row.auto_publish_at)}.`;
    }
    return canPublish ? 'Waiting for your approval.' : 'Waiting for an admin to approve it.';
  }
  if (row.status === 'draft' && row.review_note) return `Sent back by an admin: “${row.review_note}”`;
  return '';
}

export function savedMessage(target: Status, sentBack = false, scheduledAt?: string | null): string {
  if (target === 'published') return 'Saved and published. It appears on the site after the next rebuild.';
  if (target === 'pending') return 'Saved. It is now waiting for review.';
  if (target === 'scheduled') {
    return scheduledAt
      ? `Scheduled. It goes live on ${whenText(scheduledAt)}, and the website updates within about 15 minutes after that.`
      : 'Scheduled.';
  }
  return sentBack ? 'Sent back as a draft.' : 'Saved as a draft.';
}