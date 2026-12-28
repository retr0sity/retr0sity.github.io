const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

const photos = [
  { path: '/', photo: '.profile img' },
  { path: '/about/', photo: '.post-content img' },
  { path: '/focus/', photo: '.post-content img' },
];

async function open(page, { path, photo }) {
  await fakeInternet(page);
  await page.goto(path);
  const img = page.locator(photo).first();
  await img.evaluate((e) => e.decode());
  const box = await img.boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  return { img, at, effect: page.locator('canvas.photo-effect') };
}

for (const where of photos) {
  test(`the photo on ${where.path} falls apart under the mouse and comes back`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    const { img, at, effect } = await open(page, where);
    const before = await img.screenshot();

    await page.mouse.move(...at(0.3, 0.5));
    await page.mouse.move(...at(0.6, 0.5), { steps: 8 });
    await expect(effect).toHaveCount(1);
    expect((await img.screenshot()).equals(before)).toBe(false);

    await expect(effect).toHaveCount(0);
    expect((await img.screenshot()).equals(before)).toBe(true);
  });

  test(`the photo on ${where.path} stays whole if someone prefers less motion`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { at, effect } = await open(page, where);
    await page.mouse.move(...at(0.3, 0.5));
    await page.mouse.move(...at(0.6, 0.5), { steps: 8 });
    await expect(effect).toHaveCount(0);
  });

  test(`the photo on ${where.path} stays whole when touched`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'needs a touch screen');
    const { at, effect } = await open(page, where);
    await page.touchscreen.tap(...at(0.3, 0.5));
    await page.touchscreen.tap(...at(0.6, 0.5));
    await expect(effect).toHaveCount(0);
  });
}
