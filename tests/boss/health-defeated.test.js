// Tests for the onDefeated callback in boss health (Milestone 5, issue #42).
//
// These prove:
//   - onDefeated is called exactly once when health first reaches 0
//   - onDefeated is not called again on subsequent takeDamage calls
//   - onDefeated is not called when health is still above 0
//   - onDefeated is optional (createBossHealth works without it)

import { describe, it, expect, vi } from 'vitest';
import { createBossHealth } from '../../src/boss/health.js';

describe('createBossHealth onDefeated callback', () => {
  it('calls onDefeated when health reaches 0', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 100, chunk: 25, onDefeated });
    boss.takeDamage();
    boss.takeDamage();
    boss.takeDamage();
    expect(onDefeated).not.toHaveBeenCalled();
    boss.takeDamage(); // health = 0
    expect(onDefeated).toHaveBeenCalledOnce();
  });

  it('calls onDefeated exactly once even with extra damage', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 50, chunk: 25, onDefeated });
    boss.takeDamage(); // 25 remaining
    expect(onDefeated).not.toHaveBeenCalled();
    boss.takeDamage(); // 0 remaining — fires
    expect(onDefeated).toHaveBeenCalledOnce();
    boss.takeDamage(); // extra damage — should not re-fire
    expect(onDefeated).toHaveBeenCalledOnce();
    boss.takeDamage(); // more extra damage
    expect(onDefeated).toHaveBeenCalledOnce();
  });

  it('calls onDefeated when large damage brings health to 0 in one hit', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 100, chunk: 25, onDefeated });
    boss.takeDamage(200); // more than maxHealth
    expect(onDefeated).toHaveBeenCalledOnce();
  });

  it('does not call onDefeated when health is still above 0', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 100, chunk: 25, onDefeated });
    boss.takeDamage();
    boss.takeDamage();
    expect(boss.isDefeated()).toBe(false);
    expect(onDefeated).not.toHaveBeenCalled();
  });

  it('works without onDefeated (optional)', () => {
    expect(() => {
      const boss = createBossHealth({ maxHealth: 50, chunk: 25 });
      boss.takeDamage();
      boss.takeDamage();
      expect(boss.isDefeated()).toBe(true);
    }).not.toThrow();
  });

  it('onDefeated is not called when takeDamage throws (invalid amount)', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 100, chunk: 25, onDefeated });
    expect(() => boss.takeDamage(-10)).toThrow();
    expect(onDefeated).not.toHaveBeenCalled();
  });

  it('onDefeated fires even when damage is applied via explicit amount', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 60, chunk: 20, onDefeated });
    boss.takeDamage(30); // 30 remaining
    expect(onDefeated).not.toHaveBeenCalled();
    boss.takeDamage(30); // 0 remaining — fires
    expect(onDefeated).toHaveBeenCalledOnce();
  });
});