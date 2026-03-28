import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: [
      'src/__tests__/performance.test.ts',
      'src/__tests__/integration.test.ts',
    ],
    env: {
      DTOOLS_API_URL: 'http://localhost:3456',
      DTOOLS_API_KEY: 'test-api-key',
      LOG_LEVEL: 'fatal',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.d.ts',
        '**/*.test.ts',
        'mock-api/',
      ],
    },
  },
});
