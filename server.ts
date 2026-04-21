import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import Stripe from "stripe";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from './firebase-applet-config.json';

// Initialize Firebase Admin with elevated privileges (bypasses security rules)
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId
  });
}

const db = getFirestore(firebaseConfig.firestoreDatabaseId || '(default)');

let stripeClient: Stripe | null = null;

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

  // Stripe webhook needs raw body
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
        const userId = session.client_reference_id;
        
        // Differentiate plan by amount or metadata if available
        // Founder is $29 (2900 cents), Pro is $99 (9900 cents)
        const amount = session.amount_total || 0;
        const isFounder = amount > 2000 && amount < 5000;
        const plan = isFounder ? 'founder' : 'pro';

        if (userId) {
          await db.collection('users').doc(userId).set({
            plan: plan,
            isPro: true,
            isFounder: isFounder,
            stripeCustomerId: session.customer,
            stripeSubscriptionId: session.subscription,
            updatedAt: new Date().toISOString()
          }, { merge: true });
          console.log(`Upgraded user ${userId} to ${plan} via webhook`);
        }
      } else if (event.type === 'customer.subscription.deleted') {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;
        
        // Find user by customerId
        const snapshot = await db.collection('users').where('stripeCustomerId', '==', customerId).get();
        
        if (!snapshot.empty) {
          const userDoc = snapshot.docs[0];
          await userDoc.ref.update({
            isPro: false,
            isFounder: false,
            plan: 'free',
            updatedAt: new Date().toISOString()
          });
          console.log(`Downgraded user ${userDoc.id} due to subscription deletion`);
        }
      }
    } catch (error) {
      console.error('Error processing webhook:', error);
      return res.status(500).send('Internal Server Error');
    }

    res.json({ received: true });
  });

  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/create-checkout-session", async (req, res) => {
    const { priceId, userId, plan } = req.body;
    
    const finalPriceId = priceId || (plan === 'pro' ? process.env.STRIPE_PRICE_ID_PRO : process.env.STRIPE_PRICE_ID_FREE);
    
    if (!finalPriceId || !userId) {
      return res.status(400).json({ error: "Missing priceId or userId. Please ensure STRIPE_PRICE_ID_PRO is set in secrets." });
    }

    try {
      const stripe = getStripe();
      const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
      
      const session = await stripe.checkout.sessions.create({
        line_items: [
          {
            price: finalPriceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${origin}/studio/success?plan=${plan || 'pro'}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/studio`,
        client_reference_id: userId,
        metadata: {
          userId: userId,
          plan: plan || 'pro'
        }
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe Session Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/create-portal-session", async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "Missing userId" });
    }

    try {
      const userDoc = await db.collection("users").doc(userId).get();
      const userData = userDoc.data();
      const customerId = userData?.stripeCustomerId;

      if (!customerId) {
        return res.status(400).json({ error: "No Stripe customer found for this user. Please complete a checkout first." });
      }

      const stripe = getStripe();
      const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
      
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${origin}/studio/settings`,
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe Portal Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Serve runtime config for the frontend
  app.get("/config.js", (req, res) => {
    res.type("application/javascript");
    res.send(`
      window.process = window.process || {};
      window.process.env = window.process.env || {};
      window.process.env.GEMINI_API_KEY = ${JSON.stringify(process.env.GEMINI_API_KEY || "")};
      window.process.env.API_KEY = ${JSON.stringify(process.env.GEMINI_API_KEY || process.env.API_KEY || "")};
    `);
  });

  app.post("/api/acoustics/echo", async (req, res) => {
    const { project_id, event, data, timestamp } = req.body;
    
    if (!project_id || !event) {
      return res.status(400).json({ error: "Missing project_id or event" });
    }

    try {
      // 1. Get Project Owner
      const projectDoc = await db.collection("projects").doc(project_id).get();
      if (!projectDoc.exists) {
        return res.status(404).json({ error: "Project not found" });
      }
      const ownerId = projectDoc.data()?.ownerId;

      if (!ownerId) {
        return res.status(400).json({ error: "Project has no owner" });
      }

      // 2. Check if Owner is Pro/Founder
      const userDoc = await db.collection("users").doc(ownerId).get();
      const userData = userDoc.data();
      const isPro = userData?.isPro || userData?.isFounder;

      if (isPro) {
        // 3. Save to acoustics_logs
        await db.collection("acoustics_logs").add({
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

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from dist/
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    
    // SPA fallback: serve index.html for all non-file requests
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
