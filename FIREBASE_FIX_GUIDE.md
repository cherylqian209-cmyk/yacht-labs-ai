# Fixing Firebase "auth/operation-not-allowed" Error

The error `Firebase: Error (auth/operation-not-allowed)` occurs when you try to use a sign-in method (like Google) that is not enabled for your project.

### How to Fix:

1. **Go to the Firebase Console**:
   Visit [console.firebase.google.com](https://console.firebase.google.com/) and select your project (`gen-lang-client-0420641394`).

2. **Navigate to Authentication**:
   In the left-hand menu, click on **Build** and then **Authentication**.

3. **Go to Sign-in method**:
   Click on the **Sign-in method** tab at the top.

4. **Add/Enable Google**:
   - If you haven't added any providers, click **Get Started**.
   - Click **Add new provider** (if you've already started).
   - Select **Google**.
   - Toggle the **Enable** switch to ON.
   - Enter your public-facing name and support email (usually your own email).
   - Click **Save**.

5. **Restart your application**:
   Refresh your browser tab or restart your development server.

### Why is this happening?
Firebase requires you to explicitly toggle on which login methods you want to support for security and policy reasons.

---

# Fixing GitHub "PERMISSION_DENIED" Error

The error `Error: 7 PERMISSION_DENIED: Missing or insufficient permissions` on the server usually means the Service Account running the backend does not have the necessary IAM roles to access your Firestore database.

### How to Fix:

1. **Go to GCP IAM Console**:
   Visit [console.cloud.google.com/iam-admin/iam](https://console.cloud.google.com/iam-admin/iam) and select your project.

2. **Find the Service Account**:
   Look for the service account that looks like `[PROJECT_NUMBER]-compute@developer.gserviceaccount.com` or similar.

3. **Edit Permissions**:
   - Click the pencil icon (Edit Principal) next to the service account.
   - Click **Add Another Role**.
   - Search for and select **Cloud Datastore User**.
   - (Optional but recommended) Add **Firebase Admin SDK Administrator Service Agent**.
   - Click **Save**.

4. **Wait a few minutes**:
   IAM changes can take up to 60 seconds to propagate.
