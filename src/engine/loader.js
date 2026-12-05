// Asset loader (Milestone 1, issue #12).
//
// One place for the whole game to load models, textures and audio, so later
// milestones add assets without writing new loading code. Assets are declared
// as name -> { url, type }; load(name) starts the load the first time and
// caches the result, so every later call (even one made while the first load
// is still in flight) reuses the same asset. A failed load is not cached:
// the next load(name) tries again.
//
// Everything stays offline: asset URLs are relative paths served by the local
// dev server or the built bundle, and nothing here talks to the network
// beyond loading those local files.
//
// The per-type loaders are injectable so tests can run headless with fakes;
// the defaults use Three.js (TextureLoader and GLTFLoader ship inside the
// three package, so no dependency is added) and an HTMLAudioElement.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Asset types the game loads: 3D models, textures and audio. */
export const ASSET_TYPES = ['model', 'texture', 'audio'];

/** Load an <audio> element from a local URL; resolves once it can play. */
function loadAudioElement(url) {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    audio.src = url;
    audio.addEventListener('canplaythrough', () => resolve(audio), { once: true });
    audio.addEventListener('error', () => reject(new Error(`Failed to load audio: ${url}`)), {
      once: true,
    });
    audio.load();
  });
}

/** Default per-type loaders: url -> Promise<asset>. */
const DEFAULT_LOADERS = {
  model: (url) => new GLTFLoader().loadAsync(url),
  texture: (url) => new THREE.TextureLoader().loadAsync(url),
  audio: loadAudioElement,
};

/**
 * Create the asset loader.
 *
 * @param {object} [options]
 * @param {Record<string, { url: string, type: string }>} [options.assets] Asset
 *   name -> { url, type }. URLs are relative to the page (dev server or built
 *   files only); type is one of ASSET_TYPES.
 * @param {Record<string, (url: string) => Promise<unknown>>} [options.loaders]
 *   Per-type load functions; tests inject fakes because jsdom has no WebGL or
 *   media decoding (default: Three.js loaders and an HTMLAudioElement).
 * @returns {{
 *   load: (name: string) => Promise<unknown>,
 *   has: (name: string) => boolean,
 *   dispose: () => void,
 * }}
 */
export function createAssetLoader({ assets = {}, loaders = DEFAULT_LOADERS } = {}) {
  // name -> in-flight or settled load promise; the cache is what makes each
  // asset load exactly once.
  const cache = new Map();

  return {
    /**
     * Load the named asset. The first call starts the load and caches the
     * promise; later calls return the cached promise, so the underlying
     * loader runs once per name (retried only after a failure).
     *
     * @param {string} name Asset name from options.assets.
     * @returns {Promise<unknown>} Resolves with the loaded asset; rejects with
     *   a clear error for unknown names, unknown types or a failed load.
     */
    load(name) {
      const cached = cache.get(name);
      if (cached) return cached;

      const asset = assets[name];
      if (!asset) {
        return Promise.reject(new Error(`Unknown asset '${name}': not declared in assets`));
      }
      const loadAsset = loaders[asset.type];
      if (!loadAsset) {
        return Promise.reject(
          new Error(`No loader for asset type '${asset.type}' (asset '${name}')`),
        );
      }

      // Start the load right now. A loader that throws synchronously becomes
      // a rejected promise instead of an exception escaping load().
      let started;
      try {
        started = Promise.resolve(loadAsset(asset.url));
      } catch (error) {
        started = Promise.reject(error);
      }
      const promise = started.then(
        (value) => value,
        (error) => {
          // Failed loads are evicted so a retry can succeed; only evict our
          // own entry in case a newer load already replaced it.
          if (cache.get(name) === promise) cache.delete(name);
          throw error;
        },
      );
      cache.set(name, promise);
      return promise;
    },
    /** True once load(name) has been called for this name (in flight or done). */
    has(name) {
      return cache.has(name);
    },
    /** Drop the cache; assets load again on the next load(name). */
    dispose() {
      cache.clear();
    },
  };
}
