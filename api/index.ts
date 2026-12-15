// Vercel serverless entry point for the Little AI backend.
//
// Vercel invokes this Express app as a serverless function for every
// /api/* request (see the rewrites in vercel.json). The app itself is
// defined in ../server.ts, which does not open a port when the VERCEL
// environment variable is present. No API key is required to run: chat
// works offline in the browser, and backend AI routes simply report
// that no provider key is configured.
import app from "../server";

export default app;
