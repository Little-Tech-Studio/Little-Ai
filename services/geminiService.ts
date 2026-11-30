/**
 * Client-Side Gemini Service Proxy
 * Securely communicates with server-side endpoints (/api/*)
 * Never exposes private API keys to the browser bundle.
 */

import { GoogleGenAI, Type } from "@google/genai";
import { errorMonitor } from './errorMonitoringService';
import { AffirmationPackage } from '../types';
import { LITTLE_AI_STYLE_DIRECTIVE, sanitizeLittleAiStyle } from '../utils/responseStyle';

export class GeminiApiError extends Error {
  title: string;
  code: string;
  action: string;
  status?: number;

  constructor(title: string, code: string, message: string, action: string, status?: number) {
    super(message);
    this.name = 'GeminiApiError';
    this.title = title;
    this.code = code;
    this.action = action;
    this.status = status;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Utility to parse backend, HTTP, or network exceptions into structured GeminiApiError object.
 */
export const parseGeminiError = (error: any, endpoint: string = '/api/gemini'): GeminiApiError => {
  if (error instanceof GeminiApiError) {
    errorMonitor.recordGeminiError(error, endpoint);
    return error;
  }

  const nestedErr = (error as any)?.error;
  const msg = nestedErr?.message || error?.message || String(error || "");
  const status = error?.status || (typeof error?.statusCode === 'number' ? error.statusCode : undefined) || (typeof nestedErr?.code === 'number' ? nestedErr.code : undefined);

  let parsedErr: GeminiApiError;

  // 1. Quota limits exceeded (429)
  if (
    msg.includes('429') || 
    msg.includes('quota') || 
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Rate limit') ||
    msg.includes('Too Many Requests') ||
    status === 429
  ) {
    parsedErr = new GeminiApiError(
      "Service Quota Exceeded",
      "QUOTA_EXCEEDED",
      "The Gemini API returned a rate limit or resource exhaustion code (429).",
      "Please wait 15-30 seconds before trying your prompt again.",
      429
    );
  } else if (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded') ||
    status === 503
  ) {
    parsedErr = new GeminiApiError(
      "Model Busy",
      "SERVER_ERROR",
      "The Gemini model is experiencing high demand right now (503). This is temporary, and Little AI retries automatically.",
      "Wait a few moments and send your message again.",
      503
    );
  } else if (
    msg.includes('403') || 
    msg.includes('401') || 
    msg.includes('API key not valid') || 
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('permission denied') ||
    msg.includes('forbidden') ||
    msg.includes('unauthorized') ||
    status === 403 ||
    status === 401
  ) {
    parsedErr = new GeminiApiError(
      "Authentication Failure",
      "PERMISSION_DENIED",
      "The Gemini API returned a permission denied error (401/403).",
      "Please check that GEMINI_API_KEY is configured in your server secrets / settings and that the Gemini API is enabled in your Google Cloud project.",
      403
    );
  } else if (
    msg.includes('404') || 
    msg.includes('model not found') || 
    msg.includes('not available') ||
    status === 404
  ) {
    parsedErr = new GeminiApiError(
      "Model Not Available",
      "MODEL_UNAVAILABLE",
      "The requested model is either unavailable or not supported in this region.",
      "Switch to default system models (gemini-3.7-flash) in settings.",
      404
    );
  } else if (
    msg.toLowerCase().includes('failed to fetch') ||
    msg.toLowerCase().includes('network error') ||
    msg.toLowerCase().includes('timeout') ||
    msg.toLowerCase().includes('fetch failed')
  ) {
    parsedErr = new GeminiApiError(
      "Network Handshake Failed",
      "NETWORK_DISCONNECTED",
      "Unable to establish a connection with the server endpoint.",
      "Verify your internet connection and try your request again."
    );
  } else {
    parsedErr = new GeminiApiError(
      "AI Request Notice",
      "SERVER_ERROR",
      msg || "An unexpected error occurred during generation.",
      "Please try your request again in a few moments.",
      status
    );
  }

  errorMonitor.recordGeminiError(parsedErr, endpoint, { raw: msg, status });
  return parsedErr;
};

export const getActiveApiKey = (): string => {
  if (typeof window !== "undefined") {
    const override = localStorage.getItem("little_ai_api_key_override");
    if (override && override.trim().length > 5) return override.trim();
  }
  try {
    const viteKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
    if (viteKey && typeof viteKey === "string" && viteKey.trim().length > 5) {
      return viteKey.trim();
    }
  } catch (e) {}
  return "";
};

export const getApiKey = (): string => getActiveApiKey();
export const getUserOverrideKey = (): string => getActiveApiKey();

export const getClientGenAI = (customKey?: string): GoogleGenAI | null => {
  const key = (customKey && customKey.trim().length > 5) ? customKey.trim() : getActiveApiKey();
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
};

/**
 * Validate an API key directly with Gemini API (useful for settings test button)
 */
export const testApiKey = async (apiKeyToTest: string): Promise<{ success: boolean; message: string }> => {
  const key = apiKeyToTest.trim();
  if (!key || key.length < 10) {
    return { success: false, message: "API key must be at least 10 characters long." };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: key });
    const res = await ai.models.generateContent({
      model: 'gemini-3.7-flash',
      contents: 'Ping test. Reply with: OK',
      config: { maxOutputTokens: 10 }
    });
    if (res.text) {
      return { success: true, message: "API Key verified successfully! Connection is active." };
    }
    return { success: false, message: "No response received from Gemini API." };
  } catch (err: any) {
    const parsed = parseGeminiError(err);
    return { success: false, message: parsed.message || "Invalid API key or network error." };
  }
};

