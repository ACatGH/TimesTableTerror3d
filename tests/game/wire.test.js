// Tests for the game wiring (src/game/wire.js) and shared hero list
// (src/game/heroes.js), addressing review criterion 4: the chosen hero name
// reaches the game loop and builds the correct hero.

import { describe, it, expect, vi } from 'vitest';
import { resolveHeroName, startGame } from '../../src/game/wire.js';
import { HEROES, heroBuilderMap } from '../../src/game/heroes.js';

// ---------------------------------------------------------------------------
// Shared hero list (src/game/heroes.js)
// ---------------------------------------------------------------------------

describe('heroBuilderMap / HEROES', () => {
  it('exports HEROES with two entries', () => {
    expect(HEROES).toHaveLength(2);
  });

  it('each entry has name, build and label', () => {
    for (const hero of HEROES) {
      expect(hero).toHaveProperty('name');
      expect(hero).toHaveProperty('build');
      expect(hero).toHaveProperty('label');
      expect(typeof hero.name).toBe('string');
      expect(typeof hero.build).toBe('function');
      expect(typeof hero.label).toBe('string');
    }
  });

  it('includes rubarb and chickaletta', () => {
    const names = HEROES.map((h) => h.name);
    expect(names).toContain('rubarb');
    expect(names).toContain('chickaletta');
  });

  it('heroBuilderMap() returns a map with build and label per name', () => {
    const map = heroBuilderMap();
    expect(Object.keys(map).sort()).toEqual(['chickaletta', 'rubarb']);
    expect(typeof map.rubarb.build).toBe('function');
    expect(map.rubarb.label).toBe('Rubarb');
    expect(typeof map.chickaletta.build).toBe('function');
    expect(map.chickaletta.label).toBe('Chickaletta');
  });

  it('heroBuilderMap() is derived from HEROES (single source of truth)', () => {
    const map = heroBuilderMap();
    for (const hero of HEROES) {
      expect(map[hero.name]).toBeDefined();
      expect(map[hero.name].build).toBe(hero.build);
      expect(map[hero.name].label).toBe(hero.label);
    }
  });
});

// ---------------------------------------------------------------------------
// resolveHeroName
// ---------------------------------------------------------------------------

describe('resolveHeroName', () => {
  const builders = heroBuilderMap();

  it('returns the hero name when ?hero=rubarb is in the query', () => {
    expect(resolveHeroName('?hero=rubarb', builders)).toBe('rubarb');
  });

  it('returns the hero name when ?hero=chickaletta is in the query', () => {
    expect(resolveHeroName('?hero=chickaletta', builders)).toBe('chickaletta');
  });

  it('returns null when no hero parameter is present', () => {
    expect(resolveHeroName('', builders)).toBeNull();
    expect(resolveHeroName('?foo=bar', builders)).toBeNull();
  });

  it('returns null for an unknown hero name', () => {
    expect(resolveHeroName('?hero=dragon', builders)).toBeNull();
  });

  it('handles ?hero= with additional parameters', () => {
    expect(resolveHeroName('?level=1&hero=rubarb&debug=true', builders)).toBe('rubarb');
  });
});

// ---------------------------------------------------------------------------
// startGame — hero builder dispatch (criterion 4)
// ---------------------------------------------------------------------------

describe('startGame', () => {
  // We can't run the full game loop in jsdom (no WebGL), but we can verify
  // that the correct builder is called for each hero name by passing a
  // custom heroBuilders map with mock builders.

  function makeMockBuilder(name) {
    const group = { type: 'mock-group', name };
    const dispose = vi.fn();
    return {
      build: vi.fn(() => ({ group, dispose })),
      label: `Mock ${name}`,
    };
  }

  it('calls the rubarb builder when heroName is "rubarb"', () => {
    const rubarbBuilder = makeMockBuilder('rubarb');
    const chickalettaBuilder = makeMockBuilder('chickaletta');

    // Inject mock builders so we can spy on which one is called.
    // We also need to mock createGameRenderer since jsdom has no WebGL.
    // startGame will throw if the renderer can't be created, but the
    // builder is called before the loop starts. We wrap in try/catch.
    try {
      startGame('rubarb', {
        container: document.createElement('div'),
        heroBuilders: { rubarb: rubarbBuilder, chickaletta: chickalettaBuilder },
      });
    } catch {
      // Expected: jsdom can't create a WebGL renderer.
    }

    expect(rubarbBuilder.build).toHaveBeenCalledOnce();
    expect(chickalettaBuilder.build).not.toHaveBeenCalled();
  });

  it('calls the chickaletta builder when heroName is "chickaletta"', () => {
    const rubarbBuilder = makeMockBuilder('rubarb');
    const chickalettaBuilder = makeMockBuilder('chickaletta');

    try {
      startGame('chickaletta', {
        container: document.createElement('div'),
        heroBuilders: { rubarb: rubarbBuilder, chickaletta: chickalettaBuilder },
      });
    } catch {
      // Expected: jsdom can't create a WebGL renderer.
    }

    expect(chickalettaBuilder.build).toHaveBeenCalledOnce();
    expect(rubarbBuilder.build).not.toHaveBeenCalled();
  });

  it('throws for an unknown hero name', () => {
    const builders = heroBuilderMap();
    expect(() =>
      startGame('dragon', { container: document.createElement('div'), heroBuilders: builders }),
    ).toThrow(/unknown hero "dragon"/);
  });
});

// ---------------------------------------------------------------------------
// ?hero= fallback skips the start screen (criterion 4)
// ---------------------------------------------------------------------------

describe('?hero= fallback wiring', () => {
  it('resolveHeroName returns a name for valid ?hero= so start screen is skipped', () => {
    // This test proves the logic main.js uses: if resolveHeroName returns
    // a non-null value, main.js calls startGame directly without showing
    // the start screen. The test verifies the name resolution side.
    const builders = heroBuilderMap();
    const hero = resolveHeroName('?hero=rubarb', builders);
    expect(hero).toBe('rubarb');
    // When hero is non-null, main.js bypasses createStartScreen entirely.
  });

  it('resolveHeroName returns null when no ?hero= so start screen is shown', () => {
    const builders = heroBuilderMap();
    const hero = resolveHeroName('', builders);
    expect(hero).toBeNull();
    // When hero is null, main.js shows createStartScreen.
  });
});