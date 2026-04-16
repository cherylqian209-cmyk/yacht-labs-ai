import { createSign } from 'node:crypto';

type Json = Record<string, unknown>;

interface ServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  databaseId: string;
}

let cachedToken: { accessToken: string; expiresAtMs: number } | null = null;

const OAUTH_TOKEN_AUDIENCE = 'https://oauth2.googleapis.com/token';
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

const base64UrlEncode = (input: string): string =>
  Buffer.from(input).toString('base64url');

const fieldPaths = (payload: Json): string[] => Object.keys(payload);

function getServiceAccountConfig(): ServiceAccountConfig {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.GOOGLE_CLOUD_PROJECT ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const databaseId = process.env.FIREBASE_ADMIN_DATABASE_ID ?? '(default)';

  if (!projectId || !clientEmail || !rawPrivateKey) {
    throw new Error('Missing Firebase admin credentials. Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY.');
  }

  return {
    projectId,
    clientEmail,
    privateKey: rawPrivateKey.replace(/\\n/g, '\n'),
    databaseId,
  };
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAtMs) return cachedToken.accessToken;
  const config = getServiceAccountConfig();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: config.clientEmail,
    sub: config.clientEmail,
    aud: OAUTH_TOKEN_AUDIENCE,
    scope: FIRESTORE_SCOPE,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };

  const unsignedToken = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign(config.privateKey, 'base64url');
  const assertion = `${unsignedToken}.${signature}`;

  const resp = await fetch(OAUTH_TOKEN_AUDIENCE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!resp.ok) {
    throw new Error(`Failed to get Google OAuth access token: ${resp.status} ${await resp.text()}`);
  }
  const json = (await resp.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    accessToken: json.access_token,
    expiresAtMs: Date.now() + Math.max((json.expires_in - 60) * 1000, 30_000),
  };
  return json.access_token;
}

function toFirestoreValue(value: unknown): Json {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((entry) => toFirestoreValue(entry)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Json)) {
      if (nested === undefined) continue;
      fields[key] = toFirestoreValue(nested);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function fromFirestoreValue(value: Json | undefined): unknown {
  if (!value) return null;
  if ('stringValue' in value) return value.stringValue as string;
  if ('booleanValue' in value) return value.booleanValue as boolean;
  if ('integerValue' in value) return Number(value.integerValue as string);
  if ('doubleValue' in value) return Number(value.doubleValue as number);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue as string;
  if ('arrayValue' in value) {
    const values = ((value.arrayValue as Json)?.values ?? []) as Json[];
    return values.map((entry) => fromFirestoreValue(entry));
  }
  if ('mapValue' in value) {
    const fields = (((value.mapValue as Json)?.fields ?? {}) as Json);
    const out: Json = {};
    for (const [key, nested] of Object.entries(fields)) {
      out[key] = fromFirestoreValue(nested as Json);
    }
    return out;
  }
  return null;
}

const firestoreDocumentUrl = (path: string): string => {
  const config = getServiceAccountConfig();
  return `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/${config.databaseId}/documents/${path}`;
};

export async function adminGetDocument(path: string): Promise<Json | null> {
  const token = await getAccessToken();
  const resp = await fetch(firestoreDocumentUrl(path), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Firestore admin GET failed (${path}): ${resp.status} ${await resp.text()}`);
  }
  const json = (await resp.json()) as { fields?: Record<string, Json> };
  const fields = json.fields ?? {};
  const out: Json = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = fromFirestoreValue(value);
  }
  return out;
}

export async function adminSetDocument(path: string, payload: Json, mode: 'replace' | 'merge' = 'replace'): Promise<void> {
  const token = await getAccessToken();
  const query = new URLSearchParams();
  if (mode === 'merge') {
    for (const key of fieldPaths(payload)) {
      query.append('updateMask.fieldPaths', key);
    }
  }
  const url = query.toString() ? `${firestoreDocumentUrl(path)}?${query}` : firestoreDocumentUrl(path);
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    fields[key] = toFirestoreValue(value);
  }
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!resp.ok) {
    throw new Error(`Firestore admin PATCH failed (${path}): ${resp.status} ${await resp.text()}`);
  }
}
