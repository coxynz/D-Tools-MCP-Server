import z from 'zod';
import dotenv from 'dotenv';

/**
 * Load environment variables from a .env file if present.  This module
 * centralises configuration and ensures values are validated before use.
 * The schema is intentionally strict: unknown values will be stripped and
 * missing required fields will throw at startup.  Optional webhook fields
 * allow the webhook listener to be disabled entirely.
 */
dotenv.config();

// Define a schema for all supported configuration keys.  The Zod library
// enforces type safety at runtime and provides helpful error messages when
// variables are missing or malformed.  See the `.env.example` file for
// descriptions of each field.
const ConfigSchema = z.object({
  DTOOLS_API_URL: z
    .string()
    .url('DTOOLS_API_URL must be a valid URL pointing at the D‑Tools API base'),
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

/**
 * Parsed and validated configuration object.  Accessing this singleton
 * anywhere in the codebase guarantees that the values have passed Zod
 * validation.  If validation fails an error will be thrown during import
 * and the process will exit immediately.
 */
const config: Config = ConfigSchema.parse(process.env);

export default config;