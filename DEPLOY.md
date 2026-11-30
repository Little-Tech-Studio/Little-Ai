# Deploy Little AI (Node backend required)

This app is NOT a static-only site. The frontend calls relative `/api/*`
endpoints served by the Express backend in `server.ts`. Static hosting
alone (for example Netlify publish of `dist/`) will show the UI but the
AI will not answer, because there is no backend running.

## Before going live (required)

1. Rotate the old Gemini API key that was previously hardcoded in
   `server.ts`. The fixed copy no longer contains that fallback.
   Create a new key in Google AI Studio / Google Cloud and restrict it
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
