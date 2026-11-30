import { ChatSession, SentimentPoint } from '../types';

const POSITIVE_LEXICON = [
  'love', 'great', 'awesome', 'amazing', 'happy', 'glad', 'good', 'best', 'nice', 'perfect',
  'thanks', 'thank', 'helpful', 'brilliant', 'excellent', 'cool', 'excited', 'wonderful',
  'sweet', 'beautiful', 'success', 'works', 'working', 'solved', 'fixed', 'shukriya', 'pyar',
  'pyaar', 'khush', 'acha', 'achha', 'achhi', 'zabardast', 'behtareen', 'kamaal', 'mast',
  'shabash', 'jaan', 'dil', 'mubarak', 'mohabbat', 'badiya', 'badhiya', 'sundar', 'khushi',
  'پیا ر', 'خوش', 'اچھا', 'بہترین', 'شکریہ', 'زبردست', 'کمال', '❤️', '💖', '😊', '✨', '🎉', '🔥'
];

const NEGATIVE_LEXICON = [
  'bad', 'error', 'fail', 'failed', 'broken', 'bug', 'crash', 'black screen', 'sad', 'angry',
  'upset', 'hate', 'terrible', 'awful', 'worst', 'stuck', 'problem', 'issue', 'wrong',
  'slow', 'annoying', 'frustrated', 'stress', 'tired', 'worried', 'nahi', 'galat', 'kharab',
  'pareshan', 'udaas', 'dukh', 'bura', 'mushkil', 'gussa', 'bakwas', 'bekar', 'masla',
  'خراب', 'غلط', 'پریشان', 'اداس', 'مسئلہ', 'بیکار', '😢', '😞', '😡', '💔'
];

export function scoreTextSentiment(text: string): number {
  const lower = (text || '').toLowerCase();
  if (!lower.trim()) return 0;

  let pos = 0;
  let neg = 0;

  for (const word of POSITIVE_LEXICON) {
    if (lower.includes(word)) pos += 1;
  }
  for (const word of NEGATIVE_LEXICON) {
    if (lower.includes(word)) neg += 1;
  }

  // Gentle exclamation boost when positive outweighs negative
  const exclamations = (lower.match(/!/g) || []).length;
  if (exclamations > 0 && pos >= neg) {
    pos += Math.min(2, exclamations) * 0.3;
  }

  const total = pos + neg;
  if (total === 0) return 0.08; // Slightly warm conversational baseline
  const raw = (pos - neg) / (total + 1.2);
  return Math.max(-1, Math.min(1, Number(raw.toFixed(3))));
}

function classifyMood(positivity: number): SentimentPoint['mood'] {
  if (positivity >= 74) return 'Positive';
  if (positivity >= 58) return 'Warm';
  if (positivity >= 44) return 'Neutral';
  if (positivity >= 30) return 'Reflective';
  return 'Stressed';
}

export function analyzeSessionSentimentHistory(sessions: ChatSession[]): SentimentPoint[] {
  if (!Array.isArray(sessions) || sessions.length === 0) return [];

  // Sort oldest -> newest for chronological trend visualization
  const ordered = [...sessions]
    .filter((s) => Array.isArray(s.messages) && s.messages.length > 0)
    .sort((a, b) => (a.startTime || a.updatedAt || 0) - (b.startTime || b.updatedAt || 0));

  if (ordered.length === 0) return [];

  // If there is only 1 long session with multiple messages, expand per conversation turn window
  if (ordered.length === 1 && ordered[0].messages.length >= 3) {
    const sess = ordered[0];
    return sess.messages.slice(-24).map((msg, idx) => {
      const score = scoreTextSentiment(typeof msg.content === 'string' ? msg.content : String(msg.content || ''));
      const positivity = Math.round(((score + 1) / 2) * 100);
      const ts = Number(msg.timestamp || sess.updatedAt || Date.now());
      return {
        index: idx + 1,
        sessionId: sess.id,
        sessionTitle: `${sess.title || 'Chat'} · Turn ${idx + 1}`,
        timestamp: ts,
        dateLabel: new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        score,
        positivity,
        mood: classifyMood(positivity),
        messageCount: 1,
      };
    });
  }

  return ordered.slice(-24).map((sess, idx) => {
    const scores = sess.messages.map((m) =>
      scoreTextSentiment(typeof m.content === 'string' ? m.content : String(m.content || ''))
    );
    const avgScore =
      scores.length > 0
        ? scores.reduce((sum, val) => sum + val, 0) / scores.length
        : 0;
    const bounded = Math.max(-1, Math.min(1, Number(avgScore.toFixed(3))));
    const positivity = Math.round(((bounded + 1) / 2) * 100);
    const ts = Number(sess.updatedAt || sess.startTime || Date.now());

    return {
      index: idx + 1,
      sessionId: sess.id,
      sessionTitle: sess.title || `Session ${idx + 1}`,
      timestamp: ts,
      dateLabel: new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      score: bounded,
      positivity,
      mood: classifyMood(positivity),
      messageCount: sess.messages.length,
    };
  });
}

export function summarizeSentimentTrend(points: SentimentPoint[]) {
  if (points.length === 0) {
    return {
      averagePositivity: 0,
      latestPositivity: 0,
      delta: 0,
      dominantMood: 'Neutral' as SentimentPoint['mood'],
      totalMessagesAnalyzed: 0,
    };
  }

  const averagePositivity = Math.round(
    points.reduce((sum, p) => sum + p.positivity, 0) / points.length
  );
  const latestPositivity = points[points.length - 1].positivity;
  const previousPositivity = points.length > 1 ? points[points.length - 2].positivity : latestPositivity;
  const delta = latestPositivity - previousPositivity;

  const counts = new Map<SentimentPoint['mood'], number>();
  let totalMessagesAnalyzed = 0;
  for (const p of points) {
    counts.set(p.mood, (counts.get(p.mood) || 0) + 1);
    totalMessagesAnalyzed += p.messageCount;
  }

  let dominantMood: SentimentPoint['mood'] = points[points.length - 1].mood;
  let maxCount = 0;
  counts.forEach((count, mood) => {
    if (count > maxCount) {
      maxCount = count;
      dominantMood = mood;
    }
  });

  return {
    averagePositivity,
    latestPositivity,
    delta,
    dominantMood,
    totalMessagesAnalyzed,
  };
}
