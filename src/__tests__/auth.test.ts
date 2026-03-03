import { describe, it, expect } from 'vitest';
import { getAuthHeaders, verifyWebhookSignature } from '../lib/auth.js';

describe('Auth Module', () => {
  describe('getAuthHeaders', () => {
    it('should return headers with X-DTSI-ApiKey', () => {
      const headers = getAuthHeaders();
      expect(headers).toHaveProperty('X-DTSI-ApiKey');
      expect(typeof headers['X-DTSI-ApiKey']).toBe('string');
    });
  });

  describe('verifyWebhookSignature', () => {
    it('should return true for valid signature', () => {
      const secret = 'test-secret';
      const body = '{"event":"test"}';
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(body, 'utf8');
      const signature = hmac.digest('hex');

      const result = verifyWebhookSignature(secret, body, signature);
      expect(result).toBe(true);
    });

    it('should return false for invalid signature', () => {
      const secret = 'test-secret';
      const body = '{"event":"test"}';
      const invalidSignature = 'invalid-signature';

      const result = verifyWebhookSignature(secret, body, invalidSignature);
      expect(result).toBe(false);
    });

    it('should return false for tampered body', () => {
      const secret = 'test-secret';
      const body = '{"event":"test"}';
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(body, 'utf8');
      const signature = hmac.digest('hex');

      const tamperedBody = '{"event":"tampered"}';
      const result = verifyWebhookSignature(secret, tamperedBody, signature);
      expect(result).toBe(false);
    });
  });
});
