import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { chunkSizeWarningLimit: 1000 }, // Three.js alone is about 600 kB
  test: {
    environment: 'jsdom', // browser-like DOM for tests, see tests/setup.js
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup.js'],
  },
});
