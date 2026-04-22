import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import Stripe from "stripe";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from './firebase-applet-config.json';
import crypto from 'crypto';
import { Octokit } from '@octokit/rest';
import { getInstallationAccessToken, createGithubAppJwt, listInstallationRepos, getRepoMetadata, createRepoFromInstallation, pushProjectFilesToRepo } from './src/lib/github-auth.js';
import { parseFiles } from './src/lib/parser.js';

// Initialize Firebase Admin with elevated privileges (bypasses security rules)
const app = admin.apps.length ? admin.app() : admin.initializeApp({
  projectId: firebaseConfig.projectId
});
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

// Middleware to verify Firebase Auth Token
async function checkAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty token' });
  }

  try {
    const decodedToken = await app.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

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

  // --- GitHub App Integration Routes ---

  // 1) Redirect to GitHub App installation
  app.get("/api/github/install/start", (req, res) => {
    const { projectId, userId, returnPath } = req.query;
    console.log(`[GitHub] Starting installation flow. User: ${userId}, Project: ${projectId}, ReturnPath: ${returnPath}`);

    const githubAppName = process.env.GITHUB_APP_NAME || "Yacht Labs";
    const slug = githubAppName.toLowerCase().replace(/\s+/g, '-');
    
    // Pass context in state
    const state = Buffer.from(JSON.stringify({ userId, projectId, returnPath: returnPath || '/studio/ship' })).toString('base64');
    res.redirect(`https://github.com/apps/${slug}/installations/new?state=${state}`);
  });

  // 2) Post-install landing route
  app.get("/api/github/setup", async (req, res) => {
    const { installation_id, setup_action, state } = req.query;
    console.log(`[GitHub] Setup URL landed. ID: ${installation_id}, Action: ${setup_action}, State: ${state}`);
    
    if (!installation_id) {
      console.error('[GitHub] Setup landed without installation_id');
      return res.status(400).send("Installation ID is missing");
    }

    let userId = null;
    let projectId = null;
    let returnPath = '/studio/ship'; // Default to ship

    if (state) {
      try {
        const decoded = JSON.parse(Buffer.from(state as string, 'base64').toString());
        userId = decoded.userId;
        projectId = decoded.projectId;
        returnPath = decoded.returnPath || '/studio/ship';
        console.log(`[GitHub] Decoded setup state: userId=${userId}, projectId=${projectId}, returnPath=${returnPath}`);
      } catch (e) {
        console.error('[GitHub] Failed to parse state:', e);
      }
    }

    try {
      // Fetch metadata from GitHub using App JWT
      const appJwt = createGithubAppJwt();
      const appOctokit = new Octokit({ auth: appJwt });
      const { data: installation } = await appOctokit.rest.apps.getInstallation({
        installation_id: parseInt(installation_id as string)
      });

      console.log(`[GitHub] Metadata for ${installation_id} account: ${(installation.account as any)?.login} (${(installation.account as any)?.type})`);

      // Upsert installation record
      const installationData: any = {
        githubInstallationId: parseInt(installation_id as string),
        githubAccountLogin: (installation.account as any)?.login || 'unknown',
        githubAccountType: (installation.account as any)?.type || 'User',
        isActive: true,
        updatedAt: new Date().toISOString()
      };

      if (userId) {
        installationData.userId = userId;
        console.log(`[GitHub] Associating installation ${installation_id} with user ${userId}`);
      } else {
        console.warn(`[GitHub] No userId in setup flow for installation ${installation_id}. Association must happen via UI link.`);
      }
      
      // If it's a new installation, set createdAt
      const instDoc = await db.collection('github_installations').doc(installation_id.toString()).get();
      if (!instDoc.exists) {
        installationData.createdAt = new Date().toISOString();
      }

      await db.collection('github_installations').doc(installation_id.toString()).set(installationData, { merge: true });
      console.log(`[GitHub] Installation ${installation_id} record upserted successfully`);
    } catch (error) {
      console.error('[GitHub] Error persisting installation in setup flow:', error);
    }

    // Send success message to parent window and close popup
    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              console.log('[GitHub] Sending message to opener');
              window.opener.postMessage({ 
                type: 'GITHUB_INSTALL_SUCCESS', 
                installation_id: '${installation_id}' 
              }, '*');
              window.close();
            } else {
              // Fallback for non-popup flows
              const origin = window.location.origin;
              const redirectUrl = \`\${origin}${returnPath}?github_setup=success&installation_id=\${installation_id}\${'${projectId}' ? '&project=' + '${projectId}' : ''}\`;
              window.location.href = redirectUrl;
            }
          </script>
          <div style="font-family: sans-serif; text-align: center; padding-top: 50px; background: #000; color: #fff; height: 100vh;">
            <h2>Installation Successful</h2>
            <p>Syncing with Yacht Labs...</p>
          </div>
        </body>
      </html>
    `);
  });

  // 3) User Auth callback (Optional/Placeholder)
  app.get("/api/github/callback", (req, res) => {
    const origin = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || `http://localhost:${PORT}`;
    res.redirect(`${origin}/studio/ship?github_auth=success`);
  });

  // 4) Webhook Handling
  app.post("/api/github/webhooks", express.json(), async (req, res) => {
    const signature = req.headers['x-hub-signature-256'] as string;
    const secret = process.env.GITHUB_WEBHOOK_SECRET;

    if (secret && signature) {
      const hmac = crypto.createHmac('sha256', secret);
      const digest = 'sha256=' + hmac.update(JSON.stringify(req.body)).digest('hex');
      if (signature !== digest) {
        return res.status(401).send('Invalid signature');
      }
    }

    const event = req.headers['x-github-event'];
    const payload = req.body;

    try {
      if (event === 'installation' || event === 'installation_repositories') {
        const { action, installation, repositories_added, repositories_removed } = payload;
        
        if (action === 'created' || action === 'new_permissions_accepted') {
          await db.collection('github_installations').doc(installation.id.toString()).set({
            githubInstallationId: installation.id,
            githubAccountLogin: installation.account.login,
            githubAccountType: installation.account.type,
            isActive: true,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } else if (action === 'deleted' || action === 'suspend') {
          await db.collection('github_installations').doc(installation.id.toString()).update({
            isActive: false,
            updatedAt: new Date().toISOString()
          });
        }
      }
    } catch (error) {
      console.error('Webhook processing error:', error);
    }

    res.status(200).send('OK');
  });

  // 5) List Installations for current user
  app.get("/api/github/installations", checkAuth, async (req: any, res) => {
    const userId = req.user.uid;
    console.log(`[GitHub] Listing installations for user: ${userId}`);
    try {
      const snapshot = await db.collection('github_installations')
        .where('isActive', '==', true)
        .where('userId', '==', userId)
        .get();
      
      const installations = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log(`[GitHub] Found ${installations.length} active installations for user ${userId}`);
      res.json(installations);
    } catch (error: any) {
      console.error('[GitHub] Error listing installations:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Helper to link installation to user if it exists but isn't linked
  app.post("/api/github/installations/link", checkAuth, async (req: any, res) => {
    const { githubInstallationId } = req.body;
    console.log(`[GitHub] Linking installation ${githubInstallationId} to user ${req.user.uid}`);
    try {
      await db.collection('github_installations').doc(githubInstallationId.toString()).set({
        userId: req.user.uid,
        isActive: true,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      res.json({ success: true });
    } catch (error: any) {
      console.error('[GitHub] Error linking installation:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // 6) List repositories for an installation
  app.get("/api/github/installations/:installationId/repos", checkAuth, async (req: any, res) => {
    const { installationId } = req.params;
    try {
      const repos = await listInstallationRepos(parseInt(installationId));
      
      res.json(repos.map(repo => ({
        name: repo.name,
        owner: repo.owner.login,
        full_name: repo.full_name,
        private: repo.private,
        default_branch: repo.default_branch,
        html_url: repo.html_url
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // 7) Create new repo
  app.post("/api/github/repos/create", checkAuth, async (req: any, res) => {
    const { installationId, repoName, description, private: isPrivate, projectId } = req.body;
    try {
      const repo = await createRepoFromInstallation(parseInt(installationId), repoName, description, isPrivate);
      
      // Auto-link if projectId is provided
      if (projectId) {
        const connectionId = `${projectId}_${installationId}`;
        await db.collection('github_repo_connections').doc(connectionId).set({
          projectId,
          installationId: installationId.toString(),
          owner: repo.owner.login,
          repo: repo.name,
          fullName: repo.full_name,
          defaultBranch: repo.default_branch,
          mode: 'created_by_yacht',
          updatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        });
      }

      res.json(repo);
    } catch (error: any) {
      console.error('Repo creation error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // 8) Link project to repo
  app.post("/api/github/repos/link", checkAuth, async (req: any, res) => {
    const { projectId, installationId, owner, repo } = req.body;
    try {
      const metadata = await getRepoMetadata(parseInt(installationId), owner, repo);
      
      const connectionId = `${projectId}_${installationId}`;
      const connection = {
        projectId,
        installationId: installationId.toString(),
        owner,
        repo,
        fullName: metadata.full_name,
        defaultBranch: metadata.default_branch,
        mode: 'linked_existing',
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      
      await db.collection('github_repo_connections').doc(connectionId).set(connection);
      res.json(connection);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  async function getGeneratedProjectFiles(projectId: string) {
    const projectDoc = await db.collection('projects').doc(projectId).get();
    if (!projectDoc.exists) throw new Error('Project not found');
    
    const projectData = projectDoc.data();
    let buildData;
    
    if (projectData?.activeBuildId) {
      const doc = await db.collection('projects').doc(projectId).collection('documents').doc(projectData.activeBuildId).get();
      if (doc.exists) buildData = doc.data();
    }
    
    if (!buildData) {
      const docs = await db.collection('projects').doc(projectId).collection('documents')
        .where('type', '==', 'launch_package')
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get();
      
      if (!docs.empty) buildData = docs.docs[0].data();
    }
    
    if (!buildData?.content) return [];
    
    const record = parseFiles(buildData.content);
    return Object.entries(record).map(([path, content]) => ({ path, content }));
  }

  // 9) Push files to repo
  app.post("/api/github/projects/:projectId/push", checkAuth, async (req: any, res) => {
    const { projectId } = req.params;
    const { commitMessage, branchMode, branchName } = req.body;
    
    try {
      const connections = await db.collection('github_repo_connections')
        .where('projectId', '==', projectId)
        .limit(1)
        .get();
      
      if (connections.empty) {
        return res.status(404).json({ error: 'No GitHub connection found for this project' });
      }
      
      const conn = connections.docs[0].data();
      const { installationId, owner, repo, defaultBranch } = conn;
      const targetBranch = (branchMode === 'new-branch' && branchName) ? branchName : defaultBranch;

      const files = await getGeneratedProjectFiles(projectId);
      if (files.length === 0) {
        return res.status(400).json({ error: 'No generated files found to push' });
      }

      await pushProjectFilesToRepo(
        parseInt(installationId),
        owner,
        repo,
        files,
        commitMessage || `Yacht Labs Export - ${new Date().toISOString()}`,
        targetBranch
      );

      await connections.docs[0].ref.update({
        lastPushAt: new Date().toISOString()
      });

      res.json({
        success: true,
        pushedFiles: files.length,
        repoUrl: `https://github.com/${owner}/${repo}`,
        branch: targetBranch
      });
    } catch (error: any) {
      console.error('GitHub Push Error:', error);
      res.status(500).json({ error: error.message });
    }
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
