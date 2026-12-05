import js from '@eslint/js';
import globals from 'globals';

// Flat config (ESLint 9+). Lint style with `npm run lint`, format with `npm run format`.
export default [
  {
    ignores: ['dist/**', 'node_modules/**', '.codeden/**', 'package-lock.json'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {},
  },
];
