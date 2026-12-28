const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

const pages = [
  { path: '/', heading: /Welcome to my website/ },
  { path: '/about/', heading: 'About Me' },
  { path: '/projects/', heading: 'Projects' },
  { path: '/focus/', heading: 'My Focus' },
];

for (const { path, heading } of pages) {
  test(`${path} opens, and its own links and images work`, async ({ page, request }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await fakeInternet(page);

    expect((await page.goto(path)).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();

    // The theme always names a Safari pinned tab icon (mask-icon), which only old versions of Safari ask for
    const targets = await page.locator('a[href], img[src], link[href]:not([rel="mask-icon"]), script[src]').evaluateAll((elements) =>
      elements.map((e) => new URL(e.getAttribute('href') ?? e.getAttribute('src'), location.href))
        .filter((url) => url.host === location.host)
        .map((url) => url.pathname));
    for (const target of new Set(targets))
      expect((await request.get(target)).status(), target).toBe(200);

    expect(errors).toEqual([]);
  });
}

test('the old /games/ address leads to My Focus', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/games/');
  await expect(page).toHaveURL(/\/focus\/$/);
});

for (const path of ['/about/', '/focus/'])
  test(`the photo on ${path} lines up with the text`, async ({ page }) => {
    await fakeInternet(page);
    await page.goto(path);
    const sides = (locator) => locator.evaluate((e) => {
      const { left, right } = e.getBoundingClientRect();
      return { left: Math.round(left), right: Math.round(right) };
    });
    expect(await sides(page.locator('.post-content img').first())).toEqual(await sides(page.locator('.post-content h2').first()));
  });
