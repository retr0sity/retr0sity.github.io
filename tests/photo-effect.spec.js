const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');

const portrait = { name: 'portrait', path: '/', photo: '.portrait img' };
const photos = [
  portrait,
  { name: 'About', path: '/about/', photo: '.post-content img' },
  { name: 'My focus', path: '/focus/', photo: '.focus-intro img' },
];
const pictures = [
  ...photos,
  { name: 'Speak2Sheet', path: '/', photo: '.screens img.only-light' },
  { name: "A Feather's Weight", path: '/', photo: '.opening img' },
];

async function open(page, { path, photo }) {
  await fakeInternet(page);
  // The portrait moves by itself, which has its own tests
  await page.route(/\/js\/portrait\./, (route) => route.abort());
  await page.addInitScript(() => { sessionStorage.assembled = 'yes'; });
  await page.goto(path);
  const img = page.locator(photo).first();
  await img.evaluate(async (e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); e.loading = 'eager'; await e.decode(); await document.fonts.ready; });
  await expect(page.locator('canvas.photo-effect')).toHaveCount(0);
  const box = await img.boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  return { img, at, effect: page.locator('canvas.photo-effect') };
}

for (const where of photos) {
  test(`the photo ${where.name} falls apart under the mouse and comes back`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    const { img, at, effect } = await open(page, where);
    const before = await img.screenshot({ style: '.apart { visibility: hidden }' });

    // Again if the pieces were back before the picture was taken, which happens on a slow computer
    await expect(async () => {
      await page.mouse.move(...at(0.3, 0.5));
      await page.mouse.move(...at(0.6, 0.5), { steps: 8 });
      expect((await img.screenshot({ style: '.apart { visibility: hidden }' })).equals(before)).toBe(false);
    }).toPass({ timeout: 15000 });

    await expect(effect).toHaveCount(0);
    expect((await img.screenshot({ style: '.apart { visibility: hidden }' })).equals(before)).toBe(true);
  });

  test(`the photo ${where.name} stays whole if someone prefers less motion`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { at, effect } = await open(page, where);
    await page.mouse.move(...at(0.3, 0.5));
    await page.mouse.move(...at(0.6, 0.5), { steps: 8 });
    await expect(effect).toHaveCount(0);
  });

  test(`the photo ${where.name} stays whole when touched`, async ({ page, isMobile }) => {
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

    for (const where of pictures)
      test(`the picture ${where.name} is sharp`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'measured on a computer');
        const { img } = await open(page, where);
        const enough = await img.evaluate(async (e) => {
          const file = await createImageBitmap(await (await fetch(e.currentSrc)).blob());
          return file.width / (e.clientWidth * devicePixelRatio);
        });
        // The original of the portrait is 768 pixels wide, too few for the finest screens
        expect(enough).toBeGreaterThan(where.name === 'portrait' ? 0.7 : 0.95);
        expect(enough).toBeLessThan(1.3);
      });

    for (const where of photos)
      test(`the photo ${where.name} looks the same elsewhere while the effect runs`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'needs a mouse');
        const { at, effect } = await open(page, where);

        // The lower left of the photo, while the mouse moves at the upper right
        const [x, y] = at(0.2, 0.6);
        const clip = { x: Math.round(x), y: Math.round(y), width: 60, height: 60 };
        const before = await page.screenshot({ clip });
        // Again if the effect was over before the picture was taken, which happens on a slow computer
        let during = 0;
        for (let attempt = 0; attempt < 6 && !during; attempt++) {
          await page.mouse.move(...at(0.85, 0.2));
          await page.mouse.move(...at(0.8, 0.25), { steps: 4 });
          const same = (await page.screenshot({ clip })).equals(before);
          during = await effect.count();
          expect(same).toBe(true);
        }
        expect(during).toBe(1);
      });
  });

test('the portrait comes together on the first visit only', async ({ page }) => {
  await fakeInternet(page);
  // Counts how often it started, because on a slow computer it can be over before the test looks
  await page.addInitScript(() => {
    window.started = 0;
    new MutationObserver((changes) => { for (const { addedNodes } of changes) for (const node of addedNodes) if (node.matches?.('canvas.photo-effect')) window.started++; })
      .observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => window.started)).toBe(1);
  await expect(page.locator('canvas.photo-effect')).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.started)).toBe(0);
});

test('the button takes the portrait apart', async ({ page }) => {
  const { effect } = await open(page, portrait);
  await expect(async () => {
    await page.getByRole('button', { name: 'Take it apart' }).click();
    await expect(effect).toHaveCount(1, { timeout: 500 });
  }).toPass({ timeout: 15000 });
  await expect(effect).toHaveCount(0);
});

test('nothing moves on the home page if someone prefers less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fakeInternet(page);
  await page.goto('/');
  await page.waitForTimeout(500);
  await expect(page.locator('canvas.photo-effect')).toHaveCount(0);
  await expect(page.locator('.apart')).toBeHidden();
});

test('the button is below the portrait, not on top of it', async ({ page, isMobile }) => {
  await fakeInternet(page);
  const height = 680;
  for (const width of isMobile ? [320, 412] : [860, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const photo = await page.locator('.portrait img').boundingBox();
    const button = await page.getByRole('button', { name: 'Take it apart' }).boundingBox();
    expect(button.y, `${width} pixels wide`).toBeGreaterThanOrEqual(photo.y + photo.height + 12);
    if (!isMobile) expect(button.y + button.height, `${width} pixels wide`).toBeLessThanOrEqual(height);
    expect(Math.abs(button.x + button.width / 2 - photo.x - photo.width / 2), `${width} pixels wide`).toBeLessThan(2);
  }
});
