// Tests for the villager reward state and grant logic
// (Milestone 6, issue #44).
//
// These prove the acceptance criteria:
//   - each reward type is granted exactly once per finished challenge
//   - coins add to the total
//   - hint tokens add to the total
//   - heart refill restores hearts to the maximum
//   - the reward assignment is deterministic

import { describe, it, expect } from 'vitest';
import {
  createRewardState,
  getRewardType,
  REWARD_TYPES,
  COIN_REWARD,
} from '../../src/game/rewards.js';
import { createHearts } from '../../src/boss/hearts.js';

describe('getRewardType', () => {
  it('returns COINS for index 0', () => {
    expect(getRewardType(0)).toBe(REWARD_TYPES.COINS);
  });

  it('returns HEART_REFILL for index 1', () => {
    expect(getRewardType(1)).toBe(REWARD_TYPES.HEART_REFILL);
  });

  it('returns HINT_TOKEN for index 2', () => {
    expect(getRewardType(2)).toBe(REWARD_TYPES.HINT_TOKEN);
  });

  it('returns COINS for index 3 (wraps around)', () => {
    expect(getRewardType(3)).toBe(REWARD_TYPES.COINS);
  });

  it('returns HEART_REFILL for index 4', () => {
    expect(getRewardType(4)).toBe(REWARD_TYPES.HEART_REFILL);
  });

  it('returns HINT_TOKEN for index 5', () => {
    expect(getRewardType(5)).toBe(REWARD_TYPES.HINT_TOKEN);
  });

  it('throws for negative index', () => {
    expect(() => getRewardType(-1)).toThrow(/non-negative integer/);
  });

  it('throws for non-integer index', () => {
    expect(() => getRewardType(1.5)).toThrow(/non-negative integer/);
  });
});

describe('createRewardState', () => {
  it('starts with zero coins and zero hint tokens', () => {
    const state = createRewardState();
    expect(state.getCoins()).toBe(0);
    expect(state.getHintTokens()).toBe(0);
  });

  it('starts with no rewards granted', () => {
    const state = createRewardState();
    expect(state.isRewardGranted(0)).toBe(false);
    expect(state.isRewardGranted(1)).toBe(false);
  });
});

describe('grantReward — coins', () => {
  it('grants COIN_REWARD coins for index 0', () => {
    const state = createRewardState();
    const reward = state.grantReward(0);

    expect(reward).not.toBeNull();
    expect(reward.type).toBe(REWARD_TYPES.COINS);
    expect(reward.amount).toBe(COIN_REWARD);
    expect(state.getCoins()).toBe(COIN_REWARD);
  });

  it('adds COIN_REWARD coins each time a new coin villager is rewarded', () => {
    const state = createRewardState();
    state.grantReward(0); // index 0 → coins
    state.grantReward(3); // index 3 → coins (3 % 3 = 0)

    expect(state.getCoins()).toBe(COIN_REWARD * 2);
  });

  it('returns null when the same villager is rewarded twice (idempotent)', () => {
    const state = createRewardState();
    const first = state.grantReward(0);
    const second = state.grantReward(0);

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(state.getCoins()).toBe(COIN_REWARD); // only counted once
  });

  it('marks the villager as granted', () => {
    const state = createRewardState();
    expect(state.isRewardGranted(0)).toBe(false);
    state.grantReward(0);
    expect(state.isRewardGranted(0)).toBe(true);
  });
});

