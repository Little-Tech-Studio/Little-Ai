# Deploy Little AI (Node backend required)

This app is NOT a static-only site. The frontend calls relative `/api/*`
endpoints served by the Express backend in `server.ts`. Static hosting
alone (for example Netlify publish of `dist/`) will show the UI but the
AI will not answer, because there is no backend running.

## Before going live (required)

1. Rotate the old Gemini API key that was previously hardcoded in
   `server.ts`. The fixed copy no longer contains that fallback.
   Create a new key in Google Cloud and restrict it
   if possible.
2. Never commit a real key. Set it only as an environment secret on
   the host: `GEMINI_API_KEY`.
3. `/api/python/execute` is disabled by default in this copy. It only
   runs when `ALLOW_PYTHON_EXECUTION=true`. Leave it off on any
   public server.
4. The server listens on `process.env.PORT` (fallback 3000) and, in
   production (`NODE_ENV=production`), serves the built `dist/`
   folder itself.

## Render (free tier example)

1. Push this folder (without `node_modules/` and `dist/`) to a
   private GitHub repo.
2. In Render, create a Web Service from that repo. `render.yaml`
   in this folder sets:
   - Build: `npm install && npm run build`
     (`npm ci` fails because `package-lock.json` is incomplete.)
   - Start: `NODE_ENV=production node dist/server.cjs`
3. In Render > Environment, add `GEMINI_API_KEY` with the new key.
   Do not paste it in chat, code, or the repo.
4. Deploy, open the URL, check `/api/health`, then test Chat.
   The free tier may sleep; the first request can be slow.

## Vercel (free Hobby plan, no card)

`vercel.json` and `api/index.ts` in this folder are already configured:
Vercel serves the built frontend from `dist/` and runs the Express
backend from `server.ts` as a serverless function for `/api/*` (plus
`/auth/callback`). No provider API key is required to deploy: chat
works offline in the browser, and backend AI routes report that no
key is configured until one is added as a Vercel environment variable.

1. Push this folder (without `node_modules/` and `dist/`) to GitHub.
2. Go to vercel.com, sign in with GitHub, and choose
   "Add New > Project".
3. Import the GitHub repo. Vercel reads `vercel.json`, so keep the
   detected settings: Framework "Vite", Install Command
   `npm install`, Build Command and Output Directory `dist` as
   configured in the file. Root Directory stays `./`.
4. Do not add any environment variables (leave `GEMINI_API_KEY`
   unset; never set `ALLOW_PYTHON_EXECUTION`).
5. Click "Deploy". When it finishes, open the `*.vercel.app` URL,
   check `/api/health` returns `{"status":"ok",...}`, then test Chat.
6. For Google sign-in inside the app, add the new `*.vercel.app`
   domain under Firebase Console > Authentication > Settings >
   Authorized domains (see the Firebase section below).

Serverless limits to expect: each API request must finish within
60 seconds, request bodies are capped at about 4.5 MB by Vercel
(large base64 image uploads can fail), and in-memory/file-based
server data does not persist between requests.

## Local test

```bash
npm install
GEMINI_API_KEY=your_new_key npm run dev
```

Open http://localhost:3000 and test Chat. Do not share a real key.

## Notes

- Firebase auth/Firestore config lives in
  `firebase-applet-config.json` / `firestore.rules`. Deploying the
  Firestore rules is a separate step in the Firebase console.
- Build was verified on the fixed copy: `npm install` (697 packages),
  `npm run lint` passed, `npm run build` passed. Runtime, Gemini,
  and Firebase behaviour were not tested without a valid key.

## Firebase backend setup (Auth + Firestore sync)

The app already connects to Firebase project `coastal-furnace-0jlsj` (named Firestore
database `ai-studio-b58319c4-de3d-49ef-99f6-2db342b25e56`) from
`firebase-applet-config.json`. What still needs the project owner's Google sign-in:

1. Firebase Console > Authentication > Sign-in method: enable Google (and any
   other provider the app offers).
2. Firebase Console > Authentication > Settings > Authorized domains: add the
   live site domain (for example `effortless-cassata-fd7ef3.netlify.app`) and
   the Render domain once the backend is live, otherwise Google sign-in popups
   fail on those domains.
3. Deploy the repo's `firestore.rules` (owner-only read/write for signed-in
   users) to the named database. With the Firebase CLI signed in:
   `firebase deploy --only firestore --project coastal-furnace-0jlsj`
   (`firebase.json` / `.firebaserc` in this repo point the CLI at the named
   database and project.)

Firebase covers sign-in, chat history, snapshots, and memory sync. It does NOT
answer chat questions: live AI answers need the Gemini backend (Render service
above) or a Gemini key saved in the app's Settings on static hosting.
