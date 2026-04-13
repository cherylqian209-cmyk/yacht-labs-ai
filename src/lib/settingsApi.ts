export type ApiKeyRecord = {
  id: string;
  label: string;
  prefix: string;
  createdAt: string | null;
  lastUsedAt: string | null;
  status: 'active' | 'revoked';
  revokedAt: string | null;
};

export type UsageSummary = {
  projects: number;
  deployments: number;
  acousticsEvents: number;
  supportTickets: number;
};

const ensureOk = async (response: Response) => {
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || payload?.message || 'Request failed');
  }
  return payload;
};

export async function createBillingPortalSession(userId: string) {
  const response = await fetch('/api/settings/billing/manage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  return ensureOk(response) as Promise<{ url: string }>;
}

export async function cancelSubscription(userId: string) {
  const response = await fetch('/api/settings/billing/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  return ensureOk(response) as Promise<{ ok: true; message: string }>;
}

export async function listApiKeys(userId: string) {
  const response = await fetch(`/api/settings/api-keys?userId=${encodeURIComponent(userId)}`);
  const payload = await ensureOk(response);
  return payload.keys as ApiKeyRecord[];
}

export async function createApiKey(userId: string, label: string) {
  const response = await fetch('/api/settings/api-keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, label }),
  });
  return ensureOk(response) as Promise<{ key: string; record: ApiKeyRecord }>;
}

export async function revokeApiKey(userId: string, keyId: string) {
  const response = await fetch(`/api/settings/api-keys/${encodeURIComponent(keyId)}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  return ensureOk(response) as Promise<{ ok: true }>;
}

export async function rotateApiKey(userId: string, keyId: string, label: string) {
  const response = await fetch(`/api/settings/api-keys/${encodeURIComponent(keyId)}/rotate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, label }),
  });
  return ensureOk(response) as Promise<{ key: string; record: ApiKeyRecord }>;
}

export async function fetchUsageSummary(userId: string) {
  const response = await fetch(`/api/settings/usage?userId=${encodeURIComponent(userId)}`);
  const payload = await ensureOk(response);
  return payload.usage as UsageSummary;
}

export async function createAccountDeletionRequest(userId: string, email?: string | null) {
  const response = await fetch('/api/settings/security/delete-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, email }),
  });
  return ensureOk(response) as Promise<{ ok: true; message: string }>;
}
