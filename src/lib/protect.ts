// src/lib/protect.ts
// Discourages casual copying: right-click menu, text selection, dragging images, copy shortcuts.
// This is a deterrent only. See the notes in the chat. Form fields always keep working,
// and the /admin/ pages are left alone so staff can copy emails and text.

const root = document.documentElement;

if (root.classList.contains('protect')) {
  // Form fields and anything marked data-allow-select stay normal.
  const allowed = (t: EventTarget | null) =>
    t instanceof Element &&
    !!t.closest('input, textarea, select, [contenteditable="true"], [data-allow-select]');

  const block = (ev: Event) => {
    if (!allowed(ev.target)) ev.preventDefault();
  };

  document.addEventListener('contextmenu', block);  // right click / long-press menu
  document.addEventListener('dragstart', block);    // dragging images and links
  document.addEventListener('selectstart', block);  // click-and-drag selection
  document.addEventListener('copy', (ev) => {
    if (!allowed(ev.target) && !allowed(document.activeElement)) ev.preventDefault();
  });
  document.addEventListener('cut', (ev) => {
    if (!allowed(ev.target) && !allowed(document.activeElement)) ev.preventDefault();
  });

  // Select all, copy, cut, save page, view source.
  document.addEventListener('keydown', (ev) => {
    if (!(ev.ctrlKey || ev.metaKey)) return;
    if (allowed(ev.target)) return;
    if (['a', 'c', 'x', 's', 'u'].includes(ev.key.toLowerCase())) ev.preventDefault();
  });
}