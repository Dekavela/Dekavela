// src/lib/auth.ts
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase/client';
import { url } from './url';

export const authAvailable = supabase !== null;
export const MIN_PASSWORD = 8;

/** Full address of one of our pages. Emails need absolute links. Browser only. */
export const pageUrl = (path: string) => new URL(url(path), location.origin).href;

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function redirectIfSignedIn(to = 'account/') {
  if (await getSession()) location.replace(url(to));
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

export function showMessage(el: HTMLElement, text: string, kind: 'error' | 'ok' | '' = '') {
  el.textContent = text;
  el.className = `form-msg ${kind}`.trim();
}

/** Turns Supabase error codes into plain language. Never shows raw error text. */
export function friendlyError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  switch (code) {
    case 'invalid_credentials':
      return 'Incorrect email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email first. Check your inbox.';
    case 'weak_password':
      return `Choose a stronger password (at least ${MIN_PASSWORD} characters).`;
    case 'same_password':
      return 'Your new password must be different from the old one.';
    case 'email_address_invalid':
      return 'That email address is not valid.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'email_address_not_authorized':
      return 'Email sending is still in test mode, so we cannot email this address yet.';
    default:
      return 'Something went wrong. Please try again.';
  }
}