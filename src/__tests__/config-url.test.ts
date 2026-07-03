import { describe, it, expect, beforeEach } from 'vitest';
import { resetConfig, getConfig } from '../config.js';

describe('DTOOLS_API_URL normalization', () => {
  const originalUrl = process.env.DTOOLS_API_URL;

  beforeEach(() => {
    // Reset the cached config so each case gets a fresh parse
    resetConfig();
  });

  afterAll(() => {
    // Restore original env value
    if (originalUrl) {
      process.env.DTOOLS_API_URL = originalUrl;
    } else {
      delete process.env.DTOOLS_API_URL;
    }
    resetConfig();
  });

  const cases: Array<[string, string]> = [
    ['https://api.d-tools.com', 'https://api.d-tools.com'],
    ['https://api.d-tools.com/', 'https://api.d-tools.com'],
    ['https://api.d-tools.com/SI', 'https://api.d-tools.com'],       // backbone convention
    ['https://api.d-tools.com/SI/', 'https://api.d-tools.com'],      // backbone convention
    ['https://api.d-tools.com/si/', 'https://api.d-tools.com'],      // case-insensitive
    ['  https://api.d-tools.com/SI  ', 'https://api.d-tools.com'],   // stray whitespace
  ];

  for (const [input, expected] of cases) {
    it(`normalizes "${input}" → "${expected}"`, () => {
      process.env.DTOOLS_API_URL = input;
      // Ensure API_KEY is present so schema validation passes
      if (!process.env.DTOOLS_API_KEY) {
        process.env.DTOOLS_API_KEY = 'test-api-key';
      }
      expect(getConfig().DTOOLS_API_URL).toBe(expected);
      resetConfig();
    });
  }
});
