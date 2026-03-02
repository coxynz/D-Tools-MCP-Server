import pino from 'pino';
import config from './config.js';

/**
 * Create a Pino logger instance configured via the LOG_LEVEL environment
 * variable.  We use redaction to prevent sensitive headers or tokens from
 * appearing in log output.  Structured logs are emitted by default; use
 * `pino-pretty` at the CLI when debugging locally.
 */
const logger = pino({
  level: config.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.x-dtsi-apikey',
      'req.headers.authorization',
      'headers.x-dtsi-apikey',
      'headers.authorization',
    ],
    censor: '***',
  },
});

export default logger;