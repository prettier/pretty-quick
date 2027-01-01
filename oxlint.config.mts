// @ts-check

import { defineConfig } from '@1stg/oxlint-config'

export default defineConfig({
  rules: {
    'import/default': 'off',
    'typescript/no-duplicate-type-constituents': 'off',
    // ES2023 array copy methods are not available in Node.js 18
    'unicorn/no-array-reverse': 'off',
    'unicorn/no-array-sort': 'off',
    'unicorn/filename-case': [
      'error',
      { cases: { camelCase: true, kebabCase: true, pascalCase: true } },
    ],
  },
})
