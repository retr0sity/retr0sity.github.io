const { test, expect } = require('@playwright/test');
const { fakeInternet } = require('./helpers');
const projects = require('../data/projects.json');

const names = (page) => page.locator('.project-card:visible').evaluateAll((cards) => cards.map((card) => card.dataset.name));
const highlights = ['speak2sheet', 'manjo', 'projectargos', 'malloc-debug', 'brainf.ck-cpu', 'firefighters-simulation'];
const newest = [...projects].sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)).map((p) => p.name);
const mainLanguage = ({ languages }) => Object.keys(languages).sort((a, b) => languages[b] - languages[a])[0];

test.beforeEach(async ({ page }) => {
  await fakeInternet(page);
  await page.goto('/projects/');
});

test('shows the highlights, then all other projects with the newest first, without asking anyone else', async ({ page }) => {
  const asked = [];
  page.on('request', (request) => { if (!request.url().includes('localhost')) asked.push(request.url()); });
  await page.reload();
  expect(await names(page)).toEqual([...highlights, ...newest.filter((name) => !highlights.includes(name))]);
  expect(asked).toEqual([]);
});

test('filters by main language', async ({ page }) => {
  await page.getByRole('button', { name: 'C#', exact: true }).click();
  const expected = ['manjo', ...projects.filter((p) => mainLanguage(p) === 'C#').map((p) => p.name)].sort();
  expect(expected.length).toBeGreaterThan(1);
  expect((await names(page)).sort()).toEqual(expected);
  await page.getByRole('button', { name: /^All/ }).click();
  expect((await names(page)).length).toBe(projects.length + 1);
});

test('every project is in one section, and not in the one of its demo website or tests', async ({ page }) => {
  for (const [language, expected] of [['Other', ['actsim-doodles', 'brainf.ck-cpu']], ['Python', ['bombard-ant', 'cipher-master', 'matrix_operations']], ['C', ['malloc-debug', 'mini_wget_c']], ['NetLogo', ['firefighters-simulation']], ['Shell', ['retr0sity_dots']]]) {
    await page.getByRole('button', { name: language, exact: true }).click();
    expect((await names(page)).sort(), language).toEqual(expected);
  }
  // Every button shows something, and together they show everything
  let shown = 0;
  for (const button of await page.locator('.filters button').all()) {
    if (/^All/.test(await button.textContent())) continue;
    await button.click();
    const count = (await names(page)).length;
    expect(count, await button.textContent()).toBeGreaterThan(0);
    shown += count;
  }
  expect(shown).toBe(projects.length + 1);
});

test('the cards show the percentages from GitHub, also in another section', async ({ page }) => {
  for (const { name, languages } of projects) {
    const total = Object.values(languages).reduce((a, b) => a + b, 0);
    const [first, size] = Object.entries(languages).sort((a, b) => b[1] - a[1])[0];
    await expect(page.locator(`.project-card[data-name="${name}"] .languages .small`), name).toContainText(`${first} ${Math.round(size / total * 100)}%`);
  }
});

test('sorts by name', async ({ page }) => {
  const titles = () => page.locator('.project-card h2').allTextContents();
  const before = await titles();
  await page.getByLabel('Sort by').selectOption('name');
  expect(await titles()).toEqual([...before].sort((a, b) => a.localeCompare(b)));
});

test('sorts by the last change, and back to the highlights', async ({ page }) => {
  const before = await names(page);
  await page.getByLabel('Sort by').selectOption('date');
  expect((await names(page)).filter((name) => name !== 'manjo')).toEqual(newest);
  await page.getByLabel('Sort by').selectOption('pin');
  expect(await names(page)).toEqual(before);
});

test('every project has a picture or a drawing, and some text', async ({ page }) => {
  for (const card of await page.locator('.project-card').all()) {
    const name = await card.getAttribute('data-name');
    const picture = card.locator('.shot > *');
    await expect(picture, name).toHaveCount(1);
    await picture.scrollIntoViewIfNeeded();
    const { width, height } = await picture.boundingBox();
    expect(Math.abs(width / height - 16 / 9), name).toBeLessThan(0.02);
    if (await picture.evaluate((e) => e.tagName) === 'IMG') {
      expect((await picture.getAttribute('alt')).length, name).toBeGreaterThan(10);
      await expect.poll(() => picture.evaluate((e) => e.naturalWidth), name).toBeGreaterThan(0);
    } else expect(await picture.locator('rect, path').count(), name).toBeGreaterThan(5);
    expect((await card.locator('p').first().textContent()).length, name).toBeGreaterThan(20);
  }
});

test('the old address of the list leads to the projects', async ({ page }) => {
  await page.goto('/github-projects.html');
  await expect(page).toHaveURL(/\/projects\/$/);
});

