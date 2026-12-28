const { test, expect } = require('@playwright/test');
const fs = require('fs'), http = require('http'), path = require('path');
const { promisify } = require('util');
const run = promisify(require('child_process').execFile);

test.skip(({ isMobile }) => isMobile, 'has nothing to do with the screen');

// Runs the script against an invented GitHub and returns whether it succeeded and what is in the file
async function update(info, answer) {
  const target = info.outputPath('projects.json');
  fs.writeFileSync(target, '"old"');
  const server = http.createServer((request, response) => {
    const body = answer(request.url);
    response.statusCode = body ? (body === 'missing' ? 404 : 200) : 500;
    response.end(JSON.stringify(body ?? {}));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const env = { ...process.env, GITHUB_TOKEN: '', GITHUB_API_URL: `http://127.0.0.1:${server.address().port}` };
  const succeeded = await run(process.execPath, [path.join(__dirname, '../ci/update-projects.js'), target], { env }).then(() => true, () => false);
  server.close();
  return { succeeded, list: JSON.parse(fs.readFileSync(target, 'utf8')) };
}

const repos = [
  { name: 'game' },
  { name: 'a-fork', fork: true },
  { name: 'secret', private: true },
  { name: 'retr0sity.github.io' },
  { name: 'cv' },
];

test('collects only public projects of my own', async ({}, info) => {
  const { succeeded, list } = await update(info, (url) =>
    url.startsWith('/users/') ? repos : url.endsWith('/releases/latest') ? 'missing' : { C: 1 });
  expect(succeeded).toBe(true);
  expect(list).toEqual([{ name: 'game', release: null, languages: { C: 1 } }]);
});

for (const [when, answer] of [
  ['GitHub is down', () => null],
  ['GitHub fails halfway', (url) => (url.startsWith('/users/') ? repos : null)],
  ['the list is empty', () => []],
])
  test(`keeps the old list when ${when}`, async ({}, info) => {
    expect(await update(info, answer)).toEqual({ succeeded: false, list: 'old' });
  });
