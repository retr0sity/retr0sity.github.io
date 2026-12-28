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

// Screens differ in how many pixels they use for one pixel of the page
for (const deviceScaleFactor of [1, 1.25, 1.5, 2])
  test.describe(`on a screen at ${deviceScaleFactor * 100}%`, () => {
    test.use({ deviceScaleFactor });

    for (const where of photos)
      test(`the photo on ${where.path} is sharp, and looks the same while the effect runs`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'needs a mouse');
        const { img, at, effect } = await open(page, where);

        const enough = await img.evaluate(async (e) => {
          const file = await createImageBitmap(await (await fetch(e.currentSrc)).blob());
          return file.width / (e.clientWidth * devicePixelRatio);
        });
        expect(enough).toBeGreaterThan(0.95);
        expect(enough).toBeLessThan(1.3);

        // The lower left of the photo, while the mouse moves at the upper right
        const [x, y] = at(0.2, 0.6);
        const clip = { x: Math.round(x), y: Math.round(y), width: 60, height: 60 };
        const before = await page.screenshot({ clip });
        await page.mouse.move(...at(0.85, 0.2));
        await page.mouse.move(...at(0.8, 0.25), { steps: 4 });
        await expect(effect).toHaveCount(1);
        expect((await page.screenshot({ clip })).equals(before)).toBe(true);
        expect(await effect.count()).toBe(1);
      });
  });
