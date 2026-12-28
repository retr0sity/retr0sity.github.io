// Collects the public repositories, and their latest releases, into data/projects.json. Hugo builds the
// projects page and the news on the home page from it, so visitors do not have to ask GitHub anything.
// If anything goes wrong the file stays as it was, and this ends with an error.
const fs = require('fs'), path = require('path');

const user = 'retr0sity';
// This website, the text on my GitHub profile and the CV are not projects
const hidden = ['retr0sity.github.io', 'retr0sity', 'cv'];
const api = process.env.GITHUB_API_URL || 'https://api.github.com';
const target = process.argv[2] || path.join(__dirname, '../data/projects.json');

async function get(address, { optional = false } = {}) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'website-build' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(api + address, { headers, signal: AbortSignal.timeout(20_000) });
  if (optional && response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${address}`);
  return response.json();
}

async function main() {
  const all = await get(`/users/${user}/repos?per_page=100&sort=updated`);
  const shown = all.filter((repo) => !repo.private && !repo.fork && !hidden.includes(repo.name));
  if (shown.length === 0) throw new Error('GitHub returned no repositories');

  const release = async (repo) => {
    const latest = await get(`/repos/${user}/${repo.name}/releases/latest`, { optional: true });
    return latest && { name: latest.tag_name, html_url: latest.html_url, published_at: latest.published_at };
  };
  const projects = await Promise.all(shown.map(async (repo) => ({
    name: repo.name,
    description: repo.description,
    html_url: repo.html_url,
    homepage: repo.homepage,
    has_pages: repo.has_pages,
    topics: repo.topics,
    stargazers_count: repo.stargazers_count,
    pushed_at: repo.pushed_at,
    release: await release(repo),
    languages: await get(`/repos/${user}/${repo.name}/languages`),
  })));
  projects.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(target, JSON.stringify(projects, null, 2) + '\n');
  console.log(`${projects.length} projects`);
}

main().catch((error) => { console.error(`The project list was not updated: ${error.message}`); process.exitCode = 1; });
