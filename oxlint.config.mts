// @ts-check

import { defineConfig } from '@1stg/oxlint-config'

export default defineConfig({
  rules: {
    // `src/index.ts` uses `export =`, which this rule reports as missing a default export
    'import/default': 'off',
    // ES2023 array copy methods are not available in Node.js 18
    'unicorn/no-array-reverse': 'off',
    'unicorn/no-array-sort': 'off',
    // Existing source files use camelCase names
    'unicorn/filename-case': [
      'error',
      { cases: { camelCase: true, kebabCase: true, pascalCase: true } },
    ],
  },
})
