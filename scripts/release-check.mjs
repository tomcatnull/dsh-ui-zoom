import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`[release:check] ${message}`);
  process.exit(1);
}

let pkg;
try {
  pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
} catch (error) {
  fail(`cannot read package.json: ${error.message}`);
}

if (pkg.name !== '@tomcatnull/dsh-ui-zoom') {
  fail(`package name must be @tomcatnull/dsh-ui-zoom, received ${pkg.name}`);
}

const tag = process.env.GITHUB_REF_NAME || process.env.RELEASE_TAG;
if (!tag) {
  fail('GITHUB_REF_NAME or RELEASE_TAG is required');
}

const expectedTag = `v${pkg.version}`;
if (tag !== expectedTag) {
  fail(`tag ${tag} does not match package version ${pkg.version} (expected ${expectedTag})`);
}

let changelog;
try {
  changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
} catch (error) {
  fail(`cannot read CHANGELOG.md: ${error.message}`);
}
if (!changelog.includes(`## [${pkg.version}]`)) {
  fail(`CHANGELOG.md is missing the ${pkg.version} entry`);
}

console.log(`[release:check] ${pkg.name}@${pkg.version} matches ${tag}: OK`);
