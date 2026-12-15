// Zips the committed source code for AMO's source upload: dist/amo/<name>-<version>-sources.zip.
// Uses `git archive HEAD`, so node_modules, dist, .wxt and anything else untracked never get in.
// Refuses to run with uncommitted changes, because the upload must match the source that built it.
// Pass --allow-dirty to zip HEAD anyway.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));

if (git('status', '--porcelain').trim() && !process.argv.includes('--allow-dirty')) {
  console.error('Uncommitted changes: commit them first so the sources zip matches the build, or pass --allow-dirty.');
  process.exit(1);
}

mkdirSync('dist/amo', { recursive: true });
const out = `dist/amo/${name}-${version}-sources.zip`;
git('archive', '--format=zip', `--output=${out}`, 'HEAD');
console.log(`Sources zip: ${out} (commit ${git('rev-parse', '--short', 'HEAD').trim()})`);
