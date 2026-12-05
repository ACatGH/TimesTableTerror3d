// Meta-test: code style must be checked automatically (issue #2, M0).
// Verifies the repo has lint + format tooling wired up and that it passes.
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

describe('style tooling', () => {
  it('package.json has lint and format scripts', () => {
    expect(pkg.scripts?.lint, 'missing "lint" script').toBeTruthy();
    expect(pkg.scripts?.format, 'missing "format" script').toBeTruthy();
  });

  it('has ESLint and Prettier config files in the repo root', () => {
    const eslintConfigs = [
      'eslint.config.js',
      'eslint.config.mjs',
      '.eslintrc.json',
      '.eslintrc.cjs',
    ];
    const prettierConfigs = [
      '.prettierrc',
      '.prettierrc.json',
      '.prettierrc.js',
      'prettier.config.js',
    ];
    const hasEslint = eslintConfigs.some((f) => existsSync(path.join(root, f)));
    const hasPrettier = prettierConfigs.some((f) => existsSync(path.join(root, f)));
    expect(hasEslint, 'no ESLint config found in repo root').toBe(true);
    expect(hasPrettier, 'no Prettier config found in repo root').toBe(true);
  });

  it('npm run lint exits 0', () => {
    const res = spawnSync('npm', ['run', 'lint', '--silent'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(res.status, `npm run lint failed:\n${res.stdout}\n${res.stderr}`).toBe(0);
  });
});
