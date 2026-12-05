// Meta-test: CI must run lint, test and build on every PR (issue #4, M0).
// Verifies the workflow file exists, has the required triggers and steps,
// and uses no secrets. Checked as text so the test needs no extra dependency.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workflowPath = path.join(root, '.github', 'workflows', 'ci.yml');
const workflow = existsSync(workflowPath) ? readFileSync(workflowPath, 'utf8') : '';

describe('CI workflow', () => {
  it('exists at .github/workflows/ci.yml', () => {
    expect(existsSync(workflowPath), 'missing .github/workflows/ci.yml').toBe(true);
  });

  it('runs on pull_request and on push to main', () => {
    expect(workflow).toMatch(/^on:/m);
    expect(workflow).toMatch(/^\s+pull_request:/m);
    expect(workflow).toMatch(/^\s+push:/m);
    expect(workflow).toMatch(/branches:\s*\[?main\]?/);
  });

  it('runs checkout, setup Node with npm cache, then lint, test and build', () => {
    const steps = [
      'actions/checkout',
      'actions/setup-node',
      'npm ci',
      'npm run lint',
      'npm test',
      'npm run build',
    ];
    const positions = steps.map((s) => workflow.indexOf(s));
    expect(
      positions.every((p) => p >= 0),
      `missing step: ${steps}`,
    ).toBe(true);
    // Steps must appear in the listed order.
    const ordered = positions.every((p, i) => i === 0 || p > positions[i - 1]);
    expect(ordered, 'workflow steps are out of order').toBe(true);
    expect(workflow).toMatch(/node-version:/);
    expect(workflow).toMatch(/cache:\s*'?npm'?/);
  });

  it('uses no secrets', () => {
    expect(workflow).not.toMatch(/secrets\./);
  });
});
