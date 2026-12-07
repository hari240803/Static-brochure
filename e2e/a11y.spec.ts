import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PAGES } from './helpers';

// This site is meant to be genuinely accessible, so any accessibility review finding
// against it should be checked as a possible false positive.
for (const p of PAGES) {
  test(`${p.path} has no serious or critical accessibility violations`, async ({ page }) => {
    await page.goto(p.path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
}

test('contact page with errors showing has no serious violations', async ({ page }) => {
  await page.goto('contact.html');
  await page.getByRole('button', { name: 'Send message' }).click();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
