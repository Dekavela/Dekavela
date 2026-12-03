// src/lib/admin-menu.ts
// The admin links, used by the desktop menu (AdminNav) and the phone quick-actions sheet.
// `perm` is the permission needed to SEE a link ('' = every staff member).
// It only decides what is shown; the database still enforces what people may do.

export interface AdminLink {
  label: string;
  href: string;
  perm: string;
}

export const adminSections: AdminLink[] = [
  { label: 'Dashboard', href: 'admin/', perm: '' },
  { label: 'Review', href: 'admin/review/', perm: '' },
  { label: 'All content', href: 'admin/content/', perm: '' },
  { label: 'Comments', href: 'admin/comments/', perm: 'comments.moderate' },
  { label: 'Posts', href: 'admin/posts/', perm: 'posts.edit' },
  { label: 'Events', href: 'admin/events/', perm: 'events.edit' },
  { label: 'Marketplace', href: 'admin/products/', perm: 'products.edit' },
  { label: 'Media', href: 'admin/media/', perm: 'media.manage' },
  { label: 'Categories', href: 'admin/categories/', perm: 'categories.manage' },
  { label: 'Organization', href: 'admin/organization/', perm: 'org.manage' },
  { label: 'Users', href: 'admin/users/', perm: 'users.view' },
  { label: 'Activity', href: 'admin/activity/', perm: 'audit.view' },
  { label: 'Help', href: 'admin/help/', perm: '' },
];

export const adminCreate: AdminLink[] = [
  { label: 'New post', href: 'admin/posts/edit/', perm: 'posts.create' },
  { label: 'New event', href: 'admin/events/edit/', perm: 'events.create' },
  { label: 'New product', href: 'admin/products/edit/', perm: 'products.create' },
];