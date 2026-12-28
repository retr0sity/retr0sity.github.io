// Invented repositories, so the tests do not change with the real ones
const repo = (i) => ({
  name: `project-${String(i).padStart(2, '0')}`,
  description: 'An invented project',
  topics: ['demo'],
  homepage: null,
  has_pages: false,
  stargazers_count: i,
  updated_at: `2026-01-${String((i % 28) + 1).padStart(2, '0')}T12:00:00Z`,
  html_url: `https://github.com/retr0sity/project-${i}`,
  languages: i % 10 === 0 ? { C: 100 } : { Python: 100 },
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

// Every tenth project is in C, the rest in Python. Everything outside the site is blocked.
async function fakeInternet(page, { repos = 30 } = {}) {
  await page.route((url) => url.hostname !== 'localhost', (route) =>
    new URL(route.request().url()).hostname === 'cdn.tailwindcss.com'
      ? route.fulfill({ contentType: 'text/javascript', body: tailwind })
      : route.abort());
  await page.route('**/projects.json', (route) => route.fulfill({ json: Array.from({ length: repos }, (_, i) => repo(i)) }));
}

module.exports = { fakeInternet };
