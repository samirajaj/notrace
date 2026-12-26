import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const { version } = JSON.parse(git('show', 'HEAD:package.json'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid version');

const files = [
  '.dockerignore',
  'LICENSE',
  'compose.yaml',
  'compose.https.yaml',
  'cloud/Caddyfile',
  'cloud/Dockerfile',
  'cloud/package.json',
  'assets/branding/app-icon.svg',
];
const styles = git('show', 'HEAD:cloud/web/icons.css');
const icons = Array.from(
  styles.matchAll(/url\(['"]?\/icons\/([a-z-]+\.png)/g),
  match => match[1],
);
for (const icon of new Set(icons)) {
  files.push('assets/branding/ui/' + icon);
}
const sources = git(
  'ls-tree',
  '-r',
  '--name-only',
  'HEAD',
  'cloud/server',
  'cloud/web',
);
for (const file of sources.trim().split('\n')) {
  if (
    !/^cloud\/(server\/[a-z-]+\.ts|web\/[a-z-]+\.(css|js|html))$/.test(file)
  ) {
    throw new Error(
      'Unexpected dashboard input. Review files before packaging.',
    );
  }
  files.push(file);
}

mkdirSync('dist', { recursive: true });
const name = 'Notrace-' + version + '-dashboard.zip';
const output = 'dist/' + name;
git('archive', '--format=zip', '--output=' + output, 'HEAD', '--', ...files);
const digest = createHash('sha256').update(readFileSync(output)).digest('hex');
console.log(digest + '  ' + name);
