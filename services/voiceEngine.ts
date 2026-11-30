import { detectEmotionFromContext, EMOTION_PROFILES } from '../views/LiveView';

export type AffectionLevel = 'sweet' | 'high' | 'ultra';

export type GirlfriendPersonaId =
  | 'loving_girlfriend'
  | 'caring_companion'
  | 'playful_flirty'
  | 'sweet_soulmate';

export interface PersonaAcousticProfile {
  id: GirlfriendPersonaId;
  label: string;
  prebuiltVoiceFemale: 'Kore' | 'Zephyr';
  prebuiltVoiceMale: 'Puck' | 'Charon' | 'Fenrir';
  basePitch: number;
  baseRate: number;
  clausePauseMs: number;
  warmthGainDb: number;
  presenceFreqHz: number;
  ttsStyleDirective: string;
}

const PERSONA_ACOUSTICS: Record<GirlfriendPersonaId, PersonaAcousticProfile> = {
  loving_girlfriend: {
    id: 'loving_girlfriend',
    label: 'Loving Girlfriend',
    prebuiltVoiceFemale: 'Kore',
    prebuiltVoiceMale: 'Charon',
    basePitch: 1.08,
    baseRate: 0.94,
    clausePauseMs: 190,
    warmthGainDb: 4.5,
    presenceFreqHz: 3200,
    ttsStyleDirective: 'Warm, affectionate, gentle, loving, natural conversational rhythm',
  },
  caring_companion: {
    id: 'caring_companion',
    label: 'Caring Companion',
    prebuiltVoiceFemale: 'Zephyr',
    prebuiltVoiceMale: 'Charon',
    basePitch: 1.0,
    baseRate: 0.92,
    clausePauseMs: 220,
    warmthGainDb: 3.5,
    presenceFreqHz: 2800,
    ttsStyleDirective: 'Calm, deeply attentive, reassuring, supportive, clear and natural',
  },
  playful_flirty: {
    id: 'playful_flirty',
    label: 'Playful & Expressive',
    prebuiltVoiceFemale: 'Kore',
    prebuiltVoiceMale: 'Puck',
    basePitch: 1.13,
    baseRate: 1.04,
    clausePauseMs: 130,
    warmthGainDb: 2.5,
    presenceFreqHz: 3800,
    ttsStyleDirective: 'Bright, upbeat, playful, sparkling energy, expressive inflection',
  },
  sweet_soulmate: {
    id: 'sweet_soulmate',
    label: 'Sweet Soulmate',
    prebuiltVoiceFemale: 'Zephyr',
    prebuiltVoiceMale: 'Charon',
    basePitch: 1.04,
    baseRate: 0.89,
    clausePauseMs: 250,
    warmthGainDb: 5.5,
    presenceFreqHz: 2500,
    ttsStyleDirective: 'Soft, tender, soulful, unhurried, heartfelt and serene',
  },
};

export interface SpeakWithPersonaOptions {
  text: string;
  persona?: string;
  affectionLevel?: AffectionLevel;
  voiceGender?: 'female' | 'male';
  preferNeuralTts?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

class MultiModalVoiceEngine {
  private activeAudio: HTMLAudioElement | null = null;
  private activeAudioUrl: string | null = null;
  private audioCtx: AudioContext | null = null;
  private isCancelled = false;

  public getPersonaProfile(persona?: string, affectionLevel: AffectionLevel = 'sweet'): PersonaAcousticProfile {
    const key = (persona && persona in PERSONA_ACOUSTICS
      ? persona
      : 'loving_girlfriend') as GirlfriendPersonaId;
    const base = PERSONA_ACOUSTICS[key];

    const affectionPitchDelta = affectionLevel === 'ultra' ? 0.04 : affectionLevel === 'high' ? 0.02 : 0;
    const affectionRateDelta = affectionLevel === 'ultra' ? -0.03 : affectionLevel === 'high' ? -0.015 : 0;

    return {
      ...base,
      basePitch: Math.min(1.28, Math.max(0.8, base.basePitch + affectionPitchDelta)),
      baseRate: Math.min(1.18, Math.max(0.78, base.baseRate + affectionRateDelta)),
    };
  }

