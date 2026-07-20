import http from 'http';
import { getConfig } from '../config.js';
import { verifyWebhookSignature } from './auth.js';
import logger from '../logger.js';

/**
 * Optional webhook listener that can receive asynchronous events from
 * D‑Tools System Integrator.  SI supports pushing notifications via
 * HTTP webhooks when certain actions occur (e.g. a project is published).
 * This server verifies signatures using a shared secret and dispatches
 * events to registered handlers.  It should only be started if
 * WEBHOOK_PORT and WEBHOOK_SECRET are defined in the environment.
 */
export type EventHandler = (payload: unknown) => Promise<void> | void;

export interface WebhookOptions {
  /** Map of event names to handler functions. */
  handlers: Record<string, EventHandler>;
}

export function startWebhookServer({ handlers }: WebhookOptions): void {
  const { WEBHOOK_PORT, WEBHOOK_SECRET } = getConfig();
  if (!WEBHOOK_PORT || !WEBHOOK_SECRET) {
    logger.info('Webhook server not started; WEBHOOK_PORT or WEBHOOK_SECRET not configured');
    return;
  }
  const port = parseInt(WEBHOOK_PORT, 10);
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method !== 'POST' || !req.url) {
        res.writeHead(404).end();
        return;
      }
      const signature = req.headers['x-signature'] as string | undefined;
      const chunks: Uint8Array[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.from(chunk));
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      // Verify signature
      if (!signature || !verifyWebhookSignature(WEBHOOK_SECRET, rawBody, signature)) {
        logger.warn('Invalid webhook signature');
        res.writeHead(401).end('Invalid signature');
        return;
      }
      let payload: any;
      try {
        payload = JSON.parse(rawBody);
      } catch (err) {
        logger.warn({ err }, 'Failed to parse webhook payload');
        res.writeHead(400).end('Invalid JSON');
        return;
      }
      const event = payload.event;
      const handler = handlers[event];
      if (handler) {
        await handler(payload);
      } else {
        logger.warn({ event }, 'No handler registered for webhook event');
      }
      res.writeHead(200).end('OK');
    } catch (err: any) {
      logger.error({ err }, 'Webhook handling error');
      res.writeHead(500).end('Internal server error');
    }
  });
  server.on('error', (err: any) => {
    // A port clash (EADDRINUSE) must NOT crash the whole process — the MCP
    // server is far more important than the optional webhook listener. Log and
    // continue so the parent MCP stdio server keeps running.
    logger.error({ err }, 'Webhook listener failed to start; continuing without it');
  });
  server.listen(port, () => {
    logger.info({ port }, 'Webhook listener started');
  });
}