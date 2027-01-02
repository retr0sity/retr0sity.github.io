const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

const pages = [
  { path: '/', heading: 'Ioannis Karkalas' },
  { path: '/about/', heading: 'About me' },
  { path: '/projects/', heading: 'Projects' },
  { path: '/focus/', heading: 'My focus' },
  { path: '/privacy/', heading: 'Privacy' },
];

for (const { path, heading } of pages) {
  test(`${path} opens, and its own links and images work`, async ({ page, request }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await fakeInternet(page);

    expect((await page.goto(path)).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    // The drawings belong to the projects. A file named like one of the theme's once put them on every ordinary page
    if (path !== '/projects/') await expect(page.locator('svg.cover')).toHaveCount(0);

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

test('the old /games/ address leads to My focus', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/games/');
  await expect(page).toHaveURL(/\/focus\/$/);
});

for (const { path } of pages)
  for (const [colorScheme, width] of [['light'], ['dark'], ['light', 340], ['dark', 800]])
    test(`${path} fits ${width ? `a window of ${width}` : 'the screen'} and has readable text in ${colorScheme}`, async ({ page }) => {
      if (width) await page.setViewportSize({ width, height: 700 });
      await page.emulateMedia({ colorScheme });
      await fakeInternet(page);
      await page.goto(path);
      const problems = await page.evaluate(() => {
        const found = [], root = document.documentElement;
        if (root.scrollWidth > root.clientWidth) found.push('scrolls sideways');
        for (const e of document.querySelectorAll('main p, main h1, main h2, main h3, main li, main td, main img, main button, main .button, .menu')) {
          const { right, width } = e.getBoundingClientRect();
          if (width && right > root.clientWidth - 10) found.push(`too close to the edge: ${e.tagName} ${e.textContent.trim().slice(0, 40)}`);
        }
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgb = (color) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
        const light = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main a, main li, main td, main button, main dd, main time, .menu a')) {
          if (!e.checkVisibility() || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
          let behind = e, back = [0, 0, 0, 0];
          while (behind && back[3] < 255) { back = rgb(getComputedStyle(behind).backgroundColor); behind = behind.parentElement; }
          const a = light(rgb(getComputedStyle(e).color).slice(0, 3)), b = light(back.slice(0, 3));
          const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (contrast < 4.5) found.push(`${contrast.toFixed(1)}: ${e.textContent.trim().slice(0, 40)}`);
        }
        return found;
      });
      expect(problems).toEqual([]);
    });

for (const path of ['/about/'])
  test(`the photo on ${path} lines up with the text`, async ({ page }) => {
    await fakeInternet(page);
    await page.goto(path);
    const sides = (locator) => locator.evaluate((e) => {
      const { left, right } = e.getBoundingClientRect();
      return { left: Math.round(left), right: Math.round(right) };
    });
    expect(await sides(page.locator('.post-content img').first())).toEqual(await sides(page.locator('.post-content h2').first()));
  });

test('Manjo on the About page links to its own website', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/about/');
  await expect(page.locator('.post-content').getByRole('link', { name: 'Manjo', exact: true })).toHaveAttribute('href', 'https://manjoapp.dk/');
});
