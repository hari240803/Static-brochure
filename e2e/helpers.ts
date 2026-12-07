import type { Page, APIRequestContext } from '@playwright/test';

export const WORKER_URL = process.env.WORKER_URL ?? 'http://127.0.0.1:8787';
export const LOG_KEY = process.env.LOG_KEY ?? 'local-test-key';

/** Every page of the site with the exact <h1> it must show. */
export const PAGES: Array<{ path: string; h1: string; nav?: string }> = [
  { path: 'index.html', h1: 'Websites that bring in work, not just compliments', nav: 'Home' },
  { path: 'services.html', h1: 'Services', nav: 'Services' },
  { path: 'pricing.html', h1: 'Pricing', nav: 'Pricing' },
  { path: 'about.html', h1: 'About us', nav: 'About' },
  { path: 'contact.html', h1: 'Contact us', nav: 'Contact' },
  { path: 'thanks.html', h1: 'Thank you, your message has been sent' }
];

/** Collects console errors and uncaught page errors for the lifetime of the page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

export interface Submission {
  receivedAt: string;
  name: string;
  email: string;
  company: string;
  budget: string;
  message: string;
}

/** Reads the Worker's submission log (server-side truth for "was it really sent?"). */
export async function readLog(request: APIRequestContext): Promise<{ count: number; submissions: Submission[] }> {
  const res = await request.get(`${WORKER_URL}/log?key=${encodeURIComponent(LOG_KEY)}`);
  if (!res.ok()) throw new Error(`Worker log returned ${res.status()}`);
  return res.json();
}
