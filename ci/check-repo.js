// Finds mistakes that no page test sees. Run from anywhere: node ci/check-repo.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
process.chdir(path.join(__dirname, '..'));

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0').filter((f) => f && fs.existsSync(f) && fs.statSync(f).isFile());
const problems = [];

const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_\w{50,}/, 'a GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'],
  [/\bAIza[\w-]{35}/, 'a Google key'],
];

for (const file of files) {
  const report = (text) => problems.push({ file, text });
  if (fs.statSync(file).size > 5 * 1024 * 1024) report('is larger than 5 MB, too heavy for a web page');
  if (/\.(env|pem|key|keystore|jks|p12)$/i.test(file)) report('looks like a file with secrets');
  if (/\.(png|jpe?g|ico|gif|webp|pdf)$/i.test(file)) continue;

  const text = fs.readFileSync(file, 'utf8');
  if (/^(<<<<<<< |>>>>>>> )/m.test(text)) report('contains an unresolved merge conflict');
  for (const [pattern, name] of secrets) if (pattern.test(text)) report(`contains ${name}`);
  if (/^content\/.*\.md$/.test(file) && /^draft\s*[:=]\s*true/m.test(text)) report('is a draft, so it would be missing from the website');
}

// The website must be built with the version of Hugo that the tests use
const deployment = '.github/workflows/hugo.yml';
const tested = require('../package.json').devDependencies['hugo-extended'];
if (!fs.readFileSync(deployment, 'utf8').includes(`hugo-version: '${tested}'`))
  problems.push({ file: deployment, text: `does not use Hugo ${tested}, the version in package.json` });

for (const { file, text } of problems)
  console.log(process.env.GITHUB_ACTIONS ? `::error file=${file}::${file} ${text}` : `${file} ${text}`);
console.log(problems.length ? `${problems.length} problem(s)` : `OK: ${files.length} files`);
process.exit(problems.length ? 1 : 0);
