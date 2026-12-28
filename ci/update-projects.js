// Collects the public repositories for the projects page into static/projects.json, so that visitors
// do not have to ask GitHub, which allows them only 60 requests an hour.
// If anything goes wrong the file stays as it was, and this ends with an error.
const fs = require('fs'), path = require('path');

const user = 'retr0sity';
const hidden = ['retr0sity.github.io'];
const api = process.env.GITHUB_API_URL || 'https://api.github.com';
const target = process.argv[2] || path.join(__dirname, '../static/projects.json');

async function get(address) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'website-build' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(api + address, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${address}`);
  return response.json();
}

async function main() {
  const all = await get(`/users/${user}/repos?per_page=100&sort=updated`);
  const shown = all.filter((repo) => !repo.private && !repo.fork && !hidden.includes(repo.name));
  if (shown.length === 0) throw new Error('GitHub returned no repositories');

  const projects = await Promise.all(shown.map(async (repo) => ({
    name: repo.name,
    description: repo.description,
    html_url: repo.html_url,
    homepage: repo.homepage,
    has_pages: repo.has_pages,
    topics: repo.topics,
    stargazers_count: repo.stargazers_count,
    updated_at: repo.updated_at,
    languages: await get(`/repos/${user}/${repo.name}/languages`),
  })));
  projects.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(target, JSON.stringify(projects, null, 2) + '\n');
  console.log(`${projects.length} projects`);
}

main().catch((error) => { console.error(`The project list was not updated: ${error.message}`); process.exitCode = 1; });
