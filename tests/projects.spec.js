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
