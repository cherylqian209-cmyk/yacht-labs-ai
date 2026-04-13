import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import crypto from "crypto";
import Stripe from "stripe";
import OpenAI from 'openai';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, addDoc, setDoc, getDocs, query, orderBy, limit, startAfter, Timestamp } from 'firebase/firestore';
import { buildCheckoutSessionParams, resolvePlan, resolveStripeEnvironment, shouldAllowPromotionCodes } from './src/lib/checkoutConfig';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
const PUBLIC_GALLERY_CACHE_MS = 10 * 60 * 1000;

type PublicGalleryPayload = {
  items: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
    deployedAtMs: number | null;
    previewContent: string;
  }>;
  nextCursor: string | null;
};

const publicGalleryCache = new Map<string, { expiresAt: number; payload: PublicGalleryPayload }>();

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
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  // Auto-detect provider from available keys when LLM_PROVIDER is not explicitly set
  const autoProvider = openaiKey ? 'openai' : geminiKey ? 'gemini' : 'openai';
  const rawProvider = (process.env.LLM_PROVIDER || process.env.THINK_PROVIDER || autoProvider).toLowerCase();
  const provider = (rawProvider === 'gemini' ? 'gemini' : rawProvider === 'openai' ? 'openai' : null) as Provider | null;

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

const parseGalleryLimit = (raw: unknown) => {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 6;
  return Math.max(1, Math.min(24, Math.floor(parsed)));
};

const mapGalleryDoc = (id: string, raw: Record<string, any>) => {
  const deployedAt = raw?.deployedAt;
  const deployedAtMs =
    deployedAt && typeof deployedAt.toMillis === 'function'
      ? deployedAt.toMillis()
      : typeof raw?.deployedAtMs === 'number'
      ? raw.deployedAtMs
      : null;

  return {
    id,
    title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title : 'Untitled Build',
    description:
      typeof raw?.description === 'string' && raw.description.trim()
        ? raw.description
        : 'No description provided for this build.',
    status: typeof raw?.status === 'string' && raw.status.trim() ? raw.status : 'Live',
    deployedAtMs,
    previewContent:
      typeof raw?.previewContent === 'string'
        ? raw.previewContent
        : typeof raw?.content === 'string'
        ? raw.content
        : '',
  };
};

const readPublicGallery = async (cursorMs: number | null, pageSize: number): Promise<PublicGalleryPayload> => {
  const galleryCollection = collection(db, 'public_gallery');
  const deploymentsCollection = collection(db, 'deployments');

  const buildQuery = (sourceCollection: ReturnType<typeof collection>) =>
    cursorMs
      ? query(sourceCollection, orderBy('deployedAt', 'desc'), startAfter(Timestamp.fromMillis(cursorMs)), limit(pageSize + 1))
      : query(sourceCollection, orderBy('deployedAt', 'desc'), limit(pageSize + 1));

  let snapshot = await getDocs(buildQuery(galleryCollection));

  // Migration-safe fallback until public_gallery is fully populated.
  if (snapshot.empty && cursorMs === null) {
    snapshot = await getDocs(buildQuery(deploymentsCollection));
  }

  const docs = snapshot.docs.slice(0, pageSize);
  const items = docs.map((item) => mapGalleryDoc(item.id, item.data() as Record<string, any>));
  const tail = docs[docs.length - 1];
  const tailTimestamp = tail?.get('deployedAt');
  const nextCursor =
    snapshot.docs.length > pageSize && tailTimestamp && typeof tailTimestamp.toMillis === 'function'
      ? String(tailTimestamp.toMillis())
      : null;

  return {
    items,
    nextCursor,
  };
};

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

  app.get('/api/public-gallery', async (req, res) => {
    const pageSize = parseGalleryLimit(req.query.limit);
    const cursorMs = req.query.cursor ? Number(req.query.cursor) : null;
    const normalizedCursor = Number.isFinite(cursorMs as number) ? (cursorMs as number) : null;
    const cacheKey = `${pageSize}:${normalizedCursor ?? 'first'}`;
    const now = Date.now();
    const cached = publicGalleryCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
      return res.json(cached.payload);
    }

    try {
      const payload = await readPublicGallery(normalizedCursor, pageSize);
      publicGalleryCache.set(cacheKey, {
        payload,
        expiresAt: now + PUBLIC_GALLERY_CACHE_MS,
      });
      return res.json(payload);
    } catch (error: any) {
      console.error('Public gallery fetch failed:', error);
      return sendApiError(res, 500, 'PUBLIC_GALLERY_FETCH_FAILED', error?.message || 'Failed to fetch gallery');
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
