import { defineConfig } from 'vitest/config'

// E2E against a running dev server + seeded local database:
//   npm run db:seed && npm run dev   (in another terminal)
//   npm run test:e2e
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.e2e.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
    fileParallelism: false,
  },
})
