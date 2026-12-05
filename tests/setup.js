// Vitest setup file (runs before every test file, in the jsdom environment).
//
// Why this exists: Node 22+ defines its own experimental `localStorage` on the
// Node global, which returns undefined unless `--localstorage-file` is passed.
// Vitest's jsdom environment skips copying jsdom window keys that already
// exist on the global, so the jsdom Storage gets shadowed and `localStorage`
// is undefined inside tests. The real jsdom window is exposed as
// `globalThis.jsdom`, and its Storage works, so we point the global at it.

const jsdomStorage = globalThis.jsdom?.window?.localStorage;

if (jsdomStorage && typeof jsdomStorage.getItem === 'function') {
  Object.defineProperty(globalThis, 'localStorage', {
    get: () => jsdomStorage,
    configurable: true,
  });
}
