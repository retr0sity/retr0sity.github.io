const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

async function open(page, selector) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await fakeInternet(page);
  await page.addInitScript(() => { sessionStorage.assembled = 'yes'; });
  await page.goto('/');
  const box = page.locator(selector);
  await box.evaluate(async (e) => {
    for (const img of e.querySelectorAll('img')) img.loading = 'eager';
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  return { box, errors };
}

test('Speak2Sheet fills in three grades when it comes into view', async ({ page }) => {
  const { box, errors } = await open(page, '.screens');
  await expect(box.locator('.words')).toHaveText('“Eight”');
  await expect(box.locator('.count')).toHaveText('5 of 18 graded');
  await expect(box.locator('.words')).toHaveText('“Williams, nine and a half”');
  await expect(box.locator('.count')).toHaveText('7 of 18 graded');
  await expect(box.locator('.graded')).toHaveCount(3);
  await expect(box.locator('.student')).toHaveText('Freja Nielsen');
  await expect(box.locator('.words')).toHaveText('');
  // and once more when touched. It writes down every number, because a slow computer can miss the first one
  await box.locator('.count').evaluate((e) => {
    window.counts = [];
    new MutationObserver(() => window.counts.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true });
  });
  await box.click();
  await expect.poll(() => page.evaluate(() => window.counts[0])).toBe('4 of 18 graded');
  expect(errors).toEqual([]);
});

test("A Feather's Weight plays its opening, then leaves the drawing alone", async ({ page, isMobile }) => {
  const { box, errors } = await open(page, '.opening');
  const canvas = box.locator('canvas');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveCount(0, { timeout: 15000 });
  if (!isMobile) {
    const { x, y, width, height } = await box.boundingBox();
    await page.mouse.move(x + width * 0.3, y + height * 0.7);
    await page.mouse.move(x + width * 0.6, y + height * 0.7, { steps: 5 });
    await expect(canvas).toHaveCount(1);
    await page.mouse.move(0, 0);
    await expect(canvas).toHaveCount(0, { timeout: 15000 });
  }
  expect(errors).toEqual([]);
});

test("A Feather's Weight stays a picture without WebGL", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  const { box, errors } = await open(page, '.opening');
  await page.waitForTimeout(1500);
  await expect(box.locator('canvas')).toHaveCount(0);
  await expect(box.locator('img')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the phones of Manjo come forward one by one, and under the mouse or a finger', async ({ page, isMobile }) => {
  const { box, errors } = await open(page, '.phones');
  const near = () => box.evaluate((e) => [...e.children].findIndex((phone) => phone.classList.contains('near')));
  await expect.poll(near, { intervals: [50] }).toBe(2);
  await expect.poll(near, { intervals: [50] }).toBe(-1);
  for (const [at, phone] of [[0.1, 0], [0.5, 1], [0.9, 2]]) {
    const { x, y, width, height } = await box.boundingBox();
    if (isMobile) await page.touchscreen.tap(x + width * at, y + height / 2);
    else await page.mouse.move(x + width * at, y + height / 2);
    await expect.poll(near, { intervals: [50] }).toBe(phone);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
  if (!isMobile) await page.mouse.move(0, 0);
  await expect.poll(near, { intervals: [50] }).toBe(-1);
  expect(errors).toEqual([]);
});

test('all of them stay still if someone prefers less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const selector of ['.screens', '.opening', '.phones']) {
    const { box, errors } = await open(page, selector);
    await box.click();
    await page.waitForTimeout(600);
    await expect(page.locator('.playing, .lively, .feather-effect')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
});
