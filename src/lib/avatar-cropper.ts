// src/lib/avatar-cropper.ts
// Opens the photo editor and resolves with the finished square image, or null if cancelled.
// This only prepares the picture. The database and storage rules still decide what may be saved.

const OUT = 256;          // size of the saved photo in pixels (square)
const SRC_MAX = 2048;     // big photos are shrunk to this first, so dragging stays smooth
const MAX_ZOOM = 6;       // how far you can zoom in (6 = six times the minimum)
const CROP_FRAC = 0.8;    // crop square as a share of the stage. Must match `.frame { inset: 10% }` in AvatarCropper.astro

export async function cropAvatar(file: File): Promise<Blob | null> {
  if (!file.type.startsWith('image/')) throw new Error('not_image');
  if (file.size > 10 * 1024 * 1024) throw new Error('too_large');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('unsupported');
  }

  const k = Math.min(1, SRC_MAX / Math.max(bitmap.width, bitmap.height));
  const src = document.createElement('canvas');
  src.width = Math.max(1, Math.round(bitmap.width * k));
  src.height = Math.max(1, Math.round(bitmap.height * k));
  const ctx = src.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('unsupported');
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, src.width, src.height);
  bitmap.close();

  return openEditor(src);
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, q));

function openEditor(src: HTMLCanvasElement): Promise<Blob | null> {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = $<HTMLDialogElement>('crop-dialog');
  const stage = $('crop-stage');
  const canvas = $<HTMLCanvasElement>('crop-canvas');
  const preview = $<HTMLCanvasElement>('crop-preview');
  const zoom = $<HTMLInputElement>('crop-zoom');
  const angle = $<HTMLInputElement>('crop-angle');
  const angleOut = $('crop-angle-out');
  const applyBtn = $<HTMLButtonElement>('crop-apply');

  const W = src.width;
  const H = src.height;
  const base = 1 / Math.min(W, H); // scale at which the photo exactly covers the crop square

  // Everything is measured in "crop units": the crop square is 1 x 1.
  let quarter = 0;  // 90° turns
  let fine = 0;     // straighten slider, degrees
  let flip = false;
  let s = base;     // crop units per source pixel
  let ox = 0;       // where the photo's centre sits, relative to the crop centre
  let oy = 0;

  const theta = () => ((quarter * 90 + fine) * Math.PI) / 180;

  /** How small the photo may get while still covering the whole crop square at this rotation. */
  function geom() {
    const t = theta();
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const pts = ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).map(
      ([x, y]) => [x * c + y * sn, -x * sn + y * c] as const
    );
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    return { c, sn, minX, maxX, minY, maxY, minS: Math.max((maxX - minX) / W, (maxY - minY) / H) };
  }

  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

  /** Keeps the crop square fully inside the photo, so there are never empty corners. */
  function constrain() {
    const g = geom();
    s = clamp(s, g.minS, Math.max(g.minS, base * MAX_ZOOM));
    const hw = (W * s) / 2;
    const hh = (H * s) / 2;
    let lx = ox * g.c + oy * g.sn;
    let ly = -ox * g.sn + oy * g.c;
    lx = clamp(lx, g.maxX - hw, g.minX + hw);
    ly = clamp(ly, g.maxY - hh, g.minY + hh);
    ox = lx * g.c - ly * g.sn;
    oy = lx * g.sn + ly * g.c;
    return g;
  }

  function draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, unit: number) {
    ctx.save();
    ctx.translate(cx + ox * unit, cy + oy * unit);
    ctx.rotate(theta());
    ctx.scale(flip ? -s * unit : s * unit, s * unit);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, -W / 2, -H / 2);
    ctx.restore();
  }

  function render() {
    const V = stage.clientWidth;
    if (!V) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const px = Math.round(V * dpr);
    if (canvas.width !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, V, V);
      draw(ctx, V / 2, V / 2, V * CROP_FRAC);
    }

    const pctx = preview.getContext('2d');
    if (pctx) {
      const size = preview.width;
      pctx.fillStyle = '#fff';
      pctx.fillRect(0, 0, size, size);
      draw(pctx, size / 2, size / 2, size);
    }
  }

  function sync() {
    const g = constrain();
    zoom.min = String(g.minS / base);
    zoom.max = String(MAX_ZOOM);
    zoom.value = String(s / base);
    angle.value = String(fine);
    angleOut.textContent = `${Math.round(fine * 2) / 2}°`;
    render();
  }

  return new Promise<Blob | null>((resolve, reject) => {
    const ac = new AbortController();
    const { signal } = ac;
    const ro = new ResizeObserver(() => render());
    let finished = false;

    const finish = (result: Blob | null | Error) => {
      if (finished) return;
      finished = true;
      ac.abort();
      ro.disconnect();
      if (dialog.open) dialog.close();
      if (result instanceof Error) reject(result);
      else resolve(result);
    };

    // ----- Dragging and pinching -----
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    stage.addEventListener('pointerdown', (ev) => {
      stage.setPointerCapture(ev.pointerId);
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 2) pinch = spread();
    }, { signal });

    stage.addEventListener('pointermove', (ev) => {
      const prev = pointers.get(ev.pointerId);
      if (!prev) return;
      const cur = { x: ev.clientX, y: ev.clientY };
      pointers.set(ev.pointerId, cur);
      const S = stage.clientWidth * CROP_FRAC;
      if (pointers.size === 1) {
        ox += (cur.x - prev.x) / S;
        oy += (cur.y - prev.y) / S;
      } else if (pointers.size === 2) {
        const d = spread();
        if (pinch > 0) s *= d / pinch;
        pinch = d;
      }
      sync();
    }, { signal });

    const release = (ev: PointerEvent) => {
      pointers.delete(ev.pointerId);
      pinch = 0;
    };
    stage.addEventListener('pointerup', release, { signal });
    stage.addEventListener('pointercancel', release, { signal });

    stage.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      s *= Math.exp(-ev.deltaY * 0.0015);
      sync();
    }, { signal, passive: false });

    // Keyboard: arrows move, + and - zoom.
    stage.addEventListener('keydown', (ev) => {
      const step = ev.shiftKey ? 0.1 : 0.02;
      switch (ev.key) {
        case 'ArrowLeft': ox -= step; break;
        case 'ArrowRight': ox += step; break;
        case 'ArrowUp': oy -= step; break;
        case 'ArrowDown': oy += step; break;
        case '+': case '=': s *= 1.05; break;
        case '-': case '_': s /= 1.05; break;
        default: return;
      }
      ev.preventDefault();
      sync();
    }, { signal });

    // ----- Controls -----
    zoom.addEventListener('input', () => {
      s = Number(zoom.value) * base;
      sync();
    }, { signal });
    angle.addEventListener('input', () => {
      fine = Number(angle.value);
      sync();
    }, { signal });

    $('crop-rot-left').addEventListener('click', () => { quarter -= 1; sync(); }, { signal });
    $('crop-rot-right').addEventListener('click', () => { quarter += 1; sync(); }, { signal });
    $('crop-flip').addEventListener('click', () => { flip = !flip; sync(); }, { signal });
    $('crop-reset').addEventListener('click', () => {
      quarter = 0; fine = 0; flip = false; s = base; ox = 0; oy = 0;
      sync();
    }, { signal });

    $('crop-cancel').addEventListener('click', () => finish(null), { signal });
    dialog.addEventListener('close', () => finish(null), { signal }); // Escape key

    applyBtn.addEventListener('click', async () => {
      applyBtn.disabled = true;
      try {
        const out = document.createElement('canvas');
        out.width = OUT;
        out.height = OUT;
        const ctx = out.getContext('2d');
        if (!ctx) return finish(new Error('unsupported'));
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, OUT, OUT);
        draw(ctx, OUT / 2, OUT / 2, OUT);

        let blob = await toBlob(out, 'image/webp', 0.85);
        if (!blob || blob.type !== 'image/webp') blob = await toBlob(out, 'image/jpeg', 0.88); // older Safari
        finish(blob ?? new Error('unsupported'));
      } finally {
        applyBtn.disabled = false;
      }
    }, { signal });

    // ----- Open -----
    dialog.showModal();
    ro.observe(stage);
    sync();
  });
}