# Little AI v3.2 — by Little Nova Studio

Little AI is an all-in-one AI platform by Little Nova Studio: Chat, Vision, Real-time Voice, Image Generation, Web-grounded Search, Google Workspace integration, and live Firebase synchronization.

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key. Never commit a real key.
3. Run the app:
   `npm run dev`

## Deploy

The app needs a Node backend: the frontend calls relative `/api/*` endpoints served by the Express backend in `server.ts`. Static hosting alone shows the UI but the AI will not answer.

See [DEPLOY.md](DEPLOY.md) for the Render setup: build `npm install && npm run build`, start `NODE_ENV=production node dist/server.cjs`, and set `GEMINI_API_KEY` only as a secret on the host.
