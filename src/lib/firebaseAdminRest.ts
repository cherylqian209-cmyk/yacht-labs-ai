import { getAdminFirestore } from './firebaseAdmin';

type Json = Record<string, unknown>;

const fromFirestoreValue = (value: Json | undefined): unknown => {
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
};

const toFirestoreValue = (value: unknown): Json => {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map((entry) => toFirestoreValue(entry)) } };
  if (typeof value === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Json)) {
      if (nested === undefined) continue;
      fields[key] = toFirestoreValue(nested);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
};

const buildDocumentUrl = async (path: string): Promise<string> => {
  const admin = await getAdminFirestore();
  return `https://firestore.googleapis.com/v1/projects/${admin.projectId}/databases/${admin.databaseId}/documents/${path}`;
};

export async function adminGetDocument(path: string): Promise<Json | null> {
  const admin = await getAdminFirestore();
  const token = await admin.getAccessToken();
  const response = await fetch(await buildDocumentUrl(path), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Firestore admin GET failed (${path}): ${response.status}`);
  const payload = (await response.json()) as { fields?: Record<string, Json> };
  const out: Json = {};
  for (const [key, value] of Object.entries(payload.fields ?? {})) {
    out[key] = fromFirestoreValue(value);
  }
  return out;
}

export async function adminSetDocument(path: string, payload: Json, mode: 'replace' | 'merge' = 'replace'): Promise<void> {
  const admin = await getAdminFirestore();
  const token = await admin.getAccessToken();
  const query = new URLSearchParams();
  if (mode === 'merge') {
    for (const key of Object.keys(payload)) query.append('updateMask.fieldPaths', key);
  }
  const urlBase = await buildDocumentUrl(path);
  const url = query.toString() ? `${urlBase}?${query}` : urlBase;
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    fields[key] = toFirestoreValue(value);
  }
  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) throw new Error(`Firestore admin PATCH failed (${path}): ${response.status}`);
}
