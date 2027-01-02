const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

// The colour of what is drawn over the portrait at a place, measured on a drawing of 1000 by 1000
const color = (page, x, y) => page.locator('canvas.portrait-life').evaluate((e, [x, y]) =>
  [...e.getContext('2d').getImageData(Math.round(x * e.width / 1000), Math.round(y * e.height / 1000), 1, 1).data], [x, y]);
// Between the lines of the code, where the game is bright
const showsCode = async (page) => { const [r, g, b, a] = await color(page, 960, 600); return a === 255 && r + g + b < 120; };

async function open(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await fakeInternet(page);
  await page.addInitScript(() => { sessionStorage.assembled = 'yes'; });
  await page.goto('/');
  await expect(page.locator('canvas.portrait-life')).toHaveCount(1);
  return errors;
}

test('the screen shows the code by itself, and then the game again', async ({ page }) => {
  const errors = await open(page);
  expect(await showsCode(page)).toBe(false);
  await expect.poll(() => showsCode(page), { timeout: 9000 }).toBe(true);
  await expect.poll(() => showsCode(page), { timeout: 9000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('the button brings the code sooner, while the pieces fly', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Take it apart' }).click();
  await expect(page.locator('canvas.photo-effect')).toHaveCount(1);
  await expect.poll(() => showsCode(page), { timeout: 3500 }).toBe(true);
  await expect(page.locator('canvas.photo-effect')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the eyes follow the mouse', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await open(page);
  const box = await page.locator('.portrait img').boundingBox();
  const dark = async (x, y) => { const [r, g, b, a] = await color(page, x, y); return a > 200 && r + g + b < 200; };
  // Right and left in the white of his right eye
  await page.mouse.move(box.x + box.width, box.y + box.height * 0.3);
  await expect.poll(async () => [await dark(340, 279), await dark(314, 281)], { intervals: [50] }).toEqual([true, false]);
  await page.mouse.move(20, box.y + box.height * 0.3);
  await expect.poll(async () => [await dark(340, 279), await dark(314, 281)], { intervals: [50] }).toEqual([false, true]);
});

test('the drawing lies exactly on the picture, also after the window changes', async ({ page, isMobile }) => {
  await open(page);
  for (const width of isMobile ? [412, 340] : [1280, 900]) {
    await page.setViewportSize({ width, height: 720 });
    await expect.poll(async () => {
      const [a, b] = [await page.locator('.portrait img').boundingBox(), await page.locator('canvas.portrait-life').boundingBox()];
      return Math.max(...['x', 'y', 'width', 'height'].map((side) => Math.abs(a[side] - b[side])));
    }).toBeLessThan(1);
  }
});

test('the portrait is a still if someone prefers less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fakeInternet(page);
  await page.goto('/');
  await page.waitForTimeout(500);
  await expect(page.locator('canvas.portrait-life')).toHaveCount(0);
});
