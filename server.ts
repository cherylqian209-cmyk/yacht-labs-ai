import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import crypto from "crypto";
import Stripe from "stripe";
import OpenAI from 'openai';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, addDoc, setDoc, getDocs, query, where, orderBy, updateDoc } from 'firebase/firestore';
import { buildCheckoutSessionParams, resolvePlan, resolveStripeEnvironment, shouldAllowPromotionCodes } from './src/lib/checkoutConfig';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

let stripeClient: Stripe | null = null;

type Provider = 'openai' | 'gemini';

type ThinkRequest = {
  messages?: { role: string; content: string }[];
  systemInstruction?: string;
  provider?: Provider;
  model?: string;
};

const log = (scope: string, message: string, details: Record<string, unknown> = {}) => {
  console.info(`[${scope}] ${message}`, details);
};

const sendApiError = (res: express.Response, status: number, code: string, message: string, details: Record<string, unknown> = {}) => {
  return res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
    },
  });
};

const timestampToIso = (value: any): string | null => {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return null;
};

const resolveLlmConfig = () => {
  const rawProvider = (process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || 'openai').toLowerCase();
  const provider = (rawProvider === 'gemini' ? 'gemini' : rawProvider === 'openai' ? 'openai' : null) as Provider | null;

  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  log('llm-config', 'resolved provider env', {
    provider: rawProvider,
    hasOpenAIKey: Boolean(openaiKey),
    hasGeminiKey: Boolean(geminiKey),
    nodeEnv: process.env.NODE_ENV || 'development',
    vercelEnv: process.env.VERCEL_ENV || 'local',
  });

  if (!provider) {
    throw new Error(`Unsupported provider '${rawProvider}'. Set LLM_PROVIDER to 'openai' or 'gemini'.`);
  }

  if (provider === 'openai') {
    if (!openaiKey) {
      throw new Error('OPENAI_API_KEY is required when LLM_PROVIDER=openai.');
    }

    return {
      provider,
      apiKey: openaiKey,
      baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }

  if (!geminiKey) {
    throw new Error('GEMINI_API_KEY is required when LLM_PROVIDER=gemini.');
  }

  return {
    provider,
    apiKey: geminiKey,
    baseURL: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai/',
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  };
};

const callThinkLlm = async ({ messages = [], systemInstruction, provider, model }: ThinkRequest) => {
  const config = resolveLlmConfig();
  const selectedModel = model || config.model;

  if (provider && provider !== config.provider) {
    const error = new Error(`Provider mismatch: requested=${provider} configured=${config.provider}`);
    (error as any).code = 'PROVIDER_MISMATCH';
    throw error;
  }

  const openai = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
  });

  const formattedMessages = [
    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
    ...messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
  ];

  log('think-llm', 'executing llm call', {
    provider: config.provider,
    model: selectedModel,
    messageCount: formattedMessages.length,
    baseURL: config.baseURL,
  });

  let response;
  try {
    response = await openai.chat.completions.create({
      model: selectedModel,
      messages: formattedMessages as any,
      temperature: 0.7,
      max_tokens: 4096,
    });
  } catch (error: any) {
    const status = error?.status ?? error?.code;
    const message = error?.message || 'LLM call failed';
    const isPermissionError =
      status === 403 ||
      String(message).toLowerCase().includes('insufficient permissions') ||
      String(message).toLowerCase().includes('permission');

    if (isPermissionError) {
      const mapped = new Error(
        `Insufficient permissions for configured provider/model. provider=${config.provider} model=${selectedModel}`
      );
      (mapped as any).code = 'INSUFFICIENT_PERMISSIONS';
      (mapped as any).status = 403;
      (mapped as any).details = { provider: config.provider, model: selectedModel, baseURL: config.baseURL };
      throw mapped;
    }

    throw error;
  }

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('LLM returned empty content');
  }

  return content;
};