test('a click anywhere on a card opens its pop-up, which has its own address', async ({ page }) => {
  await page.locator('.project-card[data-name="manjo"] p').first().click({ force: true });
  const popup = page.getByRole('dialog', { name: 'Manjo' });
  await expect(popup).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/#manjo$/);
  await expect(popup.locator('.actions a')).toHaveText(['Website', 'Google Play', 'App Store']);
  await expect(popup.getByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://manjoapp.dk/');
});

test('every project has a pop-up with its links, and the demo first', async ({ page }) => {
  for (const { name, html_url } of projects) {
    const badge = page.locator(`.project-card[data-name="${name}"] .badge`);
    const demo = await badge.count() ? await badge.getAttribute('href') : null;
    const links = await page.locator(`.details[id="${name}"] .actions a`).evaluateAll((all) => all.map((a) => a.href));
    expect(links.at(-1), name).toBe(html_url);
    if (demo) expect(links[0], name).toBe(new URL(demo).href);
    expect((await page.locator(`.details[id="${name}"] .text`).textContent()).trim().length, name).toBeGreaterThan(80);
  }
});

for (const [way, close] of [
  ['the Close button', (page) => page.getByRole('button', { name: 'Close' }).click()],
  ['Esc', (page) => page.keyboard.press('Escape')],
  ['the back button', (page) => page.goBack()],
  ['a click beside it', (page) => page.mouse.click(4, 300)],
])
  test(`${way} closes the pop-up and stays on the projects`, async ({ page, isMobile }) => {
    test.skip(isMobile && way === 'a click beside it', 'it fills a phone');
    await page.goto('/about/');
    await page.goto('/projects/');
    const link = page.getByRole('link', { name: 'Bombard-Ant', exact: true });
    await link.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const scrolled = await page.evaluate(() => scrollY);
    await close(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/projects\/$/);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    await expect(link).toBeFocused();
    // No extra step is left behind
    await page.goBack();
    await expect(page).toHaveURL(/\/about\/$/);
  });

test('the address of a pop-up opens it, and an unknown one does nothing', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/about/');
  await page.goto('/projects/#brainf.ck-cpu');
  await expect(page.getByRole('dialog', { name: 'Brainf*ck CPU' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await page.goto('/about/');
  for (const hash of ['#nothing', '#%E0%A4%A', '#sort']) {
    await page.goto('/projects/' + hash);
    await page.reload();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('no ring around Close until the Tab key is used, also on the way back from another website', async ({ page }) => {
  await page.route('https://manjoapp.dk/', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Manjo</h1>' }));
  const popup = page.getByRole('dialog', { name: 'Manjo' });
  const ring = () => page.evaluate(() => [...document.querySelectorAll(':focus-visible')].filter((e) => getComputedStyle(e).outlineStyle !== 'none').map((e) => e.textContent.trim()));
  await page.getByRole('link', { name: 'Manjo', exact: true }).click();
  await expect(popup).toBeVisible();
  expect(await ring()).toEqual([]);
  await popup.getByRole('link', { name: 'Website' }).click();
  await expect(page.getByRole('heading', { name: 'Manjo' })).toBeVisible();
  await expect(page).toHaveURL('https://manjoapp.dk/');
  await page.goBack();
  await expect(popup).toBeVisible();
  expect(await ring()).toEqual([]);
  await page.keyboard.press('Tab');
  expect(await ring()).toEqual(['Close']);
});

test('the home page says how many projects there are, and leads to the pop-ups', async ({ page }) => {
  const count = await page.locator('.project-card').count();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /^All \d+ projects$/ })).toHaveText(`All ${count} projects`);
  await page.getByRole('link', { name: "A Feather's Weight" }).click();
  await expect(page.getByRole('dialog', { name: "A Feather's Weight" })).toBeVisible();
});

for (const [colorScheme, width, height] of [['light'], ['dark'], ['light', 340, 640], ['dark', 800, 600]])
  test(`the pop-ups fit ${width ? `a window of ${width}` : 'the screen'} and have readable text in ${colorScheme}`, async ({ page }) => {
    if (width) await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    await page.goto('/projects/');
    const problems = await page.evaluate(() => {
      const found = [];
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgb = (color) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
      const light = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      for (const popup of document.querySelectorAll('.details')) {
        popup.showModal();
        const inside = popup.querySelector('.page'), edge = popup.getBoundingClientRect(), close = popup.querySelector('.close').getBoundingClientRect();
        if (edge.left < 0 || edge.top < 0 || edge.right > innerWidth || edge.bottom > innerHeight) found.push(`${popup.id} is larger than the window`);
        if (inside.scrollWidth > inside.clientWidth) found.push(`${popup.id} scrolls sideways`);
        if (close.width < 44 || close.height < 44) found.push(`${popup.id}: Close is too small for a finger`);
        for (const e of popup.querySelectorAll('h2, p, a, li, dt, dd, button, strong, code')) {
          const box = e.getBoundingClientRect();
          if (box.right > edge.right - 8) found.push(`${popup.id}, too close to the edge: ${e.textContent.trim().slice(0, 40)}`);
          if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
          let behind = e, back = [0, 0, 0, 0];
          while (behind && back[3] < 255) { back = rgb(getComputedStyle(behind).backgroundColor); behind = behind.parentElement; }
          const a = light(rgb(getComputedStyle(e).color).slice(0, 3)), b = light(back.slice(0, 3));
          const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (contrast < 4.5) found.push(`${popup.id}, ${contrast.toFixed(1)}: ${e.textContent.trim().slice(0, 40)}`);
        }
        inside.scrollTop = 9999;
        if (inside.getBoundingClientRect().top < close.bottom) found.push(`${popup.id}: Close covers the text`);
        popup.close();
      }
      return found;
    });
    expect(problems).toEqual([]);
  });

test('a card lights up under the mouse, and its badge leads straight to the demo', async ({ page, isMobile }) => {
  const card = page.locator('.project-card[data-name="speak2sheet"]');
  if (!isMobile) {
    const look = () => card.evaluate((e) => getComputedStyle(e).borderTopColor + getComputedStyle(e).backgroundColor);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const before = await look();
    await card.hover();
    await page.waitForTimeout(300);
    expect(await look()).not.toBe(before);
  }
  const opened = [];
  page.on('request', (request) => { if (request.isNavigationRequest()) opened.push(request.url()); });
  await card.getByRole('link', { name: 'Live demo' }).click();
  await expect.poll(() => opened).toEqual(['https://retr0sity.github.io/speak2sheet/']);
});
