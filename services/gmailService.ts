import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { parseGeminiError } from './geminiService';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request actual granular Workspace scopes
provider.addScope('https://www.googleapis.com/auth/gmail.readonly');
provider.addScope('https://www.googleapis.com/auth/gmail.send');
provider.addScope('https://www.googleapis.com/auth/gmail.modify');

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Try to check if token exists or reset
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Start Google sign-in popup
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve access token from Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
      console.warn('Gmail sign-in popup closed by user.');
      return null;
    }
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutGmail = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

export interface GmailMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  body: string;
  labels: string[];
}

// Decoding Gmail body payload safely
const decodeBase64 = (str: string) => {
  try {
    return decodeURIComponent(
      atob(str.replace(/-/g, '+').replace(/_/g, '/'))
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
  } catch (e) {
    try {
      return atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    } catch {
      return 'Body parsing failed... Code format not standard.';
    }
  }
};

const extractBody = (payload: any): string => {
  if (!payload) return '';
  if (payload.body && payload.body.data) {
    return decodeBase64(payload.body.data);
  }
  if (payload.parts && payload.parts.length) {
    // Look for text/html first, then text/plain
    const htmlPart = payload.parts.find((part: any) => part.mimeType === 'text/html');
    if (htmlPart && htmlPart.body && htmlPart.body.data) {
      return decodeBase64(htmlPart.body.data);
    }
    const plainPart = payload.parts.find((part: any) => part.mimeType === 'text/plain');
    if (plainPart && plainPart.body && plainPart.body.data) {
      return decodeBase64(plainPart.body.data);
    }
    // Recursive search for deeper parts (e.g. multipart/alternative)
    for (const part of payload.parts) {
      const nestedBody = extractBody(part);
      if (nestedBody) return nestedBody;
    }
  }
  return '';
};

// Fetch list of last 20 messages and hydrate details
export const fetchInbox = async (maxResults = 15): Promise<GmailMessage[]> => {
  const token = getAccessToken();
  if (!token) throw new Error('Permission denied. Please verify Gmail Link.');

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error('Gmail api reports connection issues. Please recheck authority token.');
  }

  const listData = await res.json();
  if (!listData.messages || listData.messages.length === 0) {
    return [];
  }

  const hydrated = await Promise.all(
    listData.messages.map(async (msgRef: { id: string }) => {
      try {
        const detailRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgRef.id}?format=full`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!detailRes.ok) return null;
        const details = await detailRes.json();

        const headers = details.payload?.headers || [];
        const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || 'Unknown Sender';
        const toHeader = headers.find((h: any) => h.name.toLowerCase() === 'to')?.value || 'Me';
        const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
        const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date')?.value || '';

        const body = extractBody(details.payload) || details.snippet || '';

        return {
          id: details.id,
          threadId: details.threadId,
          from: fromHeader,
          to: toHeader,
          subject: subjectHeader,
          date: dateHeader,
          snippet: details.snippet || '',
          body,
          labels: details.labelIds || [],
        };
      } catch (err) {
        console.error('Error hydrating mail', msgRef.id, err);
        return null;
      }
    })
  );

  return hydrated.filter((m): m is GmailMessage => m !== null);
};

// Send an email (creates a base64url MIME payload)
export const sendEmailMessage = async (to: string, subject: string, bodyContent: string): Promise<boolean> => {
  const token = getAccessToken();
  if (!token) throw new Error('Unauthenticated Gmail session.');

  const cleanBody = bodyContent.replace(/\n/g, '<br/>');

  const mimeMessage = [
    `To: ${to}`,
    `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
    `Content-Type: text/html; charset=utf-8`,
    `MIME-Version: 1.0`,
    '',
    cleanBody,
  ].join('\r\n');

  const encodedMessage = btoa(unescape(encodeURIComponent(mimeMessage)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodedMessage }),
  });

  return res.ok;
};

// Trash/delete a message
export const trashEmailMessage = async (messageId: string): Promise<boolean> => {
  const token = getAccessToken();
  if (!token) throw new Error('Unauthenticated Gmail session.');

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  return res.ok;
};

// AI assistant draft creator via server proxy
export const generateSmartDraft = async (
  originalEmail: GmailMessage | string | null,
  userInstruction: string
): Promise<string> => {
  try {
    const formattedEmail = typeof originalEmail === 'object' && originalEmail !== null 
      ? originalEmail 
      : { subject: String(originalEmail || ''), snippet: String(originalEmail || ''), body: String(originalEmail || ''), from: '', to: '', date: '', id: '', threadId: '', labels: [] };

    const res = await fetch("/api/generate-email-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        originalEmail: formattedEmail,
        userInstruction
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw parseGeminiError(data);

    return data.draft || 'Could not generate AI draft. Please try again.';
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};
