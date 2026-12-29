const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');
const projects = require('../data/projects.json');

const names = (page) => page.locator('.project-card:visible h2').allTextContents();
const mainLanguage = ({ languages }) => Object.keys(languages).sort((a, b) => languages[b] - languages[a])[0];

test.beforeEach(async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
});

test('shows all projects, newest first, without asking anyone else', async ({ page }) => {
  const asked = [];
  page.on('request', (request) => { if (!request.url().includes('localhost')) asked.push(request.url()); });
  await page.reload();
  const newest = [...projects].sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)).map((p) => p.name);
  expect(await names(page)).toEqual(newest);
  expect(asked).toEqual([]);
});

test('filters by main language', async ({ page }) => {
  await page.getByRole('button', { name: 'C#', exact: true }).click();
  const expected = projects.filter((p) => mainLanguage(p) === 'C#').map((p) => p.name).sort();
  expect(expected.length).toBeGreaterThan(0);
  expect((await names(page)).sort()).toEqual(expected);
  await page.getByRole('button', { name: /^All/ }).click();
  expect((await names(page)).length).toBe(projects.length);
});

test('sorts by name', async ({ page }) => {
  await page.getByLabel('Sort by').selectOption('name');
  expect(await names(page)).toEqual(projects.map((p) => p.name).sort((a, b) => a.localeCompare(b)));
});

test('the old address of the list leads to the projects', async ({ page }) => {
  await page.goto('/github-projects.html');
  await expect(page).toHaveURL(/\/projects\/$/);
});

test('a card with a demo lights up and opens the demo, others do not', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  const look = (card) => card.evaluate((e) => getComputedStyle(e).borderTopColor + getComputedStyle(e).backgroundColor);
  const withDemo = page.locator('.project-card', { hasText: 'speak2sheet' }).first();
  const without = page.locator('.project-card', { hasText: 'mini_wget_c' }).first();
  for (const [card, changes] of [[withDemo, true], [without, false]]) {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const before = await look(card);
    await card.hover();
    await page.waitForTimeout(300);
    expect((await look(card)) !== before).toBe(changes);
  }
  // The name is the link, so there is no extra button
  await expect(withDemo.getByRole('link')).toHaveText(['speak2sheet', 'Code']);
  // Clicking the text opens the demo, and the link to the code still leads to the code
  const opened = [];
  page.on('request', (request) => { if (request.isNavigationRequest()) opened.push(request.url()); });
  await withDemo.locator('p').first().click({ force: true });
  await expect.poll(() => opened).toEqual(['https://retr0sity.github.io/speak2sheet/']);
  await page.goto('/projects/');
  opened.length = 0;
  await withDemo.getByRole('link', { name: 'Code' }).click();
  await expect.poll(() => opened).toEqual(['https://github.com/retr0sity/speak2sheet']);
});
