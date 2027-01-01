import { defineConfig } from '@1stg/eslint-config'

export default defineConfig({
  configs: [
    {
      rules: {
        '@typescript-eslint/no-duplicate-type-constituents': 'off',
      },
    },
  ],
})