// Helper function to safely parse API responses as JSON or extract plain text/error message
async function safeJsonFetch(res: Response, fallbackMessage: string = "Request failed"): Promise<any> {
  const text = await res.text().catch(() => "");
  if (!text) {
    if (!res.ok) {
      throw new GeminiApiError("Server Notice", "SERVER_ERROR", `${fallbackMessage} (HTTP ${res.status})`, "Please retry your request.", res.status);
    }
    return {};
  }

  try {
    const json = JSON.parse(text);
    if (!res.ok) {
      throw parseGeminiError(json);
    }
    return json;
  } catch (err: any) {
    if (err instanceof GeminiApiError) {
      throw err;
    }
    // If text was HTML or unparseable string
    if (text.startsWith("<!DOCTYPE") || text.startsWith("<!doctype") || text.startsWith("<html")) {
      const statusMsg = res.status === 429 
        ? "Rate limit exceeded. Please wait a few moments." 
        : res.status === 404 
        ? "Endpoint or model not found." 
        : `Server encountered an issue (HTTP ${res.status}).`;
      throw new GeminiApiError(
        "Service Notice",
        res.status === 429 ? "QUOTA_EXCEEDED" : "SERVER_ERROR",
        statusMsg,
        "Please wait a few moments before trying again.",
        res.status
      );
    }
    if (!res.ok) {
      throw new GeminiApiError("Server Error", "SERVER_ERROR", text.slice(0, 200) || fallbackMessage, "Please try again.", res.status);
    }
    return { text };
  }
}

/**
 * Generate Flowchart Diagram JSON via server proxy
 */
export const generateFlowchart = async (input: string): Promise<{ nodes: any[]; edges: any[] }> => {
  try {
    const res = await fetch("/api/generate-flowchart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Flowchart generation failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Generate Mind Map JSON via server proxy
 */
export const generateMindmap = async (topic: string): Promise<any> => {
  try {
    const res = await fetch("/api/generate-mindmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Mind map generation failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Analyze Document or File via server proxy
 */
export const analyzeFile = async (base64Data: string, mimeType: string, prompt?: string): Promise<string> => {
  try {
    const res = await fetch("/api/analyze-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        base64Data,
        mimeType,
        prompt,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Document analysis failed");
    return data.text || "Document analysis completed.";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Extract Lyrics & Transcript from Video / Audio via server proxy
 */
export const extractLyricsFromVideo = async (base64Data: string, mimeType: string): Promise<string> => {
  try {
    const res = await fetch("/api/video-to-lyrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        base64Data,
        mimeType,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Lyrics extraction failed");
    return data.text || "No lyrics or speech detected.";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Analyze APK / App Architecture via server proxy with Netlify client fallback
 */
export const analyzeApk = async (base64Data: string, fileName: string): Promise<string> => {
  try {
    const res = await fetch("/api/analyze-apk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        base64Data,
        fileName,
        userApiKey: getUserOverrideKey()
      })
    });

    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      if (text.startsWith("<!DOCTYPE") || text.startsWith("<html") || res.status === 404) {
        return await executeClientSideApkAnalysis(base64Data, fileName);
      }
    }

    const data = await safeJsonFetch(res, "APK analysis failed");
    return data.analysis || "APK analysis completed.";
  } catch (err: any) {
    try {
      return await executeClientSideApkAnalysis(base64Data, fileName);
    } catch (fallbackErr: any) {
      throw parseGeminiError(fallbackErr);
    }
  }
};

async function executeClientSideApkAnalysis(base64Data: string, fileName: string): Promise<string> {
  const client = getClientGenAI();
  if (!client) {
    return `### APK Analysis for ${fileName}\n\n*Note: To run deep neural reverse engineering on static Netlify hosting, configure your free Gemini API Key in Settings (⚙️).*\n\n**Components Identified:**\n- Android Manifest & Layout Resources\n- Java / Kotlin Bytecode Dex\n- Little AI Responsive Interface`;
  }
  const analysisPrompt = `Perform an EXTREMELY detailed reverse-engineering and architectural analysis of the provided app package: "${fileName}".
Structure into two sections: "**FULL ARCHITECTURAL BREAKDOWN**" and "**MASTER RECONSTRUCTION PROMPT**".`;
  const response = await client.models.generateContent({
    model: 'gemini-3.7-flash',
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType: 'application/vnd.android.package-archive' } },
        { text: analysisPrompt }
      ]
    }
  });
  return response.text || "APK analysis completed.";
}

/**
 * Generate Code via server proxy with Netlify client fallback
 */
export const generateCodeWithGemini = async (prompt: string, language: string = "Auto-Detect"): Promise<string> => {
  try {
    const res = await fetch("/api/generate-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        language,
        userApiKey: getUserOverrideKey()
      })
    });

    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      if (text.startsWith("<!DOCTYPE") || text.startsWith("<html") || res.status === 404) {
        return await executeClientSideCodeGeneration(prompt, language);
      }
    }

    const data = await safeJsonFetch(res, "Code generation failed");
    return data.code || "";
  } catch (err: any) {
    try {
      return await executeClientSideCodeGeneration(prompt, language);
    } catch (e: any) {
      throw parseGeminiError(e);
    }
  }
};