function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error('STRIPE_SECRET_KEY environment variable is required');
    }
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.post("/api/webhooks/stripe", express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'] as string;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
      return res.status(400).send('Webhook secret or signature missing');
    }

    let event;
    try {
      const stripe = getStripe();
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
      console.error(`Webhook Error: ${err.message}`);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.client_reference_id || session.metadata?.userId;
        const plan = session.metadata?.plan || 'pro';

        if (userId) {
          await setDoc(doc(db, 'users', userId), {
            plan: plan,
            isPro: plan === 'pro',
            stripeCustomerId: session.customer,
            stripeSubscriptionId: session.subscription,
            updatedAt: new Date().toISOString()
          }, { merge: true });
          console.log(`Upgraded user ${userId} to ${plan} via webhook`);
        }
      }
    } catch (error) {
      console.error('Error processing webhook:', error);
      return res.status(500).send('Internal Server Error');
    }

    res.json({ received: true });
  });

  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    try {
      const content = await callThinkLlm({
        messages: [{ role: 'user', content: 'Reply with OK' }],
        systemInstruction: 'You are a healthcheck assistant. Reply with exactly: OK',
      });

      return res.json({
        ok: true,
        status: 'ok',
        provider: (process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || 'openai').toLowerCase(),
        hasOpenAIKey: Boolean(process.env.OPENAI_API_KEY),
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
        llmCall: content,
      });
    } catch (error: any) {
      const message = error?.message || 'Health check failed';
      log('health', 'failed', { message });
      if (message.includes('required')) {
        return sendApiError(res, 500, 'MISSING_API_KEY', message, {
          required: 'OPENAI_API_KEY or GEMINI_API_KEY based on provider',
          provider: process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || 'openai',
        });
      }
      return sendApiError(res, 500, 'HEALTHCHECK_FAILED', message);
    }
  });

  app.post('/api/think/chat', async (req, res) => {
    const body = req.body as ThinkRequest;

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      return sendApiError(res, 400, 'INVALID_REQUEST', 'messages must be a non-empty array');
    }

    try {
      const content = await callThinkLlm(body);
      return res.json({ ok: true, content });
    } catch (error: any) {
      const message = error?.message || 'Think request failed';
      log('think-api', 'llm request failed', {
        message,
        provider: body?.provider || process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || 'openai',
      });

      if ((error as any)?.code === 'PROVIDER_MISMATCH') {
        return sendApiError(res, 400, 'PROVIDER_MISMATCH', message);
      }
      if ((error as any)?.code === 'INSUFFICIENT_PERMISSIONS') {
        return sendApiError(
          res,
          403,
          'INSUFFICIENT_PERMISSIONS',
          'Configured LLM credentials do not have permission for the selected model/provider',
          (error as any)?.details || {}
        );
      }
      if (message.includes('required')) {
        return sendApiError(res, 500, 'MISSING_API_KEY', message);
      }
      if (message.includes('401') || message.toLowerCase().includes('invalid api key')) {
        return sendApiError(res, 401, 'INVALID_API_KEY', 'Invalid API key for configured provider', { provider: process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || 'openai' });
      }

      return sendApiError(res, 500, 'LLM_CALL_FAILED', message);
    }
  });

  app.post('/api/think/design-prompt', async (req, res) => {
    const { target, context } = req.body || {};
    if (!context || typeof context !== 'string') {
      return sendApiError(res, 400, 'INVALID_REQUEST', 'context is required');
    }

    const prompt = `Build a polished ${target || 'web app'} concept and return only one complete [FILE: index.html] with inline CSS/JS. Idea: ${context}`;
    try {
      const content = await callThinkLlm({
        messages: [{ role: 'user', content: prompt }],
        systemInstruction: 'You are an expert frontend engineer and product designer. Return only final html.',
      });
      return res.json({ ok: true, content });
    } catch (error: any) {
      return sendApiError(res, 500, 'LLM_CALL_FAILED', error?.message || 'Failed to generate design prompt');
    }
  });

  app.post("/api/create-checkout-session", async (req, res) => {
    const { priceId, userId, plan } = req.body;
    const resolvedPlan = resolvePlan(plan);

    const finalPriceId = priceId || (resolvedPlan === 'pro' ? process.env.STRIPE_PRICE_ID_PRO : process.env.STRIPE_PRICE_ID_FREE);

    if (!finalPriceId || !userId) {
      return res.status(400).json({ error: "Missing priceId or userId. Please ensure STRIPE_PRICE_ID_PRO is set in secrets." });
    }

    try {
      const stripe = getStripe();
      const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
      const sessionParams = buildCheckoutSessionParams({
        finalPriceId,
        userId,
        plan: resolvedPlan,
        origin,
      });

      const stripeEnvironment = resolveStripeEnvironment(process.env.STRIPE_SECRET_KEY);
      console.info(`[stripe] Creating checkout session for user=${userId} plan=${resolvedPlan} env=${stripeEnvironment} allowPromotionCodes=${String(shouldAllowPromotionCodes(resolvedPlan))}`);

      if (shouldAllowPromotionCodes(resolvedPlan)) {
        try {
          const activePromotionCodes = await stripe.promotionCodes.list({ active: true, limit: 1 });
          console.info(`[stripe] Active promotion code availability: count=${activePromotionCodes.data.length} env=${stripeEnvironment}`);
        } catch (promoError) {
          console.warn('[stripe] Unable to verify active promotion codes for current environment', promoError);
        }
      }

      const session = await stripe.checkout.sessions.create(sessionParams);

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe Session Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/settings/billing/manage', async (req, res) => {
    const { userId } = req.body || {};
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }

    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (!userDoc.exists()) {
        return res.status(404).json({ error: 'User profile not found' });
      }
      const stripeCustomerId = userDoc.data()?.stripeCustomerId;
      if (!stripeCustomerId) {
        return res.status(400).json({ error: 'No Stripe customer found for this account' });
      }

      const stripe = getStripe();
      const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
      const session = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: `${origin}/studio/settings?section=billing`,
      });
      return res.json({ ok: true, url: session.url });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to open billing portal' });
    }
  });

  app.post('/api/settings/billing/cancel', async (req, res) => {
    const { userId } = req.body || {};
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }

    try {
      const userRef = doc(db, 'users', userId);
      const userDoc = await getDoc(userRef);
      if (!userDoc.exists()) {
        return res.status(404).json({ error: 'User profile not found' });
      }
      const stripeSubscriptionId = userDoc.data()?.stripeSubscriptionId;
      if (!stripeSubscriptionId) {
        return res.status(400).json({ error: 'No active Stripe subscription found' });
      }

      const stripe = getStripe();
      await stripe.subscriptions.update(stripeSubscriptionId, { cancel_at_period_end: true });
      await setDoc(userRef, { cancelAtPeriodEnd: true, updatedAt: new Date().toISOString() }, { merge: true });
      return res.json({ ok: true, message: 'Your subscription will cancel at the end of the current billing period.' });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to cancel subscription' });
    }
  });

  app.get('/api/settings/api-keys', async (req, res) => {
    const userId = String(req.query.userId || '');
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }
    try {
      const keysQuery = query(collection(db, 'api_keys'), where('uid', '==', userId), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(keysQuery);
      const keys = snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          label: data.label || 'Key',
          prefix: data.prefix || 'yl_',
          createdAt: timestampToIso(data.createdAt),
          lastUsedAt: timestampToIso(data.lastUsedAt),
          status: data.status || 'active',
          revokedAt: timestampToIso(data.revokedAt),
        };
      });
      return res.json({ ok: true, keys });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to load API keys' });
    }
  });

  app.post('/api/settings/api-keys', async (req, res) => {
    const { userId, label } = req.body || {};
    if (!userId || !label) {
      return res.status(400).json({ error: 'Missing userId or label' });
    }
    try {
      const secret = `yl_${crypto.randomBytes(24).toString('hex')}`;
      const prefix = secret.slice(0, 10);
      const hash = crypto.createHash('sha256').update(secret).digest('hex');
      const createdAt = new Date();
      const docRef = await addDoc(collection(db, 'api_keys'), {
        uid: userId,
        label: String(label).trim(),
        prefix,
        keyHash: hash,
        status: 'active',
        createdAt,
        revokedAt: null,
        lastUsedAt: null,
      });
      return res.json({
        ok: true,
        key: secret,
        record: {
          id: docRef.id,
          label: String(label).trim(),
          prefix,
          createdAt: createdAt.toISOString(),
          lastUsedAt: null,
          status: 'active',
          revokedAt: null,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to create API key' });
    }
  });

  app.post('/api/settings/api-keys/:keyId/revoke', async (req, res) => {
    const { userId } = req.body || {};
    const { keyId } = req.params;
    if (!userId || !keyId) {
      return res.status(400).json({ error: 'Missing userId or keyId' });
    }
    try {
      const keyRef = doc(db, 'api_keys', keyId);
      const keyDoc = await getDoc(keyRef);
      if (!keyDoc.exists()) {
        return res.status(404).json({ error: 'API key not found' });
      }
      if (keyDoc.data()?.uid !== userId) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      await updateDoc(keyRef, {
        status: 'revoked',
        revokedAt: new Date(),
      });
      return res.json({ ok: true });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to revoke API key' });
    }
  });

  app.post('/api/settings/api-keys/:keyId/rotate', async (req, res) => {
    const { userId, label } = req.body || {};
    const { keyId } = req.params;
    if (!userId || !keyId) {
      return res.status(400).json({ error: 'Missing userId or keyId' });
    }
    try {
      const keyRef = doc(db, 'api_keys', keyId);
      const keyDoc = await getDoc(keyRef);
      if (!keyDoc.exists()) {
        return res.status(404).json({ error: 'API key not found' });
      }
      if (keyDoc.data()?.uid !== userId) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      await updateDoc(keyRef, {
        status: 'revoked',
        revokedAt: new Date(),
      });

      const secret = `yl_${crypto.randomBytes(24).toString('hex')}`;
      const prefix = secret.slice(0, 10);
      const hash = crypto.createHash('sha256').update(secret).digest('hex');
      const createdAt = new Date();
      const docRef = await addDoc(collection(db, 'api_keys'), {
        uid: userId,
        label: String(label || keyDoc.data()?.label || 'Rotated key').trim(),
        prefix,
        keyHash: hash,
        status: 'active',
        createdAt,
        revokedAt: null,
        lastUsedAt: null,
      });

      return res.json({
        ok: true,
        key: secret,
        record: {
          id: docRef.id,
          label: String(label || keyDoc.data()?.label || 'Rotated key').trim(),
          prefix,
          createdAt: createdAt.toISOString(),
          lastUsedAt: null,
          status: 'active',
          revokedAt: null,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to rotate API key' });
    }
  });

  app.get('/api/settings/usage', async (req, res) => {
    const userId = String(req.query.userId || '');
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }
    try {
      const [projectsSnap, deploymentsSnap, acousticsSnap, supportSnap] = await Promise.all([
        getDocs(query(collection(db, 'projects'), where('ownerId', '==', userId))),
        getDocs(query(collection(db, 'deployments'), where('userId', '==', userId))),
        getDocs(query(collection(db, 'acoustics_logs'), where('ownerId', '==', userId))),
        getDocs(query(collection(db, 'support_tickets'), where('uid', '==', userId))),
      ]);

      return res.json({
        ok: true,
        usage: {
          projects: projectsSnap.size,
          deployments: deploymentsSnap.size,
          acousticsEvents: acousticsSnap.size,
          supportTickets: supportSnap.size,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to fetch usage summary' });
    }
  });

  app.post('/api/settings/security/delete-account', async (req, res) => {
    const { userId, email } = req.body || {};
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }
    try {
      await addDoc(collection(db, 'support_tickets'), {
        uid: userId,
        email: email || null,
        type: 'account_deletion',
        status: 'pending',
        message: 'User requested permanent account deletion.',
        createdAt: new Date(),
      });
      return res.json({ ok: true, message: 'Deletion request submitted. We will process this request within 48 hours.' });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Unable to submit deletion request' });
    }
  });

  app.get("/config.js", (_req, res) => {
    res.type("application/javascript");
    res.send(`window.process = window.process || {}; window.process.env = window.process.env || {};`);
  });

  app.post("/api/acoustics/echo", async (req, res) => {
    const { project_id, event, data, timestamp } = req.body;

    if (!project_id || !event) {
      return res.status(400).json({ error: "Missing project_id or event" });
    }

    try {
      const projectDoc = await getDoc(doc(db, "projects", project_id));
      if (!projectDoc.exists()) {
        return res.status(404).json({ error: "Project not found" });
      }
      const ownerId = projectDoc.data().ownerId;

      const userDoc = await getDoc(doc(db, "users", ownerId));
      const userData = userDoc.data();
      const isPro = userData?.isPro || userData?.isFounder;

      if (isPro) {
        await addDoc(collection(db, "acoustics_logs"), {
          projectId: project_id,
          event,
          data: data || {},
          timestamp: timestamp || new Date().toISOString(),
          location: req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Unknown'
        });
        return res.json({ status: "echo_recorded" });
      } else {
        return res.json({ status: "discarded", reason: "pro_required" });
      }
    } catch (error) {
      console.error("Acoustics Error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