describe('grantReward — heart refill', () => {
  it('refills hearts for index 1', () => {
    const state = createRewardState();
    const hearts = createHearts({ maxHearts: 3 });

    // Lose some hearts first
    hearts.loseHeart();
    hearts.loseHeart();
    expect(hearts.getHearts()).toBe(1);

    const reward = state.grantReward(1, hearts);

    expect(reward).not.toBeNull();
    expect(reward.type).toBe(REWARD_TYPES.HEART_REFILL);
    expect(hearts.getHearts()).toBe(3); // refilled to max
  });

  it('refills hearts to the maximum, not above', () => {
    const state = createRewardState();
    const hearts = createHearts({ maxHearts: 3 });

    // Hearts are already at max
    const reward = state.grantReward(1, hearts);

    expect(reward).not.toBeNull();
    expect(hearts.getHearts()).toBe(3); // still at max, not 4
  });

  it('works without a hearts controller (no-op for hearts)', () => {
    const state = createRewardState();
    const reward = state.grantReward(1); // no hearts passed

    expect(reward).not.toBeNull();
    expect(reward.type).toBe(REWARD_TYPES.HEART_REFILL);
  });

  it('returns null when the same heart-refill villager is rewarded twice', () => {
    const state = createRewardState();
    const hearts = createHearts({ maxHearts: 3 });

    state.grantReward(1, hearts);
    hearts.loseHeart();
    hearts.loseHeart();
    expect(hearts.getHearts()).toBe(1);

    const second = state.grantReward(1, hearts);

    expect(second).toBeNull();
    expect(hearts.getHearts()).toBe(1); // not refilled again
  });
});

describe('grantReward — hint token', () => {
  it('adds one hint token for index 2', () => {
    const state = createRewardState();
    const reward = state.grantReward(2);

    expect(reward).not.toBeNull();
    expect(reward.type).toBe(REWARD_TYPES.HINT_TOKEN);
    expect(reward.amount).toBe(1);
    expect(state.getHintTokens()).toBe(1);
  });

  it('adds one hint token each time a new hint villager is rewarded', () => {
    const state = createRewardState();
    state.grantReward(2); // index 2 → hintToken
    state.grantReward(5); // index 5 → hintToken (5 % 3 = 2)

    expect(state.getHintTokens()).toBe(2);
  });

  it('returns null when the same hint villager is rewarded twice', () => {
    const state = createRewardState();
    state.grantReward(2);
    const second = state.grantReward(2);

    expect(second).toBeNull();
    expect(state.getHintTokens()).toBe(1); // only counted once
  });
});

describe('reward assignment is deterministic', () => {
  it('the same index always gets the same reward type', () => {
    for (let i = 0; i < 20; i++) {
      const type = getRewardType(i);
      const expected = i % 3 === 0 ? REWARD_TYPES.COINS
        : i % 3 === 1 ? REWARD_TYPES.HEART_REFILL
        : REWARD_TYPES.HINT_TOKEN;
      expect(type).toBe(expected);
    }
  });

  it('each reward type appears in a cycle of three', () => {
    const types = [0, 1, 2, 3, 4, 5].map(getRewardType);
    expect(types).toEqual([
      REWARD_TYPES.COINS,
      REWARD_TYPES.HEART_REFILL,
      REWARD_TYPES.HINT_TOKEN,
      REWARD_TYPES.COINS,
      REWARD_TYPES.HEART_REFILL,
      REWARD_TYPES.HINT_TOKEN,
    ]);
  });
});

describe('integration: all reward types in one session', () => {
  it('grants each reward type exactly once when three villagers are completed', () => {
    const state = createRewardState();
    const hearts = createHearts({ maxHearts: 3 });

    // Lose some hearts so the refill is meaningful
    hearts.loseHeart();
    hearts.loseHeart();

    // Complete villagers 0, 1, 2
    const r0 = state.grantReward(0, hearts);
    const r1 = state.grantReward(1, hearts);
    const r2 = state.grantReward(2, hearts);

    expect(r0.type).toBe(REWARD_TYPES.COINS);
    expect(r1.type).toBe(REWARD_TYPES.HEART_REFILL);
    expect(r2.type).toBe(REWARD_TYPES.HINT_TOKEN);

    expect(state.getCoins()).toBe(COIN_REWARD);
    expect(hearts.getHearts()).toBe(3); // refilled
    expect(state.getHintTokens()).toBe(1);

    // Try to re-grant — all should return null
    expect(state.grantReward(0, hearts)).toBeNull();
    expect(state.grantReward(1, hearts)).toBeNull();
    expect(state.grantReward(2, hearts)).toBeNull();

    // Totals unchanged
    expect(state.getCoins()).toBe(COIN_REWARD);
    expect(state.getHintTokens()).toBe(1);
  });
});