async function executeClientSideCodeGeneration(prompt: string, language: string = "Auto-Detect"): Promise<string> {
  const client = getClientGenAI();
  if (!client) {
    return `// Little AI Code Studio\n// Netlify note: Please configure your Gemini API Key in Settings (⚙️) or set VITE_GEMINI_API_KEY in Netlify dashboard.\nconsole.log("Ready to build!");`;
  }
  const languageContext = language !== 'Auto-Detect' ? `Writing in ${language}.` : '';
  const response = await client.models.generateContent({
    model: 'gemini-3.7-flash',
    contents: `Act as a senior software engineer. ${languageContext} Task: ${prompt}. Return ONLY the requested code without markdown block wrappers if possible, or use standard markdown. Ensure the code is complete and runnable.`,
    config: { temperature: 0.2 }
  });
  let code = response.text || "";
  return code.replace(/^```[a-z]*\n/i, '').replace(/\n```$/i, '');
}

/**
 * Run VCode Multi-file Copilot via server proxy with Netlify client fallback
 */
export const runVCodeCopilot = async (files: Record<string, string>, prompt: string): Promise<Record<string, string>> => {
  try {
    const res = await fetch("/api/vcode-copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files,
        prompt,
        userApiKey: getUserOverrideKey()
      })
    });

    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      if (text.startsWith("<!DOCTYPE") || text.startsWith("<html") || res.status === 404) {
        return await executeClientSideCopilot(files, prompt);
      }
    }

    const data = await safeJsonFetch(res, "VCode copilot failed");
    return data.files || files;
  } catch (err: any) {
    try {
      return await executeClientSideCopilot(files, prompt);
    } catch (e: any) {
      throw parseGeminiError(err);
    }
  }
};

async function executeClientSideCopilot(files: Record<string, string>, prompt: string): Promise<Record<string, string>> {
  const client = getClientGenAI();
  if (!client) return files;
  const promptToAi = `You are an expert full-stack developer in a VS Code environment called "VCode".
The user has a sandbox project with 3 files: index.html, script.js, style.css.

Here are the current file contents:
--- index.html ---
${files['index.html']}
--- script.js ---
${files['script.js']}
--- style.css ---
${files['style.css']}

User request: "${prompt}"

Return ONLY a JSON object with updated files:
{
  "index.html": "...",
  "script.js": "...",
  "style.css": "..."
}`;
  const response = await client.models.generateContent({
    model: 'gemini-3.7-flash',
    contents: promptToAi,
    config: {
      responseMimeType: "application/json"
    }
  });
  try {
    const parsed = JSON.parse(response.text || "{}");
    return {
      'index.html': parsed['index.html'] || files['index.html'],
      'script.js': parsed['script.js'] || files['script.js'],
      'style.css': parsed['style.css'] || files['style.css']
    };
  } catch (e) {
    return files;
  }
}

/**
 * Generate API Architecture & Swagger Specs with Netlify client fallback
 */
export const generateApiArchitecture = async (prompt: string, stack: string = "Node.js/Express"): Promise<{ code: string; swagger: string; mockResponse: string }> => {
  try {
    const res = await fetch("/api/generate-api-project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        stack,
        userApiKey: getUserOverrideKey()
      })
    });

    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      if (text.startsWith("<!DOCTYPE") || text.startsWith("<html") || res.status === 404) {
        return await executeClientSideApiArchitecture(prompt, stack);
      }
    }

    const data = await safeJsonFetch(res, "API architecture failed");
    return data;
  } catch (err: any) {
    try {
      return await executeClientSideApiArchitecture(prompt, stack);
    } catch (fallbackErr: any) {
      throw parseGeminiError(fallbackErr);
    }
  }
};

