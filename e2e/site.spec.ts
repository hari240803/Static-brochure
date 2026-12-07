import { test, expect } from '@playwright/test';
import { PAGES, trackErrors } from './helpers';

test.describe('Pages', () => {
  for (const p of PAGES) {
    test(`${p.path} loads with its heading and no errors`, async ({ page }) => {
      const errors = trackErrors(page);
      const res = await page.goto(p.path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
      await expect(page).toHaveTitle(/\| Brightpath Studio$/);
      expect(errors).toEqual([]);
    });
  }

  test('each page weighs under 300 KB', async ({ page }) => {
    for (const p of PAGES) {
      let bytes = 0;
      const onResponse = async (r: import('@playwright/test').Response) => {
        try { bytes += (await r.body()).length; } catch { /* redirects have no body */ }
      };
      page.on('response', onResponse);
      await page.goto(p.path, { waitUntil: 'networkidle' });
      page.off('response', onResponse);
      expect(bytes, `${p.path} transferred ${bytes} bytes`).toBeLessThan(300 * 1024);
    }
  });

  test('missing page shows the custom 404', async ({ page }) => {
    const res = await page.goto('no-such-page.html');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('link', { name: 'Go to the Brightpath Studio home page' })).toBeVisible();
  });
});

test.describe('Navigation', () => {
  test('header nav reaches every page and marks the current one', async ({ page }) => {
    await page.goto('index.html');
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const p of PAGES.filter((x) => x.nav)) {
      await nav.getByRole('link', { name: p.nav, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${p.path.replace('.', '\\.')}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
      await expect(nav.getByRole('link', { name: p.nav, exact: true })).toHaveAttribute('aria-current', 'page');
    }
  });

  test('skip link moves focus to the main content', async ({ page }) => {
    await page.goto('index.html');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await skip.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });

  test('no horizontal scrolling at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const p of PAGES) {
      await page.goto(p.path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${p.path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('Pricing', () => {
  const plans = [
    { plan: 'starter', monthly: '€490', yearly: '€4,900' },
    { plan: 'growth', monthly: '€1,290', yearly: '€12,900' },
    { plan: 'scale', monthly: '€2,900', yearly: '€29,000' }
  ];

  test('monthly is the default and the toggle switches every price exactly', async ({ page }) => {
    await page.goto('pricing.html');
    const monthly = page.getByRole('button', { name: 'Monthly' });
    const yearly = page.getByRole('button', { name: 'Yearly' });
    await expect(monthly).toHaveAttribute('aria-pressed', 'true');

    for (const p of plans) {
      await expect(page.locator(`[data-plan="${p.plan}"] .price`)).toHaveText(p.monthly);
      await expect(page.locator(`[data-plan="${p.plan}"] .period`)).toHaveText('per month');
    }

    await yearly.click();
    await expect(yearly).toHaveAttribute('aria-pressed', 'true');
    await expect(monthly).toHaveAttribute('aria-pressed', 'false');
    for (const p of plans) {
      await expect(page.locator(`[data-plan="${p.plan}"] .price`)).toHaveText(p.yearly);
      await expect(page.locator(`[data-plan="${p.plan}"] .period`)).toHaveText('per year');
    }

    await monthly.click();
    for (const p of plans) {
      await expect(page.locator(`[data-plan="${p.plan}"] .price`)).toHaveText(p.monthly);
    }
  });

  test('comparison table has the right figures', async ({ page }) => {
    await page.goto('pricing.html');
    const row = page.getByRole('row', { name: /^Pages/ });
    await expect(row.getByRole('cell')).toHaveText(['5', '12', '30']);
  });
});

test.describe('Services FAQ', () => {
  test('questions open and close', async ({ page }) => {
    await page.goto('services.html');
    const q = page.getByText('How long does a typical project take?');
    const answer = page.getByText('Between 8 and 11 weeks');
    await expect(answer).toBeHidden();
    await q.click();
    await expect(answer).toBeVisible();
    await q.click();
    await expect(answer).toBeHidden();
  });
});

test.describe('About', () => {
  test('map image loads and has alt text', async ({ page }) => {
    await page.goto('about.html');
    const map = page.getByRole('img', { name: /Simplified map/ });
    await expect(map).toBeVisible();
    const loaded = await map.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(loaded).toBe(true);
  });
});
