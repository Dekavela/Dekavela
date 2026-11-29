// src/lib/contact.ts
// Builds the "order" link for a product. Runs at build time.
// Values are re-checked here, so a bad value can never become a dangerous link.
import { ORDER_CONTACT, orderMessage } from './config';
import { site } from './site';
import type { RawProduct } from './data/types';

export interface OrderAction {
  href: string;
  label: string;
  external: boolean;
}

type ContactType = 'whatsapp' | 'instagram' | 'email' | 'link';
interface Contact {
  type: ContactType;
  value: string;
}

const VALID: Record<ContactType, RegExp> = {
  whatsapp: /^[1-9][0-9]{7,14}$/,
  instagram: /^[A-Za-z0-9._]{1,30}$/,
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  link: /^https:\/\/\S+$/,
};

const isValid = (c: Contact) => VALID[c.type].test(c.value);

export function orderAction(
  product: Pick<RawProduct, 'name' | 'availability' | 'contactType' | 'contactValue'>,
  pageUrl: string
): OrderAction {
  const own: Contact | null =
    product.contactType && product.contactValue
      ? { type: product.contactType, value: product.contactValue }
      : null;

  let contact: Contact | null = own ?? (ORDER_CONTACT.value ? ORDER_CONTACT : null);
  if (contact && !isValid(contact)) contact = null;

  const verb = product.availability === 'preorder' ? 'Pre-order' : 'Order';
  const text = orderMessage(product.name, pageUrl);
  const subject = encodeURIComponent(`${verb}: ${product.name}`);

  switch (contact?.type) {
    case 'whatsapp':
      return {
        href: `https://wa.me/${contact.value}?text=${encodeURIComponent(text)}`,
        label: `${verb} via WhatsApp`,
        external: true,
      };
    case 'instagram':
      // Instagram cannot pre-fill a message, so this opens a chat with the account.
      return { href: `https://ig.me/m/${contact.value}`, label: 'Message on Instagram', external: true };
    case 'email':
      return {
        href: `mailto:${contact.value}?subject=${subject}&body=${encodeURIComponent(text)}`,
        label: `${verb} by email`,
        external: false,
      };
    case 'link':
      return { href: contact.value, label: verb, external: true };
    default:
      // Nothing configured: fall back to the organization email so the button is never dead.
      return {
        href: `mailto:${site.email}?subject=${subject}&body=${encodeURIComponent(text)}`,
        label: `${verb} by email`,
        external: false,
      };
  }
}