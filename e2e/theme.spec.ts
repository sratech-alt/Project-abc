import { expect, type Page, test } from '@playwright/test';
import { horizontalOverflow, PHONE } from './helpers';

const LIGHT_CANVAS = 'rgb(247, 249, 252)';
const DARK_CANVAS = 'rgb(11, 15, 23)';

const canvas = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const pinnedTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? null);
const toggle = (page: Page) => page.getByRole('button', { name: 'Dark theme' });

test.describe('theme', () => {
  for (const [colorScheme, expected] of [
    ['light', LIGHT_CANVAS],
    ['dark', DARK_CANVAS],
  ] as const) {
    test(`follows the ${colorScheme} system preference when nothing is saved`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      expect(await pinnedTheme(page)).toBeNull();
      expect(await canvas(page)).toBe(expected);
      await expect(toggle(page)).toHaveAttribute('aria-pressed', String(colorScheme === 'dark'));
    });
  }

  test('switches live when the system preference changes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await canvas(page)).toBe(LIGHT_CANVAS);
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('the toggle switches the theme and the choice survives a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await toggle(page).click();
    expect(await pinnedTheme(page)).toBe('light');
    expect(await canvas(page)).toBe(LIGHT_CANVAS);
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', '#f7f9fc');

    await page.reload();
    expect(await pinnedTheme(page)).toBe('light');
    expect(await canvas(page)).toBe(LIGHT_CANVAS);

    await toggle(page).click();
    expect(await pinnedTheme(page)).toBe('dark');
    expect(await canvas(page)).toBe(DARK_CANVAS);
  });

  test('a saved choice is applied before any app script runs, so the page never flashes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));
    await page.route('**/_next/static/**/*.js', (route) => route.abort());
    await page.goto('/');
    expect(await pinnedTheme(page)).toBe('light');
    expect(await canvas(page)).toBe(LIGHT_CANVAS);
  });

  test('light mode shows the colour logo and keeps the code window dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const header = page.locator('header');
    await expect(header.locator('img[src*="logo-mark-color"]')).toBeVisible();
    await expect(header.locator('img[src*="logo-mark.webp"]')).toBeHidden();
    const codeWindow = await page.locator('.scheme-code').evaluate((element) => getComputedStyle(element).colorScheme);
    expect(codeWindow).toBe('dark');
  });

  test('the toggle fits the phone header without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ ...PHONE, width: 320 });
    await page.goto('/');
    await expect(toggle(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeInViewport({ ratio: 1 });
    expect(await horizontalOverflow(page)).toBe(0);
  });
});
