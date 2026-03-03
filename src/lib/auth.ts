import crypto from 'crypto';
import { getConfig } from '../config.js';

/**
 * Retrieve the API key from the configuration.  This helper centralises
 * access to the API key and ensures a meaningful error is thrown when the
 * key is not configured.  The API key is sensitive and should never be
 * logged.
 */
export function getApiKey(): string {
  const { DTOOLS_API_KEY } = getConfig();
  if (!DTOOLS_API_KEY) {
    throw new Error('DTOOLS_API_KEY environment variable is not set.');
  }
  return DTOOLS_API_KEY;
}

/**
 * Build the headers needed for authenticated requests to D‑Tools SI.  The
 * SI API expects a custom header named `X-DTSI-ApiKey` containing your API
 * key.
 */
export function getAuthHeaders(): Record<string, string> {
  return { 'X-DTSI-ApiKey': getApiKey() };
}

/**
 * Verify a webhook signature using HMAC SHA256.  D‑Tools can be configured
 * to include a signature header when calling your webhook; this function
 * recalculates the signature based on the shared secret and request body.
 *
 * @param secret  The shared secret configured in .env.
 * @param body    Raw request body as a string.
 * @param signature Signature provided by the webhook sender.
 */
export function verifyWebhookSignature(
  secret: string,
  body: string,
  signature: string
): boolean {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(body, 'utf8');
  const digest = hmac.digest('hex');
  // Use a constant‑time comparison to avoid timing attacks
  // Return false early if lengths differ (prevents timingSafeEqual error)
  if (digest.length !== signature.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
}