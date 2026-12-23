// Describes a release for the in-app updater. Usage: node scripts/update-feed.mjs <apk> <owner/repo>
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [apkPath, repo] = process.argv.slice(2);
const root = new URL('../', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const [major, minor, patch] = version.split('.').map(Number);
const apk = readFileSync(apkPath);

console.log(JSON.stringify({
  versionCode: major * 10000 + minor * 100 + patch, // the same sum as android/app/build.gradle
  version,
  apk: `https://github.com/${repo}/releases/download/v${version}/piano-tiles.apk`,
  sha256: createHash('sha256').update(apk).digest('hex'),
  size: apk.length,
  notes: readFileSync(new URL('RELEASE_NOTES.md', root), 'utf8').trim(),
}, null, 2));
