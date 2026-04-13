<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/c7880c17-d4cd-49ec-af62-65c820645dfa

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Firestore permissions troubleshooting (Think / Build)

This app uses a named Firestore database (`firestoreDatabaseId`) instead of only `(default)`.

- Config source: [`firebase-applet-config.json`](./firebase-applet-config.json)
- Named DB used by app: `ai-studio-c7880c17-d4cd-49ec-af62-65c820645dfa`

If you see **"Missing or insufficient permissions"** in Think or Build, make sure rules are deployed to the named DB, not just `(default)`:

```bash
firebase deploy --only firestore --project gen-lang-client-0420641394
```

This repository includes a `firebase.json` mapping so the deploy command targets the named Firestore database with `firestore.rules`.
