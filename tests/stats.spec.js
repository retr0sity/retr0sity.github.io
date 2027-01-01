const { test, expect } = require('@playwright/test');

// Shows the local site under its real address, and catches everything that would be sent to Umami
async function visit(page, path, { automated = false } = {}) {
  const sent = [];
  if (!automated) await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await page.route(/.*/, async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'gateway.umami.is') {
      if (route.request().method() === 'POST') sent.push(route.request().postDataJSON().payload);
      return route.fulfill({ json: { cache: 'visit' }, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    }
    if (url.hostname !== 'retr0sity.github.io') return route.abort();
    const answer = await page.request.get(`http://localhost:4173${url.pathname}`);
    const body = (await answer.body()).toString('latin1').replaceAll('http://localhost:4173', 'https://retr0sity.github.io');
    return route.fulfill({ status: answer.status(), contentType: answer.headers()['content-type'], body: Buffer.from(body, 'latin1') });
  });
  await page.goto(`https://retr0sity.github.io${path}`);
  return sent;
}

test('a visit is counted without what follows the address', async ({ page }) => {
  const sent = await visit(page, '/projects/?username=someone#top');
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].url).toBe('/projects/');
  expect(Object.keys(sent[0]).sort()).toEqual(['hostname', 'language', 'referrer', 'screen', 'url', 'website']);
  expect(JSON.stringify(sent)).not.toContain('someone');
});

test('links to other websites and leaving are counted, typed text is not', async ({ page }) => {
  const sent = await visit(page, '/projects/');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('afterbegin', '<div data-stat="Cipher: {name}"><button id="one" data-name="hill">x</button></div><label data-stat="Text">Text<input id="two"></label><a id="three" href="https://example.com/page?secret=1">y</a>');
    document.getElementById('three').onclick = (event) => event.preventDefault();
  });
  await page.click('#one');
  await page.fill('#two', 'private words');
  await page.click('#three');
  await expect.poll(() => sent.map((s) => s.name)).toEqual([undefined, 'Cipher: hill', 'Open a link']);
  expect(sent[2].data).toEqual({ to: 'https://example.com/page' });
  // Playwright cannot see what is sent while a page closes, so this only pretends to leave
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect.poll(() => sent.map((s) => s.name)).toContain('Leave the page');
  expect(sent.find((s) => s.name === 'Leave the page').data.seconds).toBeGreaterThanOrEqual(0);
  expect(JSON.stringify(sent)).not.toMatch(/private|secret/);
});

test('the button on the privacy page switches the counting off and on', async ({ page }) => {
  const sent = await visit(page, '/privacy/');
  await expect.poll(() => sent.length).toBe(1);
  await page.getByRole('button', { name: 'Don\'t count my visits' }).click();
  await expect(page.getByText('Your visits aren\'t counted.')).toBeVisible();
  const before = sent.length;
  await page.goto('https://retr0sity.github.io/about/');
  await page.waitForTimeout(500);
  expect(sent.length).toBe(before);
  await page.goto('https://retr0sity.github.io/privacy/');
  await page.getByRole('button', { name: 'Count my visits again' }).click();
  await expect.poll(() => sent.length).toBe(before + 1);
});

test('automatic visits and "Do Not Track" are not counted', async ({ page, context }) => {
  expect(await visit(page, '/', { automated: true })).toEqual([]);
  const other = await context.newPage();
  await other.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }));
  const sent = await visit(other, '/');
  await other.waitForTimeout(500);
  expect(sent).toEqual([]);
});
