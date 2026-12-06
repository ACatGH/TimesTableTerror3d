// Villager reward state and grant logic (Milestone 6, issue #44).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// Each villager is assigned exactly one reward type (coins, heart refill or
// hint token) based on its index: index % 3 → 0=coins, 1=heartRefill,
// 2=hintToken. A villager can only be rewarded once per play session.
//
// The reward state tracks the running totals for coins and hint tokens, and
// which villagers have already been rewarded.

// The number of coins granted per coin reward.
export const COIN_REWARD = 5;

// The three reward types.
export const REWARD_TYPES = {
  COINS: 'coins',
  HEART_REFILL: 'heartRefill',
  HINT_TOKEN: 'hintToken',
};

/**
 * Determine the reward type for a villager index.
 *
 * Deterministic: each villager gets exactly one reward type based on
 * index % 3. This ensures a mix of reward types across the villagers.
 *
 * @param {number} villagerIndex  the villager's index (0-based)
 * @returns {string}  one of REWARD_TYPES values
 */
export function getRewardType(villagerIndex) {
  if (!Number.isInteger(villagerIndex) || villagerIndex < 0) {
    throw new Error(
      `getRewardType: villagerIndex must be a non-negative integer, got ${villagerIndex}`,
    );
  }
  const remainder = villagerIndex % 3;
  if (remainder === 0) return REWARD_TYPES.COINS;
  if (remainder === 1) return REWARD_TYPES.HEART_REFILL;
  return REWARD_TYPES.HINT_TOKEN;
}

/**
 * Create a reward state tracker.
 *
 * Tracks the running totals for coins and hint tokens, and which villagers
 * have already been rewarded. Each villager can only be rewarded once.
 *
 * @param {object} [options]
 * @param {number} [options.villagerCount]  the number of villagers (for future use)
 * @returns {{
 *   getCoins: () => number,
 *   getHintTokens: () => number,
 *   isRewardGranted: (villagerIndex: number) => boolean,
 *   grantReward: (villagerIndex: number, hearts?: object) => { type: string, amount: number }|null,
 * }}
 */
export function createRewardState() {
  let coins = 0;
  let hintTokens = 0;
  const granted = new Set();

  return {
    /** @returns {number} the current coin total */
    getCoins() {
      return coins;
    },

    /** @returns {number} the current hint token total */
    getHintTokens() {
      return hintTokens;
    },

    /**
     * Returns true if the given villager index has already been rewarded.
     *
     * @param {number} villagerIndex
     * @returns {boolean}
     */
    isRewardGranted(villagerIndex) {
      return granted.has(villagerIndex);
    },

    /**
     * Grant the reward for the given villager index.
     *
     * Returns the reward object { type, amount } on first grant, or null if
     * the villager has already been rewarded. Idempotent: calling twice for
     * the same villager returns null the second time.
     *
     * When the reward type is heartRefill and a hearts controller is provided,
     * hearts.refill() is called to restore hearts to the maximum.
     *
     * @param {number} villagerIndex  the villager's index
     * @param {object} [hearts]  the hearts controller (needed for heartRefill rewards)
     * @returns {{ type: string, amount: number }|null}  the reward granted, or null if already granted
     */
    grantReward(villagerIndex, hearts) {
      if (granted.has(villagerIndex)) {
        return null; // already rewarded — idempotent
      }

      const type = getRewardType(villagerIndex);
      granted.add(villagerIndex);

      if (type === REWARD_TYPES.COINS) {
        coins += COIN_REWARD;
        return { type, amount: COIN_REWARD };
      }

      if (type === REWARD_TYPES.HINT_TOKEN) {
        hintTokens += 1;
        return { type, amount: 1 };
      }

      // heartRefill
      if (hearts && typeof hearts.refill === 'function') {
        hearts.refill();
      }
      return { type, amount: 1 };
    },
  };
}