import { test, expect, type Page } from '@playwright/test';
import { readLog, WORKER_URL, trackErrors } from './helpers';

async function fillValid(page: Page, email: string) {
  await page.getByLabel('Your name').fill('Test Person');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Company (optional)').fill('Playwright Ltd');
  await page.getByLabel('Budget').selectOption({ label: '€5,000 to €15,000' });
  await page.getByLabel('Tell us about your project').fill('We need a new website for our physiotherapy clinic.');
  await page.getByLabel(/I agree that Brightpath Studio may store/).check();
}

test.describe('Contact form validation (client side)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('contact.html');
  });

  test('empty submit lists every missing field and focuses the summary', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    const summary = page.getByRole('alert');
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('listitem')).toHaveText([
      'Enter your name',
      'Enter your email address',
      'Choose a budget range',
      'Tell us about your project in at least 20 characters',
      'Agree that we may store your details so we can reply'
    ]);
    await expect(page.getByLabel('Your name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/contact\.html$/);
  });

  test('error links move focus to the field', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    await page.getByRole('alert').getByRole('link', { name: 'Choose a budget range' }).click();
    await expect(page.getByLabel('Budget')).toBeFocused();
  });

  test('badly formatted email is rejected', async ({ page }) => {
    await fillValid(page, 'not-an-email');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert').getByRole('listitem')).toHaveText([
      'Enter an email address in the right format, like name@example.com'
    ]);
    await expect(page.getByLabel('Email address')).toHaveAccessibleDescription(/right format/);
  });

  test('errors clear once fixed', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await fillValid(page, `fixed+${Date.now()}@example.com`);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page).toHaveURL(/thanks\.html$/);
  });
});

// Cloudflare KV listings are eventually consistent: a new entry can take up to ~60 s to appear in
// the deployed Worker's log (locally it is instant). So the tests look for their OWN unique email
// and poll for it, instead of comparing total counts read straight after the post.
const KV_SETTLE_MS = process.env.BASE_URL ? 60_000 : 5_000;

test.describe('Contact form submission (server side)', () => {
  // Room for the KV wait plus the page work around it.
  test.describe.configure({ timeout: KV_SETTLE_MS + 30_000 });

  test('a valid message reaches the Worker exactly once', async ({ page, request }) => {
    const errors = trackErrors(page);
    const email = `pw+${Date.now()}@example.com`;

    await page.goto('contact.html');
    await fillValid(page, email);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page).toHaveURL(/thanks\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thank you, your message has been sent');

    await expect
      .poll(async () => (await readLog(request)).submissions.filter((s) => s.email === email).length, {
        message: `waiting for ${email} in the Worker log`,
        timeout: KV_SETTLE_MS,
        intervals: [1_000, 2_000, 5_000]
      })
      .toBe(1);
    const mine = (await readLog(request)).submissions.find((s) => s.email === email);
    expect(mine).toMatchObject({ name: 'Test Person', company: 'Playwright Ltd', budget: '5k-15k' });
    expect(errors).toEqual([]);
  });

  test('a filled honeypot is thanked but not stored', async ({ page, request }) => {
    const botEmail = `bot+${Date.now()}@example.com`;
    await page.goto('contact.html');
    await fillValid(page, botEmail);
    await page.locator('#website').evaluate((el: HTMLInputElement) => { el.value = 'http://spam.example'; });
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page).toHaveURL(/thanks\.html$/);

    // Proving absence: post a valid marker AFTER the bot, wait until the marker is listed, then
    // the earlier bot post would be listed too if it had been stored.
    const marker = `marker+${Date.now()}@example.com`;
    await page.goto('contact.html');
    await fillValid(page, marker);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page).toHaveURL(/thanks\.html$/);
    await expect
      .poll(async () => (await readLog(request)).submissions.some((s) => s.email === marker), {
        timeout: KV_SETTLE_MS,
        intervals: [1_000, 2_000, 5_000]
      })
      .toBe(true);
    const log = await readLog(request);
    expect(log.submissions.some((s) => s.email === botEmail)).toBe(false);
  });

  test('the Worker rejects invalid posts and protects its log', async ({ request }) => {
    const bad = await request.post(`${WORKER_URL}/contact`, {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      data: 'name=&email=nope&budget=x&message=short&consent=',
      maxRedirects: 0
    });
    expect(bad.status()).toBe(400);
    expect(await bad.text()).toContain('Please check your message');

    const wrongType = await request.post(`${WORKER_URL}/contact`, {
      headers: { 'content-type': 'application/json' },
      data: '{}'
    });
    expect(wrongType.status()).toBe(415);

    const noKey = await request.get(`${WORKER_URL}/log`);
    expect(noKey.status()).toBe(401);
  });
});
