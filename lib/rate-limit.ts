const buckets = new Map<string, { count: number; resetAt: number }>();

function takeToken(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= limit) {
    return false;
  }

  current.count += 1;
  buckets.set(key, current);
  return true;
}

export function enforceUserRateLimit(userId: string) {
  return takeToken(`user:${userId}`, 120, 60_000);
}

export function enforceApiKeyRateLimit(prefix: string) {
  return takeToken(`key:${prefix}`, 300, 60_000);
}