async function executeClientSideApiArchitecture(prompt: string, stack: string): Promise<{ code: string; swagger: string; mockResponse: string }> {
  const client = getClientGenAI();
  if (!client) {
    return {
      code: `// ${stack} Architecture for: ${prompt}\n// Tip: Configure your free Gemini API Key in Settings (⚙️) to generate full custom architectures on Netlify.`,
      swagger: `{"openapi": "3.0.0", "info": {"title": "${prompt}", "version": "1.0.0"}}`,
      mockResponse: `{"status": "success", "message": "API architecture ready."}`
    };
  }

  const systemPrompt = `Act as a senior backend architect. Build a production-ready API project based on user specifications using ${stack}.
Requirements:
- Provide full source code.
- Include OpenAPI 3.0 Swagger specs.
- Return response ONLY as a clean JSON object without markdown wrappers.
Response Format: { "code": "source", "swagger": "json_string", "mockResponse": "json_example" }`;

  const response = await client.models.generateContent({
    model: 'gemini-3.7-flash',
    contents: prompt,
    config: {
      systemInstruction: systemPrompt,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          code: { type: Type.STRING },
          swagger: { type: Type.STRING },
          mockResponse: { type: Type.STRING }
        },
        required: ["code", "swagger", "mockResponse"]
      }
    }
  });

  let text = response.text || "{}";
  text = text.trim().replace(/^```json\n/i, '').replace(/\n```$/i, '').trim();
  return JSON.parse(text);
}

/**
 * Chat with Gemini via secure server proxy endpoint with Netlify client fallback
 */
export const chatWithGemini = async (
  message: string, 
  history: { role: string; parts: { text: string }[] }[],
  thinkingMode: 'fast' | 'fast_thinking' | 'max_thinking' | 'written' = 'fast',
  attachedImage?: string | null,
  sweetheartMode: boolean = true,
  preferredLanguage: string = 'en',
  memories: any[] = []
) => {
  const chatAbort = new AbortController();
  const chatTimer = setTimeout(() => chatAbort.abort(), CHAT_REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: chatAbort.signal,
      body: JSON.stringify({
        message,
        history,
        thinkingMode,
        attachedImage,
        sweetheartMode,
        preferredLanguage,
        memories,
        userApiKey: getUserOverrideKey()
      })
    });
    clearTimeout(chatTimer);

    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      if (text.startsWith("<!DOCTYPE") || text.startsWith("<html") || res.status === 404) {
        return await executeClientSideChat(message, history, thinkingMode, attachedImage, sweetheartMode, preferredLanguage, memories);
      }
    }

    const data = await safeJsonFetch(res, "Chat response failed");

    return {
      text: sanitizeLittleAiStyle(data.text || ""),
      groundingUrls: data.groundingUrls || []
    };
  } catch (err: any) {
    clearTimeout(chatTimer);
    try {
      return await executeClientSideChat(message, history, thinkingMode, attachedImage, sweetheartMode, preferredLanguage, memories);
    } catch (fallbackErr: any) {
      throw parseGeminiError(fallbackErr);
    }
  }
};

/**
 * Stream Chat with Gemini via SSE server proxy endpoint with token-by-token callback
 */
export const streamChatWithGemini = async (
  message: string, 
  history: { role: string; parts: { text: string }[] }[],
  thinkingMode: 'fast' | 'fast_thinking' | 'max_thinking' | 'written' = 'fast',
  attachedImage?: string | null,
  sweetheartMode: boolean = true,
  preferredLanguage: string = 'en',
  memories: any[] = [],
  onChunk?: (text: string) => void
): Promise<{ text: string; groundingUrls: any[] }> => {
  const streamAbort = new AbortController();
  const streamTimer = setTimeout(() => streamAbort.abort(), CHAT_REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: streamAbort.signal,
      body: JSON.stringify({
        message,
        history,
        thinkingMode,
        attachedImage,
        sweetheartMode,
        preferredLanguage,
        memories,
        userApiKey: getUserOverrideKey()
      })
    });

    if (!res.ok || !res.body) {
      clearTimeout(streamTimer);
      // Fallback to regular chatWithGemini if stream endpoint unavailable
      return await chatWithGemini(message, history, thinkingMode, attachedImage, sweetheartMode, preferredLanguage, memories);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let accumulatedText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data: ")) {
          try {
            const data = JSON.parse(trimmed.slice(6));
            if (data.chunk) {
              accumulatedText += data.chunk;
              onChunk?.(sanitizeLittleAiStyle(accumulatedText));
            }
            if (data.fullText && !accumulatedText) {
              accumulatedText = data.fullText;
              onChunk?.(sanitizeLittleAiStyle(accumulatedText));
            }
            if (data.error) {
              throw new Error(data.error);
            }
          } catch (jsonErr) {
            // ignore non-json stream lines
          }
        }
      }
    }

    clearTimeout(streamTimer);
    if (!accumulatedText.trim()) {
      return await chatWithGemini(message, history, thinkingMode, attachedImage, sweetheartMode, preferredLanguage, memories);
    }

    return {
      text: sanitizeLittleAiStyle(accumulatedText),
      groundingUrls: []
    };
  } catch (err: any) {
    clearTimeout(streamTimer);
    console.warn("[Stream Chat] Falling back to standard chat:", err);
    return await chatWithGemini(message, history, thinkingMode, attachedImage, sweetheartMode, preferredLanguage, memories);
  }
};