  public cleanSpeechText(raw: string): string {
    return (raw || '')
      .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B50}\u{200D}\u{FE0F}\u{E0020}-\u{E007F}\u{1F1E6}-\u{1F1FF}]/gu, '')
      .replace(/```[\s\S]*?```/g, 'Code snippet ready.')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/https?:\/\/\S+/gi, 'link')
      .replace(/<[^>]*>?/gm, '')
      .replace(/[*#_~`•>]/g, '')
      .replace(/[\r\n]+/g, '. ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  public stop(): void {
    this.isCancelled = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
      } catch {}
      this.activeAudio = null;
    }
    if (this.activeAudioUrl) {
      URL.revokeObjectURL(this.activeAudioUrl);
      this.activeAudioUrl = null;
    }
  }

  private playThroughWarmthChain(audioEl: HTMLAudioElement, profile: PersonaAcousticProfile): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      const source = this.audioCtx.createMediaElementSource(audioEl);
      const lowShelf = this.audioCtx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 240;
      lowShelf.gain.value = profile.warmthGainDb;

      const presence = this.audioCtx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = profile.presenceFreqHz;
      presence.Q.value = 1.2;
      presence.gain.value = 2.0;

      const compressor = this.audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.ratio.value = 3;

      source.connect(lowShelf);
      lowShelf.connect(presence);
      presence.connect(compressor);
      compressor.connect(this.audioCtx.destination);
    } catch {
      // Native audio playback continues unaffected if Web Audio routing is unavailable
    }
  }

  private pickBestBrowserVoice(text: string, gender: 'female' | 'male'): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const isSouthAsian =
      /[\u0600-\u06FF\u0900-\u097F]|(?:aap|tum|kya|kyun|kaisi|kaise|mera|meri|mujhe|hum|pyar|pyaar|suno|achha|achhi|nahi|haan|abhi|karo|shukriya)/i.test(
        text
      );

    if (gender === 'female') {
      if (isSouthAsian) {
        const saVoice = voices.find((v) => {
          const n = v.name.toLowerCase();
          const l = (v.lang || '').toLowerCase();
          return (
            (l.startsWith('hi') || l.startsWith('ur') || n.includes('hindi') || n.includes('urdu') || n.includes('swara') || n.includes('neerja') || n.includes('heera')) &&
            !n.includes('male')
          );
        });
        if (saVoice) return saVoice;
      }

      return (
        voices.find((v) => {
          const n = v.name.toLowerCase();
          return (
            (n.includes('natural') || n.includes('neural') || n.includes('online') || n.includes('samantha') || n.includes('aria') || n.includes('jenny') || n.includes('google') || n.includes('female')) &&
            !n.includes('male') &&
            !n.includes('david') &&
            !n.includes('guy') &&
            !n.includes('george')
          );
        }) ||
        voices.find((v) => v.lang.startsWith('en') && !v.name.toLowerCase().includes('male')) ||
        voices[0]
      );
    }

    return (
      voices.find((v) => {
        const n = v.name.toLowerCase();
        return (n.includes('natural') || n.includes('neural') || n.includes('guy') || n.includes('david') || n.includes('george') || n.includes('male')) && !n.includes('female');
      }) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0]
    );
  }

  private async speakWithBrowserClauses(
    cleanText: string,
    profile: PersonaAcousticProfile,
    gender: 'female' | 'male',
    opts: SpeakWithPersonaOptions
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      opts.onError?.('Speech synthesis not supported in this browser.');
      opts.onEnd?.();
      return;
    }

    const emotion = detectEmotionFromContext(cleanText);
    const emoProfile = EMOTION_PROFILES[emotion] || EMOTION_PROFILES.happiness;

    // Split text into natural expressive clauses so inflection breathes gently between thoughts
    const rawClauses = cleanText
      .slice(0, 900)
      .split(/(?<=[.!?،۔])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const clauses = rawClauses.length > 0 ? rawClauses : [cleanText.slice(0, 900)];
    const chosenVoice = this.pickBestBrowserVoice(cleanText, gender);

    opts.onStart?.();

    for (let i = 0; i < clauses.length; i++) {
      if (this.isCancelled) break;
      const clause = clauses[i];

      await new Promise<void>((resolve) => {
        if (this.isCancelled) {
          resolve();
          return;
        }
        const utt = new SpeechSynthesisUtterance(clause);
        if (chosenVoice) utt.voice = chosenVoice;

        // Modulate pitch & rate dynamically by persona + emotion + clause contour
        const genderBase = gender === 'female' ? profile.basePitch : Math.max(0.82, profile.basePitch - 0.14);
        const isQuestion = clause.endsWith('?') || clause.endsWith('؟');
        const clausePitchLift = isQuestion ? 0.05 : i === clauses.length - 1 ? -0.02 : 0.01;
        utt.pitch = Math.max(0.75, Math.min(1.32, genderBase + emoProfile.pitchOffset * 0.45 + clausePitchLift));
        utt.rate = Math.max(0.78, Math.min(1.22, profile.baseRate * (0.94 + emoProfile.rateMultiplier * 0.06)));

        utt.onend = () => {
          if (i < clauses.length - 1 && profile.clausePauseMs > 0 && !this.isCancelled) {
            setTimeout(resolve, profile.clausePauseMs);
          } else {
            resolve();
          }
        };
        utt.onerror = () => resolve();

        window.speechSynthesis.speak(utt);
      });
    }

    if (!this.isCancelled) {
      opts.onEnd?.();
    }
  }

  public async speak(opts: SpeakWithPersonaOptions): Promise<void> {
    this.stop();
    this.isCancelled = false;

    const cleanText = this.cleanSpeechText(opts.text);
    if (!cleanText) {
      opts.onEnd?.();
      return;
    }

    const gender = opts.voiceGender === 'male' ? 'male' : 'female';
    const profile = this.getPersonaProfile(opts.persona, opts.affectionLevel || 'sweet');
    const emotion = detectEmotionFromContext(cleanText);
    const voiceName = gender === 'male' ? profile.prebuiltVoiceMale : profile.prebuiltVoiceFemale;

    // Try neural Gemini 3.8 Flash Lite TTS server endpoint first when enabled
    if (opts.preferNeuralTts !== false && cleanText.length <= 650) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5500);
        const res = await fetch('/api/voice/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: cleanText,
            persona: profile.id,
            affectionLevel: opts.affectionLevel || 'sweet',
            emotion,
            voiceName,
            styleDirective: profile.ttsStyleDirective,
          }),
        });
        clearTimeout(timeout);

        if (this.isCancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.audioBase64) {
            const binary = atob(data.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
            const url = URL.createObjectURL(blob);
            this.activeAudioUrl = url;

            const audio = new Audio(url);
            audio.playbackRate = Math.max(0.85, Math.min(1.15, profile.baseRate + 0.04));
            this.activeAudio = audio;
            this.playThroughWarmthChain(audio, profile);

            audio.onplay = () => opts.onStart?.();
            audio.onended = () => {
              this.stop();
              opts.onEnd?.();
            };
            audio.onerror = async () => {
              this.stop();
              this.isCancelled = false;
              await this.speakWithBrowserClauses(cleanText, profile, gender, opts);
            };

            await audio.play();
            return;
          }
        }
      } catch {
        // Fallback seamlessly to clause-modulated multi-modal SpeechSynthesis
      }
    }

    if (this.isCancelled) return;
    await this.speakWithBrowserClauses(cleanText, profile, gender, opts);
  }
}

export const voiceEngine = new MultiModalVoiceEngine();
