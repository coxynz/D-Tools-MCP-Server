import z from 'zod';
import dotenv from 'dotenv';

/**
 * Load environment variables from a .env file if present.  This module
 * centralises configuration and ensures values are validated before use.
 * The schema is intentionally strict: unknown values will be stripped and
 * missing required fields will throw at startup.  Optional webhook fields
 * allow the webhook listener to be disabled entirely.
 *
 * We capture the environment key set BEFORE dotenv modifies process.env so
 * that we can later report which keys were provided by the host (shell,
 * Claude Desktop config, .mcp.json env block) vs. loaded from .env.  This
 * provenance info is surfaced by health_check to help diagnose footguns
 * where a host env value silently beats a corrected .env.
 */

// Snapshot the keys that existed before dotenv runs.  Keys present here
// came from the host (shell / config json / .mcp.json env).  Keys that
// appear in dotenv's parsed result but were NOT present before came from
// the .env file (dotenv never overrides existing vars unless { override:
// true } is set).
const preExistingKeys = new Set(Object.keys(process.env));
const dotenvResult = dotenv.config({ quiet: true });
const dotenvParsedKeys = new Set(Object.keys(dotenvResult.parsed || {}));

// The config keys we care about for provenance reporting.
const TRACKED_KEYS = ['DTOOLS_API_URL', 'DTOOLS_API_KEY', 'LOG_LEVEL', 'WEBHOOK_PORT', 'WEBHOOK_SECRET'] as const;

/**
 * Compute the provenance of each tracked configuration key.
 * - "hostEnv" — key was already present in process.env before dotenv ran
 * - "dotenv"  — key was injected by dotenv from the .env file
 * - "none"    — key is not set in the environment at all (defaults, etc.)
 */
export interface ConfigProvenance {
  fromDotenv: string[];
  fromHostEnv: string[];
}

export function getConfigProvenance(): ConfigProvenance {
  const fromHostEnv: string[] = [];
  const fromDotenv: string[] = [];

  for (const key of TRACKED_KEYS) {
    if (preExistingKeys.has(key)) {
      fromHostEnv.push(key);
    } else if (dotenvParsedKeys.has(key)) {
      fromDotenv.push(key);
    }
    // If neither, the key is not set at all — omit from both lists.
  }

  return { fromDotenv, fromHostEnv };
}

// Define a schema for all supported configuration keys.  The Zod library
// enforces type safety at runtime and provides helpful error messages when
// variables are missing or malformed.  See the `.env.example` file for
// descriptions of each field.
const ConfigSchema = z.object({
  DTOOLS_API_URL: z
    .string()
    .transform((s) => s.trim().replace(/\/+$/, '').replace(/\/SI$/i, ''))
    .pipe(z.string().url('DTOOLS_API_URL must be a valid URL pointing at the D‑Tools API base')),
  DTOOLS_API_KEY: z
    .string()
    .min(1, 'DTOOLS_API_KEY is required and should contain your API key'),
  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  WEBHOOK_PORT: z
    .string()
    .regex(/^\d+$/, 'WEBHOOK_PORT, if defined, must be a numeric string')
    .optional(),
  WEBHOOK_SECRET: z.string().optional(),
});

// Define the Config type based on the Zod schema shape for full type safety
export interface Config {
  DTOOLS_API_URL: string;
  DTOOLS_API_KEY: string;
  LOG_LEVEL: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  WEBHOOK_PORT?: string;
  WEBHOOK_SECRET?: string;
}

let cachedConfig: Config | null = null;

// Also track if we're using a mock config to bypass validation
let isMockConfig = false;

/**
 * Get the parsed and validated configuration object.
 * Validation is deferred until first access to allow CLI tools
 * to run without environment variables in mock mode.
 */
export function getConfig(): Config {
  if (!cachedConfig) {
    cachedConfig = ConfigSchema.parse(process.env);
  }
  return cachedConfig as Config;
}

/**
 * Create a mock configuration for testing purposes.
 * This bypasses environment variable validation.
 */
export function createMockConfig(overrides?: Partial<Config>): Config {
  const mockConfig: Config = {
    DTOOLS_API_URL: overrides?.DTOOLS_API_URL ?? 'http://localhost:3456',
    DTOOLS_API_KEY: overrides?.DTOOLS_API_KEY ?? 'test-api-key',
    LOG_LEVEL: overrides?.LOG_LEVEL ?? 'info',
    ...overrides,
  };
  return mockConfig;
}

/**
 * Reset the cached configuration. Useful for testing.
 */
export function resetConfig(): void {
  cachedConfig = null;
}

/**
 * Parsed and validated configuration object. Accessing this singleton
 * anywhere in the codebase guarantees that the values have passed Zod
 * validation. If validation fails an error will be thrown.
 *
 * @deprecated Use getConfig() instead for lazy evaluation
 */
const config: Config = new Proxy({} as Config, {
  get(target, prop) {
    return getConfig()[prop as keyof Config];
  },
});

export default config;
