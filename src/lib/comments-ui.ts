// src/lib/comments-ui.ts
// Draws the comment section. Loaded only when the section is about to be seen.
// Everything shown from users goes through textContent, never innerHTML.
import { getSession } from './auth';
import { getMyAccess, can } from './access';
import { fetchComments, postComment, removeComment, commentError, type CommentRow, type TargetKind } from './comments';
import { timeAgo } from './notifications';
import { url } from './url';

const PAGE = 10;
const MAX = 500;

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

const fullTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone: 'Asia/Jakarta',
  }) + ' WIB';

function avatar(c: CommentRow): HTMLElement {
  const el = document.createElement('span');
  el.className = 'c-av';
  el.setAttribute('aria-hidden', 'true');
  if (c.avatar) {
    const img = document.createElement('img');
    img.src = c.avatar;
    img.alt = '';
    img.width = 40;
    img.height = 40;
    img.loading = 'lazy';
    img.decoding = 'async';
    el.append(img);
  } else {
    el.textContent = initialsOf(c.name ?? '?');
  }
  return el;
}

export async function init(root: HTMLElement) {
  const kind = root.dataset.kind as TargetKind;
  const slug = root.dataset.slug ?? '';
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;

  const form = q<HTMLFormElement>('[data-c-compose]');
  const input = q<HTMLTextAreaElement>('[data-c-input]');
  const counter = q('[data-c-counter]');
  const submit = q<HTMLButtonElement>('[data-c-submit]');
  const signin = q('[data-c-signin]');
  const msg = q('[data-c-msg]');
  const list = q<HTMLOListElement>('[data-c-list]');
  const empty = q('[data-c-empty]');
  const countEl = q('[data-c-count]');
  const moreBtn = q<HTMLButtonElement>('[data-c-more]');

  let total = 0;
  let cursor: string | null = null;
  let moderator = false;
  let sending = false;

  const syncCount = () => {
    countEl.textContent = total > 0 ? `(${total})` : '';
    empty.hidden = list.children.length > 0;
  };

  function makeItem(c: CommentRow): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'c-item';

    const main = document.createElement('div');
    main.className = 'c-main';

    const head = document.createElement('div');
    head.className = 'c-head';
    const name = document.createElement('strong');
    name.className = 'c-name';
    name.textContent = c.name ?? 'Someone';
    const time = document.createElement('time');
    time.className = 'c-time';
    time.dateTime = c.at;
    time.title = fullTime(c.at);
    time.textContent = timeAgo(c.at);
    head.append(name, time);

    if (c.mine || moderator) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'c-del';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        if (!confirm(c.mine ? 'Delete your comment?' : 'Delete this comment? It is removed for everyone.')) return;
        del.disabled = true;
        try {
          await removeComment(c.id);
          li.remove();
          total = Math.max(0, total - 1);
          msg.textContent = '';
          syncCount();
        } catch (err) {
          del.disabled = false;
          msg.textContent = commentError(err);
        }
      });
      head.append(del);
    }

    const body = document.createElement('p');
    body.className = 'c-text';
    body.textContent = c.body;

    main.append(head, body);
    li.append(avatar(c), main);
    return li;
  }

  async function loadPage() {
    moreBtn.disabled = true;
    try {
      const { rows, total: t } = await fetchComments(kind, slug, cursor, PAGE);
      total = t;
      list.append(...rows.map(makeItem));
      if (rows.length > 0) cursor = rows[rows.length - 1].at;
      moreBtn.hidden = rows.length < PAGE;
      msg.textContent = '';
    } catch {
      msg.textContent = 'Comments are unavailable right now.';
    }
    moreBtn.disabled = false;
    syncCount();
  }

  // ----- Who is here? -----
  const session = await getSession();
  if (session) {
    form.hidden = false;
    const access = await getMyAccess().catch(() => null);
    moderator = can(access, 'comments.moderate');
  } else {
    signin.hidden = false;
  }

  // ----- Writing -----
  const syncInput = () => {
    counter.textContent = `${input.value.length}/${MAX}`;
    submit.disabled = sending || input.value.trim().length === 0;
  };
  input.addEventListener('input', syncInput);
  input.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') form.requestSubmit();
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = input.value.trim();
    if (!body || sending) return;
    sending = true;
    syncInput();
    msg.textContent = 'Posting…';
    try {
      const row = await postComment(kind, slug, body);
      list.prepend(makeItem(row));
      total += 1;
      input.value = '';
      msg.textContent = '';
    } catch (err) {
      msg.textContent = commentError(err);
    }
    sending = false;
    syncInput();
    syncCount();
  });

  moreBtn.addEventListener('click', loadPage);

  syncInput();
  await loadPage();
}