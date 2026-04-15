import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const RANDOM_BYTES = 24;

export function generateRawApiKey(isLive: boolean) {
  const token = crypto.randomBytes(RANDOM_BYTES).toString('base64url');
  const prefix = isLive ? 'yl_live' : 'yl_test';
  return `${prefix}_${token}`;
}

export function getApiKeyPrefix(rawKey: string) {
  const [a, b] = rawKey.split('_');
  return `${a}_${b}`;
}

export async function hashApiKey(rawKey: string) {
  return bcrypt.hash(rawKey, 12);
}

export async function verifyApiKey(rawKey: string, hashedKey: string) {
  return bcrypt.compare(rawKey, hashedKey);
}