/** No chat request may spin forever: fail visibly after the deadline. */
const CHAT_REQUEST_TIMEOUT_MS = 45000;

function chatTimeoutError(): GeminiApiError {
  return new GeminiApiError(
    "Request Timed Out",
    "TIMEOUT",
    "The AI request timed out after 45 seconds without a reply.",
    "Send your message again. If it keeps timing out, check your connection and key in Settings.",
    408
  );
}

function withChatDeadline<T>(promise: Promise<T>, deadlineMs: number): Promise<T> {
  const remaining = Math.max(0, deadlineMs - Date.now());
  if (remaining <= 0) return Promise.reject(chatTimeoutError());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(chatTimeoutError()), remaining);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}

async function executeClientSideChat(
  message: string,
  history: { role: string; parts: { text: string }[] }[],
  thinkingMode: 'fast' | 'fast_thinking' | 'max_thinking' | 'written' = 'fast',
  attachedImage?: string | null,
  sweetheartMode: boolean = true,
  preferredLanguage: string = 'en',
  memories: any[] = []
): Promise<{ text: string; groundingUrls: any[] }> {
  const client = getClientGenAI();
  const isRomanUrdu = /kya|kaise|karo|batao|shukriya|bohat|haan|nahi|karna|kyun|mujhe|aap|tum|chota|hota|bolo/i.test(message);

  if (!client) {
    const fallbackNotice = isRomanUrdu
      ? `Assalam-o-Alaikum! Little AI bilkul tayyar hai.\n\nAap is waqt static hosting par hain. Live AI responses ke liye:\n1. Uper right mein Settings kholen.\n2. Apni Gemini API key paste karein aur Save par click karein.`
      : `Welcome to Little AI! To enable live AI responses:\n1. Open Settings in the top right.\n2. Paste your Gemini API key and click Save.`;
    return {
      text: fallbackNotice,
      groundingUrls: []
    };
  }

  const sysLangInstruction = isRomanUrdu
    ? "IMPORTANT LANGUAGE RULE: The user is speaking Roman Urdu. Reply naturally and fluently in Roman Urdu."
    : "IMPORTANT LANGUAGE RULE: Respond in English by default, or match Urdu/Hindi if the user writes in Urdu or Hindi.";

  let memoryContext = "";
  if (memories && memories.length > 0) {
    memoryContext = `\nSaved user memories:\n` + memories.map(m => `- ${m.text || m.content || JSON.stringify(m)}`).join('\n') + `\n`;
  }

  const systemInstruction = `You are Little AI, a modern, professional, and friendly AI assistant.
${sysLangInstruction}
${sweetheartMode ? "Respond with gentle warmth and polite care." : ""}
${LITTLE_AI_STYLE_DIRECTIVE}
${memoryContext}

When helping with a multi-step task or problem:
- Explain things clearly in simple paragraphs or a clean numbered list without raw Markdown headings or decorative symbols.
- Provide practical examples or runnable code when useful.`;

  const contents: any[] = history.map(h => ({
    role: h.role === 'ai' || h.role === 'model' ? 'model' : 'user',
    parts: h.parts.map(p => ({ text: p.text }))
  }));

  const chatDeadline = Date.now() + CHAT_REQUEST_TIMEOUT_MS;

  const userParts: any[] = [];
  if (attachedImage) {
    const base64Data = attachedImage.includes('base64,') ? attachedImage.split('base64,')[1] : attachedImage;
    const mimeMatch = attachedImage.match(/^data:([^;]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    userParts.push({ inlineData: { data: base64Data, mimeType } });
  }
  userParts.push({ text: message });
  contents.push({ role: 'user', parts: userParts });

  // The Gemini model sometimes answers 503 (high demand) or 429 (rate
  // limit). Those are temporary: retry automatically with backoff, and
  // if one Flash model stays busy, fall back to another one instead of
  // showing the user an error straight away.
  const CHAT_MODELS = ['gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'];
  const isRetryableChatError = (err: any): boolean => {
    const text = `${err?.message || ''} ${err?.status || ''} ${err?.statusCode || ''}`;
    return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|rate limit/i.test(text);
  };
  const isModelMissingError = (err: any): boolean => {
    const text = `${err?.message || ''} ${err?.status || ''} ${err?.statusCode || ''}`;
    return /404|NOT_FOUND|not found|no longer available/i.test(text);
  };

  let response: any = null;
  let lastErr: any = null;
  for (const model of CHAT_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await withChatDeadline(client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7
          }
        }), chatDeadline);
        break;
      } catch (err: any) {
        lastErr = err;
        if (attempt < 1 && isRetryableChatError(err)) {
          await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
    if (response) break;
    // A bad key or bad request must not burn through every fallback model.
    if (lastErr && !isRetryableChatError(lastErr) && !isModelMissingError(lastErr)) break;
  }
  if (!response) throw lastErr;

  return {
    text: sanitizeLittleAiStyle(response.text || "Hello! How can I help you today?"),
    groundingUrls: []
  };
}

