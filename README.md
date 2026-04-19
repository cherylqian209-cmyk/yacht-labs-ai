<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Yacht Labs

A multimodal content studio for creators — powered by Gemini AI. Yacht Labs brings together AI inference, content synthesis, deployment automation, visual editing, and design tooling in a single, unified workspace.

---

## History

Yacht Labs started as an experiment to give creators a single AI-powered workspace for the full content lifecycle: from idea to shipped product. Early development established the core architecture — Firebase auth, a Gemini-backed synthesis engine, and a modular studio layout. Over successive releases the platform grew to include:

- **Stable Release** — core studio launched with Inference, Synthesis, and Kinetics modules
- **Visual Editor** — AI-powered editing added to the Edit module
- **Design System** — component library and blueprint tooling in the Architect Lab
- **Gallery & Marketplace** — public deployment gallery and community marketplace
- **Outreach Tracker** — lead management with thread-based navigation
- **Background Task Tracking** — floating progress indicator for long-running AI jobs
- **Subscription & Billing** — Stripe integration for Free and Pro plans
- **About Page & Social Proof** — landing page expanded with company logos and team page
- **Firestore Schema & Rules** — enhanced logging, feedback, and deployment tracking

The project is actively developed; see [`BUGS.md`](BUGS.md) for the current task backlog.

---

## Features

| Module | Route | Description |
|---|---|---|
| **Workbench** | `/studio` | Project dashboard and overview |
| **Think** (Accelerator Lab) | `/studio/think` | AI inference and prompt exploration |
| **Build** (Assembler Lab) | `/studio/build` | AI-driven content and app synthesis |
| **Ship** (Distribution Engine) | `/studio/ship` | Deploy and preview builds |
| **Edit** (Visual Studio) | `/studio/edit` | AI-powered visual editor |
| **Design** (Architect Lab) | `/studio/design` | Design system and component blueprints |
| **Marketplace** | `/studio/marketplace` | Community templates and assets |
| **Settings** | `/studio/settings` | Account, subscription, and preferences |

Public pages: `/gallery`, `/blog`, `/docs`, `/about`, `/marketplace`

---

## Tech Stack

- **Frontend** — React 19, TypeScript, Vite, Tailwind CSS v4
- **AI** — Google Gemini (`@google/genai`)
- **Backend** — Express.js (served via `server.ts`)
- **Database & Auth** — Firebase (Firestore + Google Auth)
- **Payments** — Stripe
- **UI** — Framer Motion, Lucide React, Recharts, D3, dnd-kit

---

## Run Locally

**Prerequisites:** Node.js 18+

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment template and fill in your keys:
   ```bash
   cp .env.example .env.local
   ```

   | Variable | Description |
   |---|---|
   | `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/app/apikey) API key |
   | `APP_URL` | Local URL, e.g. `http://localhost:5173` |
   | `STRIPE_SECRET_KEY` | Stripe secret key (optional for local dev) |

3. Start the dev server:
   ```bash
   npm run dev
   ```

   The app runs at `http://localhost:5173` by default.

---

## Build & Deploy

```bash
# Type-check
npm run lint

# Production build (Vite + server bundle)
npm run build

# Start production server
npm start
```

The build outputs a `dist/` folder with the static frontend and a bundled `dist/server.cjs` for the Express backend.

---

## Project Structure

```
src/
├── components/        # Shared UI components
│   └── automation/    # Workflow, execution, and growth sub-components
├── contexts/          # React context (TaskContext for background jobs)
├── lib/               # Utilities (Gemini, Firebase, Stripe, analytics)
├── pages/             # Route-level page components
├── App.tsx            # Root router and sidebar layout
└── main.tsx           # Entry point
server.ts              # Express API server
firebase-blueprint.json
firestore.rules
```

---

## View in AI Studio

[https://ai.studio/apps/c7880c17-d4cd-49ec-af62-65c820645dfa](https://ai.studio/apps/c7880c17-d4cd-49ec-af62-65c820645dfa)
