// src/lib/config.ts
// Posts per gallery page. Kept small so you can see pagination with sample data.
// Raise to 12–24 once you have real content.
export const GALLERY_PAGE_SIZE = 6;

// The repository that holds the deploy workflow (used to show build progress).
export const GITHUB_REPO = 'Dekavela/Dekavela';

// ---------- Marketplace (Phase 9) ----------
export const PRODUCT_PAGE_SIZE = 8;

// Site-wide default for placing an order, used by products that have no contact of their own.
// Put the WhatsApp number here with the country code and no + or spaces, e.g. '6281234567890'.
// While `value` is empty, orders fall back to the organization email in src/lib/site.ts.
export const ORDER_CONTACT: { type: 'whatsapp' | 'instagram' | 'email' | 'link'; value: string } = {
  type: 'whatsapp',
  value: '', // TODO: your WhatsApp number
};

// The first message a buyer sends. Edit the wording here.
export const orderMessage = (name: string, link: string) =>
  `Hello Dekavela, I'm interested in "${name}". ${link}`;
// Indonesian alternative:
// `Halo Dekavela, saya tertarik dengan "${name}". ${link}`

// Moving gradient behind the home page hero. true = on, false = off.
export const HERO_GRADIENT = false;