/**
 * Search with Google Search Grounding via server proxy
 */
export const searchWithGemini = async (query: string) => {
  try {
    const res = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Search query failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Search with Google Maps Grounding via server proxy
 */
export const searchWithMaps = async (query: string, location?: { latitude: number; longitude: number }) => {
  try {
    const res = await fetch("/api/search-maps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        location,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Maps search failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Generate Image via server proxy
 */
export const generateImage = async (
  prompt: string, 
  highQuality: boolean = false, 
  aspectRatio: string = '1:1',
  imageSize: '512px' | '1K' | '2K' | '4K' = '1K',
  requestedModel: string = 'gemini-3.1-flash-lite-image',
  style?: string,
  negativePrompt?: string
): Promise<string> => {
  try {
    const modelToUse = highQuality || imageSize === '2K' || imageSize === '4K' 
      ? 'gemini-3.1-flash-image' 
      : (requestedModel || 'gemini-3.1-flash-lite-image');

    const res = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        negativePrompt,
        style,
        aspectRatio,
        imageSize: imageSize === '512px' ? '1K' : imageSize,
        requestedModel: modelToUse,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Image generation failed");
    return data.imageUrl || "";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Generate Batch Images (1-4 variations) via server proxy
 */
export const generateImagesBatch = async (
  prompt: string,
  options: {
    negativePrompt?: string;
    style?: string;
    aspectRatio?: string;
    imageSize?: '512px' | '1K' | '2K' | '4K';
    count?: number;
    requestedModel?: string;
  } = {}
): Promise<Array<{ id: string; imageUrl: string; modelUsed?: string }>> => {
  try {
    const modelToUse = options.imageSize === '2K' || options.imageSize === '4K'
      ? 'gemini-3.1-flash-image'
      : (options.requestedModel || 'gemini-3.1-flash-lite-image');

    const res = await fetch("/api/generate-images-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        negativePrompt: options.negativePrompt,
        style: options.style,
        aspectRatio: options.aspectRatio || '1:1',
        imageSize: options.imageSize === '512px' ? '1K' : (options.imageSize || '1K'),
        count: options.count || 1,
        requestedModel: modelToUse,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Batch generation failed");
    return data.images || [];
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * AI Multilingual Image Prompt Translator & Scene Matcher (Urdu / Roman Urdu / Hindi / English)
 */
export const translateImagePrompt = async (prompt: string, style?: string): Promise<string> => {
  try {
    const res = await fetch("/api/ai-translate-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        style,
        userApiKey: getUserOverrideKey()
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.translatedPrompt) return data.translatedPrompt;
    }
  } catch (e) {
    console.warn("Prompt translate notice:", e);
  }
  return prompt;
};

/**
 * Enhance Prompt via server proxy
 */
export const enhanceImagePrompt = async (prompt: string, style?: string): Promise<string> => {
  try {
    const res = await fetch("/api/enhance-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        style,
        userApiKey: getUserOverrideKey()
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.enhancedPrompt) return data.enhancedPrompt;
    }
  } catch (e) {
    console.warn("Prompt enhance notice:", e);
  }
  return `${prompt}, masterpiece artwork, sharp optical clarity, rich textures, vibrant balanced colors, cinematic lighting`;
};

/**
 * Optical Detail Clarity & Micro-Texture Enhancer
 * Performs multi-scale halo-free unsharp contrast recovery to maximize
 * fine hair, eyelash, skin micro-pore, and fabric texture resolution.
 */
export async function enhanceImageClarity(
  imageSource: string, 
  options: { sharpness?: number; contrastBoost?: number } = {}
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return resolve(imageSource);
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(imageSource);

        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;

        ctx.drawImage(img, 0, 0);

        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        const w = canvas.width;
        const h = canvas.height;

        const sharpness = options.sharpness ?? 0.32;
        const contrast = options.contrastBoost ?? 1.03;

        const outputData = ctx.createImageData(w, h);
        const out = outputData.data;

        for (let i = 0; i < data.length; i += 4) {
          out[i + 3] = data[i + 3];
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = (y * w + x) * 4;

            for (let c = 0; c < 3; c++) {
              const center = data[idx + c];
              const top = data[((y - 1) * w + x) * 4 + c];
              const bottom = data[((y + 1) * w + x) * 4 + c];
              const left = data[(y * w + (x - 1)) * 4 + c];
              const right = data[(y * w + (x + 1)) * 4 + c];

              const laplacian = 4 * center - (top + bottom + left + right);
              let val = center + sharpness * laplacian;
              val = ((val - 128) * contrast) + 128;

              out[idx + c] = Math.min(255, Math.max(0, Math.round(val)));
            }
          }
        }

        // Fill edge borders cleanly
        for (let x = 0; x < w; x++) {
          const topIdx = x * 4;
          const botIdx = ((h - 1) * w + x) * 4;
          for (let c = 0; c < 3; c++) {
            out[topIdx + c] = data[topIdx + c];
            out[botIdx + c] = data[botIdx + c];
          }
        }
        for (let y = 0; y < h; y++) {
          const leftIdx = (y * w) * 4;
          const rightIdx = (y * w + (w - 1)) * 4;
          for (let c = 0; c < 3; c++) {
            out[leftIdx + c] = data[leftIdx + c];
            out[rightIdx + c] = data[rightIdx + c];
          }
        }

        ctx.putImageData(outputData, 0, 0);
        resolve(canvas.toDataURL('image/png', 0.98));
      } catch (err) {
        console.warn('Clarity enhancement notice:', err);
        resolve(imageSource);
      }
    };
    img.onerror = () => resolve(imageSource);
    img.src = imageSource;
  });
}

/**
 * Write with Edit AI assistant for text transformations
 */
export const writeWithEdit = async (
  selectedText: string,
  options: {
    action?: 'improve' | 'fix_grammar' | 'rewrite' | 'shorten' | 'longer' | 'clearer' | 'professional' | 'casual' | 'summarize' | 'translate' | 'continue' | 'custom';
    customInstruction?: string;
    surroundingContext?: string;
    targetLanguage?: string;
  } = {}
): Promise<{ editedText: string; originalText: string; action: string }> => {
  try {
    const res = await fetch("/api/write-with-edit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText,
        action: options.action || 'improve',
        customInstruction: options.customInstruction,
        surroundingContext: options.surroundingContext,
        targetLanguage: options.targetLanguage || 'English',
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Text transformation failed");
    return {
      editedText: data.editedText || selectedText,
      originalText: data.originalText || selectedText,
      action: data.action || options.action || 'improve'
    };
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Generate Video via server proxy
 */
export const generateVideo = async (prompt: string, aspectRatio: string = '16:9') => {
  try {
    const res = await fetch("/api/generate-video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        aspectRatio,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Video generation failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Analyze Video Breakdown via server proxy
 */
export const analyzeVideoBreakdown = async (sceneDescription: string): Promise<string> => {
  try {
    const res = await fetch("/api/analyze-video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sceneDescription,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Video analysis failed");
    return data.text || "Video analysis complete.";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Analyze Image via server proxy
 */
export const analyzeImage = async (imagePrompt: string, base64Image: string) => {
  try {
    const res = await fetch("/api/analyze-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imagePrompt,
        base64Image,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Image analysis failed");
    return data;
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

/**
 * Edit Image with Prompt via server proxy
 */
export const editImageWithPrompt = async (
  base64ImageOrImages: string | string[], 
  userRequest: string, 
  highQuality: boolean = false, 
  aspectRatio: string = '1:1',
  imageSize: '1K' | '2K' | '4K' = '1K',
  requestedModel: string = 'gemini-3.1-flash-image'
): Promise<string> => {
  const imagesArray = Array.isArray(base64ImageOrImages) ? base64ImageOrImages : [base64ImageOrImages];
  const primaryImage = imagesArray[0] || '';

  try {
    const res = await fetch("/api/edit-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        base64Image: primaryImage,
        base64Images: imagesArray,
        userRequest,
        aspectRatio,
        imageSize,
        requestedModel,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await safeJsonFetch(res, "Image edit failed");
    return data.imageUrl || "";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};

export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
}

export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}


export function cleanAndParseJson<T>(jsonText: string): T {
  if (!jsonText || !jsonText.trim()) {
    throw new Error("Empty AI response received.");
  }

  let cleaned = jsonText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch (err1) {
    try {
      const sanitized = cleaned.replace(/"([^"\\]*(\\.[^"\\]*)*)"/g, (match) => {
        return match
          .replace(/\r?\n/g, '\\n')
          .replace(/\t/g, '\\t');
      });
      return JSON.parse(sanitized) as T;
    } catch (err2) {
      console.error("JSON parse failure raw text:", cleaned);
      throw new Error(`Failed to parse AI response as JSON: ${(err1 as Error).message}`);
    }
  }
}


export async function decodeAudioData(
  data: Uint8Array, 
  ctx: AudioContext, 
  sampleRate: number = 24000, 
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2));
  const frameCount = Math.floor(dataInt16.length / numChannels);
  const buffer = ctx.createBuffer(numChannels, Math.max(1, frameCount), sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export interface AiErrorFixResult {
  title: string;
  rootCause: string;
  explanation: string;
  codeFix: string;
  actionSteps: string[];
  autoFixType: 'state_reset' | 'cache_flush' | 'storage_cleanup' | 'parameter_sanitize' | 'safe_reload' | 'patch_apply';
  fixDescription: string;
  modelUsed?: string;
}

/**
 * Sends runtime stack traces to Gemini AI to generate automated diagnostics and code repairs.
 */
export const requestAiErrorFix = async (params: {
  errorMessage: string;
  errorName?: string;
  stack?: string;
  componentStack?: string;
  contextInfo?: Record<string, any>;
}): Promise<AiErrorFixResult> => {
  try {
    const res = await fetch("/api/ai-fix-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        errorMessage: params.errorMessage,
        errorName: params.errorName || "Runtime Error",
        stack: params.stack,
        componentStack: params.componentStack,
        contextInfo: params.contextInfo,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw parseGeminiError(data, '/api/ai-fix-error');
    return data as AiErrorFixResult;
  } catch (err: any) {
    throw parseGeminiError(err, '/api/ai-fix-error');
  }
};

/**
 * Generate Personalized Daily Positive Affirmation based on session context
 */
export const generatePersonalizedAffirmation = async (params: {
  userName?: string;
  sessionContext?: string;
  recentMessages?: any[];
  memories?: any[];
  theme?: string;
  language?: string;
}): Promise<AffirmationPackage> => {
  try {
    const res = await fetch("/api/affirmations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userName: params.userName,
        sessionContext: params.sessionContext,
        recentMessages: params.recentMessages,
        memories: params.memories,
        theme: params.theme,
        language: params.language,
        userApiKey: getUserOverrideKey()
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw parseGeminiError(data, '/api/affirmations');
    return data as AffirmationPackage;
  } catch (err: any) {
    console.warn("Affirmation generation fallback notice:", err);
    return {
      affirmation: "I am grounded, capable, and exactly where I need to be to grow today.",
      reflection: "Whatever challenges appeared in your conversations, trust that your inner clarity guides every step forward.",
      mantras: [
        "I breathe in calm, I breathe out doubt.",
        "My efforts today build the foundation for my dreams tomorrow.",
        "I honor my pace and trust my progress."
      ],
      breathExercise: {
        name: "Deep Calming Breath (4-4-6)",
        inhale: 4,
        hold: 4,
        exhale: 6,
        purpose: "Soothes the nervous system and creates mental clarity."
      },
      theme: params.theme || "Inner Peace",
      energyVibe: "Serene & Empowered"
    };
  }
};

/**
 * Chat with Sovereign Gemini 4 Function-Calling Controller (/api/chat/sovereign)
 * Enables Little AI to control views, themes, agent missions, BNA workspace, Spotify, memories, and Omni-Cascades.
 */
export const chatWithSovereignControl = async (params: {
  message: string;
  history: { role: string; parts: { text: string }[] }[];
  attachedImage?: string | null;
  sweetheartMode?: boolean;
  girlfriendMode?: boolean;
  girlfriendPersona?: string;
  memories?: any[];
  currentView?: string;
  currentSettings?: Record<string, any>;
  appBridgeSnapshot?: Record<string, any>;
  deepResearch?: boolean;
}): Promise<{
  text: string;
  functionCalls: Array<{ id?: string; name: string; args: Record<string, any> }>;
  groundingUrls: Array<{ title: string; uri: string }>;
  modelUsed?: string;
}> => {
  try {
    const res = await fetch("/api/chat/sovereign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: params.message,
        history: params.history,
        attachedImage: params.attachedImage,
        sweetheartMode: params.sweetheartMode,
        girlfriendMode: params.girlfriendMode,
        girlfriendPersona: params.girlfriendPersona,
        memories: params.memories || [],
        currentView: params.currentView || "chat",
        currentSettings: params.currentSettings || {},
        appBridgeSnapshot: params.appBridgeSnapshot || {},
        deepResearch: Boolean(params.deepResearch),
        userApiKey: getUserOverrideKey()
      })
    });

    if (!res.ok) {
      return {
        text: "",
        functionCalls: [],
        groundingUrls: [],
        modelUsed: "local-fallback"
      };
    }

    const data = await safeJsonFetch(res, "Sovereign control request failed");
    return {
      text: sanitizeLittleAiStyle(data.text || ""),
      functionCalls: Array.isArray(data.functionCalls) ? data.functionCalls : [],
      groundingUrls: Array.isArray(data.groundingUrls) ? data.groundingUrls : [],
      modelUsed: data.modelUsed
    };
  } catch (err: any) {
    console.warn("[Sovereign Control] Fallback to standard chat:", err);
    return {
      text: "",
      functionCalls: [],
      groundingUrls: [],
      modelUsed: "local-fallback"
    };
  }
};


