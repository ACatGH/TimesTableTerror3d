// Asset loader tests (Milestone 1, issue #12). The per-type loaders are
// injected as fakes (jsdom has no WebGL or media decoding), so these tests
// prove the caching behaviour, not Three.js itself.
import { describe, it, expect, vi } from 'vitest';
import { createAssetLoader } from '../../src/engine/loader.js';

/** Per-type fake loaders that record the URLs they were called with. */
function fakeLoaders(resultFor = (url) => ({ url })) {
  const calls = { model: [], texture: [], audio: [] };
  const loaders = {};
  for (const type of Object.keys(calls)) {
    loaders[type] = vi.fn((url) => {
      calls[type].push(url);
      return Promise.resolve(resultFor(url, type));
    });
  }
  return { calls, loaders };
}

const HERO = { url: '/assets/hero.gltf', type: 'model' };

describe('createAssetLoader cache', () => {
  it('loads the same asset twice with one underlying load and one cached result', async () => {
    const { calls, loaders } = fakeLoaders();
    const loader = createAssetLoader({ assets: { hero: HERO }, loaders });

    const first = await loader.load('hero');
    const second = await loader.load('hero');

    expect(calls.model).toEqual([HERO.url]); // underlying loader ran once
    expect(first).toEqual({ url: HERO.url });
    expect(second).toBe(first); // the very same cached result
  });

  it('shares one in-flight load between concurrent load() calls', async () => {
    let resolveLoad;
    const underlying = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );
    const loader = createAssetLoader({
      assets: { hero: HERO },
      loaders: { model: underlying, texture: underlying, audio: underlying },
    });

    const first = loader.load('hero');
    const second = loader.load('hero'); // starts while the first is in flight
    expect(underlying).toHaveBeenCalledTimes(1);

    const asset = { url: HERO.url };
    resolveLoad(asset);
    expect(await first).toBe(asset);
    expect(await second).toBe(asset);
  });

  it('tracks which assets have been started with has()', async () => {
    const { loaders } = fakeLoaders();
    const loader = createAssetLoader({ assets: { hero: HERO }, loaders });

    expect(loader.has('hero')).toBe(false);
    const pending = loader.load('hero');
    expect(loader.has('hero')).toBe(true); // in flight counts as started
    await pending;
    expect(loader.has('hero')).toBe(true);

    loader.dispose();
    expect(loader.has('hero')).toBe(false);
  });

  it('reloads an asset after dispose() cleared the cache', async () => {
    const { calls, loaders } = fakeLoaders();
    const loader = createAssetLoader({ assets: { hero: HERO }, loaders });

    await loader.load('hero');
    loader.dispose();
    await loader.load('hero');

    expect(calls.model).toEqual([HERO.url, HERO.url]);
  });
});

describe('createAssetLoader errors', () => {
  it('rejects with a clear error for an unknown asset name', async () => {
    const { calls, loaders } = fakeLoaders();
    const loader = createAssetLoader({ assets: { hero: HERO }, loaders });

    await expect(loader.load('nope')).rejects.toThrow(/Unknown asset 'nope'/);
    expect(loader.has('nope')).toBe(false);
    expect([...calls.model, ...calls.texture, ...calls.audio]).toEqual([]);
  });

  it('rejects with a clear error for an asset whose type has no loader', async () => {
    const { loaders } = fakeLoaders();
    delete loaders.audio;
    const loader = createAssetLoader({
      assets: { song: { url: '/assets/song.mp3', type: 'audio' } },
      loaders,
    });

    await expect(loader.load('song')).rejects.toThrow(/No loader for asset type 'audio'/);
  });

  it('does not cache a failed load, so the next load() retries', async () => {
    let attempt = 0;
    const loaders = {
      model: vi.fn(() => {
        attempt++;
        return attempt === 1 ? Promise.reject(new Error('boom')) : Promise.resolve({ ok: true });
      }),
      texture: vi.fn(),
      audio: vi.fn(),
    };
    const loader = createAssetLoader({ assets: { hero: HERO }, loaders });

    await expect(loader.load('hero')).rejects.toThrow('boom');
    expect(loader.has('hero')).toBe(false); // the failure was evicted

    await expect(loader.load('hero')).resolves.toEqual({ ok: true });
    expect(loaders.model).toHaveBeenCalledTimes(2);
  });
});
