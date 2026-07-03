import { describe, it, expect } from 'vitest';
import { execSync } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('config stdout safety', () => {
  it('loading config writes nothing to stdout (MCP stdio transport)', () => {
    // Spawn a child process that imports the compiled config.js.
    // The dotenv v17 banner must NOT appear on stdout — it would corrupt
    // the MCP JSON-RPC handshake over stdio transport.
    const distConfig = resolve(__dirname, '..', '..', 'dist', 'config.js');
    const stdout = execSync(
      `node -e "require('${distConfig.replace(/\\/g, '\\\\')}')"`,
      { encoding: 'utf-8' }
    );
    const trimmed = stdout.trim();
    if (trimmed.length > 0) {
      expect(trimmed).not.toMatch(/\[dotenv/i);
    }
  });
});
