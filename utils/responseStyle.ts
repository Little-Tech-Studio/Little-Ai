export const GITHUB_UNLINKED_MESSAGE =
  "GitHub abhi connect nahi hai. GitHub connect karne ke liye Settings mein Apps & Integrations kholo aur GitHub connect karo. Connect hone ke baad main repository ke saath kaam kar sakunga.";

export const LITTLE_AI_STYLE_DIRECTIVE = `LITTLE AI RESPONSE STYLE RULES:
- Write naturally, like a real, helpful, modern AI assistant.
- NEVER show raw Markdown formatting symbols such as #, ##, ###, **, __, or unnecessary * symbols in normal messages.
- Do not use Markdown headings with hash symbols (#).
- Avoid unnecessarily formatted messages or making every response look like a formal report.
- Use simple, calm paragraphs and clean plain lists (simple numbered lists like "1. Step one" or clean "- item" lines) only when needed.
- Keep messages readable on mobile screens: clear spacing, concise helpful flow.
- NEVER display internal system messages, tool instructions, raw JSON payloads, or technical execution details unless the user explicitly asks for them.
- When a tool or integration is unavailable, explain it naturally and clearly without faking completion.
- If GitHub is not connected when the user asks to work with GitHub repositories, commits, issues, or pull requests, reply with this exact message:
${GITHUB_UNLINKED_MESSAGE}
- Respond in the same language the user uses, including Roman Urdu, Urdu, Hindi, or English.`;

/**
 * Strips raw Markdown headings (#, ##, ###), bold/underscore tokens (**, __),
 * and stray emphasis asterisks (*) outside fenced code blocks so Little AI's
 * conversational messages feel natural, mobile-clean, and symbol-free.
 */
export function sanitizeLittleAiStyle(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  // Split by fenced code blocks (```...```) so code blocks remain untouched
  const parts = raw.split(/(```[\s\S]*?```)/g);

  return parts
    .map((segment, index) => {
      // Odd indices are fenced code blocks — preserve verbatim
      if (index % 2 === 1 && segment.startsWith('```')) {
        return segment;
      }

      // Split inline code spans (`...`) so inline code tokens remain intact
      const inlineParts = segment.split(/(`[^`\n]+`)/g);
      return inlineParts
        .map((span, sIdx) => {
          if (sIdx % 2 === 1 && span.startsWith('`')) {
            return span;
          }

          return span
            // Remove Markdown heading hashes at line starts (e.g. "### Title" -> "Title")
            .replace(/^\s{0,3}#{1,6}\s+/gm, '')
            // Convert bullet markers "* item" at start of line to clean "- item"
            .replace(/^\s*\*\s+/gm, '- ')
            // Strip **bold** and __bold__ wrappers cleanly
            .replace(/\*\*([\s\S]*?)\*\*/g, '$1')
            .replace(/__([\s\S]*?)__/g, '$1')
            // Strip stray *italic* or leftover ** / __ tokens
            .replace(/\*([^*\n]+)\*/g, '$1')
            .replace(/\*\*|__/g, '')
            // Convert markdown links [Label](https://...) to readable "Label (https://...)" or keep URL clean
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_m, label, url) =>
              label.trim() === url.trim() ? url : `${label}: ${url}`
            );
        })
        .join('');
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
