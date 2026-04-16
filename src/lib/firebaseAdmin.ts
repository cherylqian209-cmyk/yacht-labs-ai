import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import firebaseConfig from '../../firebase-applet-config.json';

export type AdminInitMode = 'adc' | 'service_account_env';

type ServiceAccountSecrets = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
};

type FirebaseAdminApp = {
  projectId: string;
  initMode: AdminInitMode;
  getAccessToken: () => Promise<string>;
};

export class FirebaseAdminInitError extends Error {
  code: 'ADMIN_CREDENTIALS_MISSING' | 'ADMIN_CREDENTIALS_INVALID';
  details?: Record<string, unknown>;

  constructor(
    code: 'ADMIN_CREDENTIALS_MISSING' | 'ADMIN_CREDENTIALS_INVALID',
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'FirebaseAdminInitError';
    this.code = code;
    this.details = details;
  }
}

const TOKEN_AUDIENCE = 'https://oauth2.googleapis.com/token';
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

const encodeBase64Url = (value: string): string => Buffer.from(value).toString('base64url');
const normalizePrivateKey = (privateKey: string): string => privateKey.replace(/\\n/g, '\n');

let cachedApp: FirebaseAdminApp | null = null;
let cachedToken: { accessToken: string; expiresAtMs: number } | null = null;

const signServiceAccountJwt = (clientEmail: string, privateKey: string): string => {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: clientEmail,
    sub: clientEmail,
    aud: TOKEN_AUDIENCE,
    scope: FIRESTORE_SCOPE,
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${encodeBase64Url(JSON.stringify(header))}.${encodeBase64Url(JSON.stringify(payload))}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(privateKey, 'base64url');
  return `${unsigned}.${signature}`;
};

const fetchOAuthTokenWithAssertion = async (assertion: string): Promise<string> => {
  const response = await fetch(TOKEN_AUDIENCE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) {
    throw new FirebaseAdminInitError('ADMIN_CREDENTIALS_INVALID', `Google OAuth token exchange failed (${response.status}).`);
  }
  const payload = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    accessToken: payload.access_token,
    expiresAtMs: Date.now() + Math.max((payload.expires_in - 60) * 1000, 30_000),
  };
  return payload.access_token;
};

const buildServiceAccountApp = (secrets: ServiceAccountSecrets, initMode: AdminInitMode): FirebaseAdminApp => ({
  projectId: secrets.projectId,
  initMode,
  getAccessToken: async () => {
    if (cachedToken && Date.now() < cachedToken.expiresAtMs) return cachedToken.accessToken;
    const assertion = signServiceAccountJwt(secrets.clientEmail, normalizePrivateKey(secrets.privateKey));
    return fetchOAuthTokenWithAssertion(assertion);
  },
});

const getServiceAccountFromEnv = (): ServiceAccountSecrets | null => {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? firebaseConfig.projectId ?? null;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL ?? null;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? null;
  if (!projectId || !clientEmail || !privateKey) return null;
  return { projectId, clientEmail, privateKey };
};

const getServiceAccountFromAdcFile = async (): Promise<ServiceAccountSecrets | null> => {
  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!path) return null;
  try {
    const file = await readFile(path, 'utf8');
    const json = JSON.parse(file) as { project_id?: string; client_email?: string; private_key?: string };
    if (!json.project_id || !json.client_email || !json.private_key) {
      throw new FirebaseAdminInitError('ADMIN_CREDENTIALS_INVALID', 'ADC file is missing required service account fields.');
    }
    return {
      projectId: json.project_id,
      clientEmail: json.client_email,
      privateKey: json.private_key,
    };
  } catch (error) {
    if (error instanceof FirebaseAdminInitError) throw error;
    throw new FirebaseAdminInitError('ADMIN_CREDENTIALS_INVALID', 'Failed to parse GOOGLE_APPLICATION_CREDENTIALS file.');
  }
};

const getTokenFromMetadataServer = async (): Promise<{ accessToken: string; projectId: string } | null> => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 800);
    const [tokenResp, projectResp] = await Promise.all([
      fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: controller.signal,
      }),
      fetch('http://metadata.google.internal/computeMetadata/v1/project/project-id', {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: controller.signal,
      }),
    ]);
    clearTimeout(timeout);
    if (!tokenResp.ok || !projectResp.ok) return null;
    const tokenJson = (await tokenResp.json()) as { access_token: string; expires_in: number };
    const projectId = await projectResp.text();
    cachedToken = {
      accessToken: tokenJson.access_token,
      expiresAtMs: Date.now() + Math.max((tokenJson.expires_in - 60) * 1000, 30_000),
    };
    return { accessToken: tokenJson.access_token, projectId };
  } catch {
    return null;
  }
};

export async function getFirebaseAdminApp(): Promise<FirebaseAdminApp> {
  if (cachedApp) return cachedApp;

  const metadataToken = await getTokenFromMetadataServer();
  if (metadataToken) {
    cachedApp = {
      projectId: metadataToken.projectId,
      initMode: 'adc',
      getAccessToken: async () => {
        if (cachedToken && Date.now() < cachedToken.expiresAtMs) return cachedToken.accessToken;
        const nextToken = await getTokenFromMetadataServer();
        if (!nextToken) throw new FirebaseAdminInitError('ADMIN_CREDENTIALS_INVALID', 'ADC metadata token refresh failed.');
        return nextToken.accessToken;
      },
    };
    return cachedApp;
  }

  const adcFileSecrets = await getServiceAccountFromAdcFile();
  if (adcFileSecrets) {
    cachedApp = buildServiceAccountApp(adcFileSecrets, 'adc');
    return cachedApp;
  }

  const envSecrets = getServiceAccountFromEnv();
  if (envSecrets) {
    cachedApp = buildServiceAccountApp(envSecrets, 'service_account_env');
    return cachedApp;
  }

  throw new FirebaseAdminInitError(
    'ADMIN_CREDENTIALS_MISSING',
    'Missing Firebase admin credentials. Provide ADC or FIREBASE_ADMIN_PROJECT_ID/FIREBASE_ADMIN_CLIENT_EMAIL/FIREBASE_ADMIN_PRIVATE_KEY.',
  );
}

export async function getAdminFirestore() {
  const app = await getFirebaseAdminApp();
  return {
    projectId: app.projectId,
    initMode: app.initMode,
    getAccessToken: app.getAccessToken,
    databaseId: process.env.FIREBASE_ADMIN_DATABASE_ID ?? firebaseConfig.firestoreDatabaseId ?? '(default)',
  };
}
