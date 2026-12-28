const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

test('lists the repositories, without forks', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
  const list = page.frameLocator('#projects-iframe');
  await expect(list.locator('.project-card')).toHaveCount(30);
  await expect(list.getByText('a-fork')).toHaveCount(0);
});

test('filters by language', async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
  const list = page.frameLocator('#projects-iframe');
  await list.locator('[data-filter="C"]').click();
  await expect(list.locator('.project-card')).toHaveCount(3);
});
