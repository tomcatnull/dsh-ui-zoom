import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`[check] ${message}`);
  process.exit(1);
}

function readPackage() {
  try {
    return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  } catch (error) {
    fail(`cannot read package.json: ${error.message}`);
  }
}

const pkg = readPackage();

if (pkg.name !== '@tomcatnull/dsh-ui-zoom') {
  fail(`package name must be @tomcatnull/dsh-ui-zoom, received ${pkg.name}`);
}
if (typeof pkg.version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(pkg.version)) {
  fail(`invalid package version: ${pkg.version}`);
}
if (pkg.private === true) {
  fail('package must not be private');
}

for (const file of ['index.js', 'client.js']) {
  const result = spawnSync(process.execPath, ['--check', file], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    fail(`node --check ${file} failed`);
  }
}

if (!pkg.exports || typeof pkg.exports !== 'object' || Array.isArray(pkg.exports)) {
  fail('package.exports must be an object');
}
for (const [subpath, target] of Object.entries(pkg.exports)) {
  if (typeof target !== 'string' || !target.startsWith('./')) {
    fail(`export ${subpath} must point to a local ./ path`);
  }
  if (!existsSync(join(root, target))) {
    fail(`export ${subpath} target does not exist: ${target}`);
  }
}

const patch = pkg.dsh?.bundle?.patch;
if (typeof patch !== 'string' || !patch.startsWith('./') || !existsSync(join(root, patch))) {
  fail(`dsh.bundle.patch target does not exist: ${patch}`);
}

if (!Array.isArray(pkg.files)) {
  fail('package.files must be an array');
}
for (const required of ['README.md', 'CHANGELOG.md', 'docs']) {
  if (!pkg.files.includes(required)) {
    fail(`package.files must include ${required}`);
  }
}
if (!existsSync(join(root, 'docs')) || !statSync(join(root, 'docs')).isDirectory()) {
  fail('docs directory does not exist');
}

console.log(`[check] ${pkg.name}@${pkg.version}: OK`);
