const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

test('lists the repositories, without asking GitHub', async ({ page }) => {
  const asked = [];
  page.on('request', (request) => { if (request.url().includes('api.github.com')) asked.push(request.url()); });
  await fakeInternet(page);
  await page.goto('/projects/');
  await expect(page.frameLocator('#projects-iframe').locator('.project-card')).toHaveCount(30);
  expect(asked).toEqual([]);
});

test('the list that is saved in the repository can be shown', async ({ page }) => {
  await fakeInternet(page);
  await page.unroute('**/projects.json');
  await page.goto('/projects/');
  await expect(page.frameLocator('#projects-iframe').locator('.project-card')).toHaveCount(require('../static/projects.json').length);
});

test('filters by language', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
  const list = page.frameLocator('#projects-iframe');
  await list.locator('[data-filter="C"]').click();
  await expect(list.locator('.project-card')).toHaveCount(3);
});

// How far the list can scroll inside its own frame, and how much empty room is left below it
const measure = (page) => page.evaluate(() => {
  const frame = document.getElementById('projects-iframe');
  const inside = frame.contentDocument;
  const root = document.documentElement;
  return {
    hidden: inside.documentElement.scrollHeight - frame.clientHeight,
    empty: frame.clientHeight - Math.ceil(inside.body.getBoundingClientRect().height),
    sideways: root.scrollWidth - root.clientWidth,
  };
});
const fits = { hidden: 0, empty: 0, sideways: 0 };

test('only the page itself scrolls, not the list inside it', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
  await expect(page.frameLocator('#projects-iframe').locator('.project-card')).toHaveCount(30);
  await expect.poll(() => measure(page)).toEqual(fits);

  // The frame used to jump back to a fixed height after two seconds
  await page.waitForTimeout(2500);
  expect(await measure(page)).toEqual(fits);
});

test('the list keeps fitting after a filter and after the window changes', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
  const list = page.frameLocator('#projects-iframe');
  await expect(list.locator('.project-card')).toHaveCount(30);

  await list.locator('[data-filter="C"]').click();
  await expect(list.locator('.project-card')).toHaveCount(3);
  await expect.poll(() => measure(page)).toEqual(fits);

  await list.locator('[data-filter="all"]').click();
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(list.locator('.project-card')).toHaveCount(30);
  await expect.poll(() => measure(page)).toEqual(fits);
});
