// Invented repositories, so the tests need no network and never meet GitHub's rate limit
const repo = (i) => ({
  name: `project-${String(i).padStart(2, '0')}`,
  description: 'An invented project',
  fork: false,
  topics: ['demo'],
  homepage: null,
  has_pages: false,
  stargazers_count: i,
  updated_at: `2026-01-${String((i % 28) + 1).padStart(2, '0')}T12:00:00Z`,
  html_url: `https://github.com/retr0sity/project-${i}`,
});

// Stands in for the Tailwind CDN: only the classes that decide how tall the page is
const tailwind = `
  const style = document.createElement('style');
  style.textContent = \`
    * { box-sizing: border-box; }
    .hidden { display: none; }
    .grid { display: grid; gap: 24px; }
    svg { width: 20px; height: 20px; }
    .project-card { min-height: 320px; }
    @media (min-width: 768px) { .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (min-width: 1024px) { .grid { grid-template-columns: repeat(3, 1fr); } }
  \`;
  document.head.append(style);
`;

// Every tenth project is in C, the rest in Python. Anything else from outside the site is blocked.
async function fakeInternet(page, { repos = 30 } = {}) {
  await page.route((url) => url.hostname !== 'localhost', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.tailwindcss.com')
      return route.fulfill({ contentType: 'text/javascript', body: tailwind });
    if (url.hostname !== 'api.github.com') return route.abort();

    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/users/retr0sity/repos')
      return route.fulfill({
        headers,
        json: [...Array.from({ length: repos }, (_, i) => repo(i)), { ...repo(99), name: 'a-fork', fork: true }],
      });
    const number = Number(url.pathname.match(/project-(\d+)\/languages$/)?.[1]);
    return route.fulfill({ headers, json: number % 10 === 0 ? { C: 100 } : { Python: 100 } });
  });
}

module.exports = { fakeInternet };
