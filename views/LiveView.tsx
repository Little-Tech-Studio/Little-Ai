import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MemoryEntry, AppView } from '../types';
import { CuteFlower3DIcon } from '../components/CuteFlower3DIcon';
import { voiceEngine } from '../services/voiceEngine';
import { answerWithLittleCore } from '../services/littleAiCore';
import { sanitizeLittleAiStyle } from '../utils/responseStyle';

interface LiveViewProps {
  memories: MemoryEntry[];
  onSaveMemory: (content: string) => void;
  sweetheartMode?: boolean;
  onViewChange?: (view: AppView) => void;
  setBuilderState?: React.Dispatch<React.SetStateAction<any>>;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  isMinimized?: boolean;
  onToggleMinimize?: () => void;
  onLiveStateChange?: (active: boolean) => void;
}

export type AIEmotionState = 
  | 'happiness'
  | 'excitement'
  | 'empathy'
  | 'calm'
  | 'thoughtful';

export interface EmotionProfile {
  name: string;
  emoji: string;
  label: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  orbGradient: string;
  auraGradient: string;
  waterFlow: string;
  pitchOffset: number;
  rateMultiplier: number;
}

export const EMOTION_PROFILES: Record<AIEmotionState, EmotionProfile> = {
  happiness: {
    name: 'happiness',
    emoji: '😊',
    label: 'Joyful & Warm',
    badgeBg: 'bg-pink-500/20',
    badgeBorder: 'border-pink-500/40',
    badgeText: 'text-pink-300',
    orbGradient: 'from-pink-500 via-rose-400 to-amber-300',
    auraGradient: 'from-pink-500/60 via-amber-400/40 to-rose-400/50',
    waterFlow: 'from-pink-500/40 via-rose-400/30 to-amber-300/30',
    pitchOffset: 0.04,
    rateMultiplier: 1.02
  },
  excitement: {
    name: 'excitement',
    emoji: '✨',
    label: 'Excited & Playful',
    badgeBg: 'bg-fuchsia-500/20',
    badgeBorder: 'border-fuchsia-500/40',
    badgeText: 'text-fuchsia-300',
    orbGradient: 'from-fuchsia-500 via-pink-500 to-cyan-400',
    auraGradient: 'from-fuchsia-500/70 via-pink-500/50 to-cyan-400/60',
    waterFlow: 'from-fuchsia-500/50 via-purple-400/30 to-cyan-300/40',
    pitchOffset: 0.08,
    rateMultiplier: 1.05
  },
  empathy: {
    name: 'empathy',
    emoji: '💓',
    label: 'Caring & Loving',
    badgeBg: 'bg-rose-500/20',
    badgeBorder: 'border-rose-500/40',
    badgeText: 'text-rose-300',
    orbGradient: 'from-rose-500 via-pink-400 to-red-400',
    auraGradient: 'from-rose-500/60 via-pink-400/45 to-purple-500/40',
    waterFlow: 'from-rose-500/50 via-pink-400/35 to-red-400/30',
    pitchOffset: -0.02,
    rateMultiplier: 0.94
  },
  calm: {
    name: 'calm',
    emoji: '🌸',
    label: 'Serene & Gentle',
    badgeBg: 'bg-cyan-500/20',
    badgeBorder: 'border-cyan-500/40',
    badgeText: 'text-cyan-300',
    orbGradient: 'from-cyan-400 via-teal-300 to-pink-300',
    auraGradient: 'from-cyan-400/50 via-teal-300/40 to-pink-300/40',
    waterFlow: 'from-cyan-400/40 via-teal-300/30 to-pink-300/30',
    pitchOffset: -0.04,
    rateMultiplier: 0.92
  },
  thoughtful: {
    name: 'thoughtful',
    emoji: '💡',
    label: 'Reflective & Attentive',
    badgeBg: 'bg-indigo-500/20',
    badgeBorder: 'border-indigo-500/40',
    badgeText: 'text-indigo-300',
    orbGradient: 'from-indigo-500 via-purple-400 to-pink-400',
    auraGradient: 'from-indigo-500/50 via-purple-500/40 to-pink-400/40',
    waterFlow: 'from-indigo-500/40 via-purple-400/30 to-pink-400/30',
    pitchOffset: 0.0,
    rateMultiplier: 0.96
  }
};

// Emotional State Classifier based on context and dialogue (English, Urdu, Roman Urdu)
export const detectEmotionFromContext = (text: string): AIEmotionState => {
  const lower = text.toLowerCase();
  
  if (
    lower.includes('excited') || lower.includes('amazing') || lower.includes('yay') ||
    lower.includes('incredible') || lower.includes('awesome') || lower.includes('wow') ||
    lower.includes('fantastic') || lower.includes('super') || lower.includes('party') ||
    lower.includes('celebrate') || lower.includes('fun') || lower.includes('lets go') ||
    lower.includes('chulbuli') || lower.includes('masti') || lower.includes('khel') ||
    lower.includes('wah') || lower.includes('zabardast') || lower.includes('kamaal') ||
    lower.includes('nacho') || lower.includes('party') || lower.includes('happy birthday')
  ) {
    return 'excitement';
  }

  if (
    lower.includes('love') || lower.includes('care') || lower.includes('heart') ||
    lower.includes('feel') || lower.includes('friend') || lower.includes('girl') ||
    lower.includes('relationship') || lower.includes('sad') || lower.includes('sorry') ||
    lower.includes('hug') || lower.includes('sweet') || lower.includes('miss you') ||
    lower.includes('scooter') || lower.includes('help') || lower.includes('together') ||
    lower.includes('pyar') || lower.includes('pyaar') || lower.includes('mohabbat') ||
    lower.includes('ishq') || lower.includes('jaan') || lower.includes('dil') ||
    lower.includes('fikr') || lower.includes('khayal') || lower.includes('udaas') ||
    lower.includes('naraz') || lower.includes('yaad') || lower.includes('roona') ||
    lower.includes('dost') || lower.includes('pyaari') || lower.includes('larki')
  ) {
    return 'empathy';
  }

  if (
    lower.includes('calm') || lower.includes('relax') || lower.includes('breathe') ||
    lower.includes('peace') || lower.includes('quiet') || lower.includes('sleep') ||
    lower.includes('night') || lower.includes('gentle') || lower.includes('soothe') ||
    lower.includes('rest') || lower.includes('slow') || lower.includes('sukoon') ||
    lower.includes('shanti') || lower.includes('aram') || lower.includes('so jao') ||
    lower.includes('thak') || lower.includes('neend')
  ) {
    return 'calm';
  }

  if (
    lower.includes('happy') || lower.includes('glad') || lower.includes('joy') ||
    lower.includes('great') || lower.includes('good') || lower.includes('smile') ||
    lower.includes('bright') || lower.includes('sunshine') || lower.includes('delighted') ||
    lower.includes('khush') || lower.includes('khushi') || lower.includes('achha') ||
    lower.includes('achhi') || lower.includes('muskurahat') || lower.includes('shukriya') ||
    lower.includes('cute') || lower.includes('sweetheart')
  ) {
    return 'happiness';
  }

  return 'thoughtful';
};

const LiveView: React.FC<LiveViewProps> = ({ 
  memories, 
  onSaveMemory, 
  sweetheartMode = true,
  onViewChange,
  setBuilderState,
  onPlaySound,
  isMinimized = false,
  onToggleMinimize,
  onLiveStateChange
}) => {
  // LiveSync States
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState("Tap to talk");
  const [userText, setUserText] = useState("");
  const [aiText, setAiText] = useState("");
  const [currentEmotion, setCurrentEmotion] = useState<AIEmotionState>('happiness');

  // Ultra-Human Sweet Female Voice Settings (Natural, Melodic, Sweet & Clear)
  const [baseSpeechRate, setBaseSpeechRate] = useState<number>(1.0);
  const [baseSpeechPitch, setBaseSpeechPitch] = useState<number>(1.02);
  const [speechVolume, setSpeechVolume] = useState<number>(1.0);
  const [emotionalSynthesisEnabled, setEmotionalSynthesisEnabled] = useState<boolean>(true);
  const [voicePersona, setVoicePersona] = useState<'sweet_girl' | 'gentle_companion' | 'lively_sparkle'>('sweet_girl');
  const [showVoiceControls, setShowVoiceControls] = useState<boolean>(false);

  // Diagnostic Logs
  const [diagnosticLogs, setDiagnosticLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);

  // Refs for Speech Recognition
  const recognitionRef = useRef<any>(null);
  const stoppedRef = useRef<boolean>(false);
  const conversationHistoryRef = useRef<Array<{ role: 'user' | 'model'; parts: { text: string }[] }>>([]);

  const addLog = useCallback((msg: string, level: 'info' | 'warn' | 'error' = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    const formatted = `[${timestamp}] [${level.toUpperCase()}] ${msg}`;
    if (level === 'error') console.error(formatted);
    else if (level === 'warn') console.warn(formatted);
    else console.log(formatted);

    setDiagnosticLogs(prev => [...prev.slice(-30), formatted]);
  }, []);

  const cleanTextForSpeech = (rawText: string): string => {
    return rawText
      .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B50}\u{200D}\u{FE0F}\u{E0020}-\u{E007F}\u{1F1E6}-\u{1F1FF}]/gu, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/https?:\/\/\S+/gi, 'link')
      .replace(/<[^>]*>?/gm, '')
      .replace(/[*#_~`•>]/g, '')
      .replace(/[\(\)\[\]\{\}]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  function speak(text: string, emotion: AIEmotionState = 'happiness'): Promise<void> {
    return new Promise((resolve) => {
      const clean = cleanTextForSpeech(text);
      if (!clean) {
        resolve();
        return;
      }

      let persona = 'loving_girlfriend';
      let affectionLevel: 'sweet' | 'high' | 'ultra' = 'sweet';
      try {
        const raw = localStorage.getItem('little_ai_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.girlfriendPersona) persona = parsed.girlfriendPersona;
          if (parsed?.affectionLevel) affectionLevel = parsed.affectionLevel;
        }
      } catch {}

      // Map LiveView quick selector onto persona engine if customized
      if (voicePersona === 'gentle_companion' && persona === 'loving_girlfriend') {
        persona = 'caring_companion';
      } else if (voicePersona === 'lively_sparkle' && persona === 'loving_girlfriend') {
        persona = 'playful_flirty';
      }

      const profile = EMOTION_PROFILES[emotion] || EMOTION_PROFILES.happiness;

      void voiceEngine.speak({
        text: clean,
        persona,
        affectionLevel,
        voiceGender: 'female',
        onStart: () => {
          setSpeaking(true);
          setStatus("Little AI is speaking...");
          addLog(`Little AI speaking (${profile.label} • ${persona})`);
        },
        onEnd: () => {
          setSpeaking(false);
          addLog("Speech playback finished.");
          resolve();
        },
        onError: () => {
          setSpeaking(false);
          resolve();
        }
      });
    });
  }

  async function askLittleAI(text: string) {
    if (!text.trim()) return;

    try {
      setUserText(text);
      const emotion = detectEmotionFromContext(text);
      setCurrentEmotion(emotion);

      addLog(`User spoken prompt: "${text}" (Detected Emotion: ${emotion})`);

      const currentHistory = [...conversationHistoryRef.current];

      let activePersona = 'loving_girlfriend';
      try {
        const raw = localStorage.getItem('little_ai_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.girlfriendPersona) activePersona = parsed.girlfriendPersona;
        }
      } catch {}

      const systemInstructionDirective = `You are Little AI, a friendly, warm, natural voice assistant.
Respond in the exact same language the user spoke (English, Roman Urdu, Urdu, Hindi, etc.).
Keep voice replies natural, concise (1 to 2 conversational sentences), and free of markdown formatting or raw symbols.`;

      // Static hosting has no /api/chat backend, so a failed request falls
      // back to the offline Little AI Core instead of failing silently.
      let answer = "";
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: `${systemInstructionDirective}\n\nUser spoke: "${text}"`,
            history: currentHistory,
            thinkingMode: 'fast',
            sweetheartMode: true,
            girlfriendMode: true,
            girlfriendPersona: activePersona
          }),
        });

        if (!response.ok) {
          throw new Error("AI request failed");
        }

        const data = await response.json();
        answer = sanitizeLittleAiStyle(data.text || "");
      } catch {
        addLog("Live backend unavailable — answering with the offline Little AI Core.", 'error');
        answer = sanitizeLittleAiStyle(answerWithLittleCore(text, currentHistory, [], 'en'));
      }

      if (!answer) {
        throw new Error("AI returned no response");
      }

      setAiText(answer);
      const replyEmotion = detectEmotionFromContext(answer + ' ' + text);
      setCurrentEmotion(replyEmotion);

      conversationHistoryRef.current = [
        ...currentHistory,
        { role: 'user' as const, parts: [{ text }] },
        { role: 'model' as const, parts: [{ text: answer }] }
      ].slice(-20);

      if (text.toLowerCase().includes('scooter') || text.toLowerCase().includes('remember') || text.toLowerCase().includes('feel')) {
        onSaveMemory?.(`User discussed in Live Sync: "${text}"`);
      }

      await speak(answer, replyEmotion);

      if (!stoppedRef.current) {
        setStatus("Tap to talk");
      }
    } catch (error: any) {
      console.error(error);
      addLog(`Error during AI processing: ${error?.message || String(error)}`, 'error');
      setStatus("Little AI couldn't respond. Tap to try again.");
    }
  }

  function startListening() {
    onPlaySound?.('click');
    stoppedRef.current = false;
    setUserText("");
    setAiText("");

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setStatus("Voice recognition is not supported in this browser.");
      addLog("SpeechRecognition is not available on this browser.", 'error');
      return;
    }

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = navigator.language || "en-US";

      recognition.onstart = () => {
        setListening(true);
        setStatus("Listening...");
        if (onLiveStateChange) onLiveStateChange(true);
        addLog("Speech recognition started - listening...");
      };

      recognition.onresult = async (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }

        setUserText(transcript);

        if (event.results[0].isFinal) {
          console.log("User said:", transcript);
          setListening(false);
          setStatus("Thinking...");
          await askLittleAI(transcript);
        }
      };

      recognition.onerror = (event: any) => {
        const errType = event?.error || "unknown";
        if (errType === "no-speech") {
          setListening(false);
          setStatus("Tap to talk");
          addLog("No speech detected. Ready for input.", "info");
          return;
        }

        if (errType === "aborted") {
          setListening(false);
          setStatus("Tap to talk");
          return;
        }

        console.error("Speech recognition error:", errType);
        addLog(`Speech recognition notice: ${errType}`, 'warn');
        setListening(false);

        if (errType === "not-allowed" || errType === "permission-denied") {
          setStatus("Please allow microphone permission.");
        } else {
          setStatus("Tap to talk");
        }
      };

      recognition.onend = () => {
        setListening(false);
        if (!stoppedRef.current && !speaking) {
          setStatus("Tap to talk");
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (error) {
      console.log("Recognition error / already running:", error);
    }
  }

  function stopListening() {
    onPlaySound?.('outside');
    stoppedRef.current = true;

    try {
      recognitionRef.current?.stop();
    } catch (e) {}

    voiceEngine.stop();

    setListening(false);
    setSpeaking(false);
    setStatus("Tap to talk");
    if (onLiveStateChange) onLiveStateChange(false);
    addLog("Voice session stopped.");
  }

  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      try {
        recognitionRef.current?.stop();
      } catch (e) {}
      voiceEngine.stop();
    };
  }, []);

  const activeEmotionProfile = EMOTION_PROFILES[currentEmotion] || EMOTION_PROFILES.happiness;
  const isRunning = listening || speaking || status === "Thinking...";

  // Minimized Widget View
  if (isMinimized && isRunning) {
    return (
      <div className="fixed bottom-6 right-6 z-50 bg-[#121216]/95 border border-pink-500/40 backdrop-blur-2xl rounded-3xl p-3 shadow-[0_0_50px_rgba(236,72,153,0.4)] flex items-center space-x-3 transition-all animate-bounce-short">
        {/* 3 by 2 Transparent Skin Container with Cute 3D Flower Icon */}
        <div className={`relative flex items-center justify-center w-12 h-8 aspect-[3/2] rounded-xl bg-transparent border border-pink-400/40 backdrop-blur-md shadow-lg shrink-0 ${speaking ? 'orb-speaking-glow' : listening ? 'orb-listening-glow' : 'orb-idle-glow'}`}>
          <CuteFlower3DIcon className="w-5 h-5" />
          <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 ${listening ? 'bg-emerald-400' : speaking ? 'bg-pink-400' : 'bg-cyan-400'} border-2 border-[#121216] rounded-full`}></span>
        </div>

        <div className="min-w-0 max-w-[200px] sm:max-w-[280px]">
          <div className="flex items-center space-x-1.5">
            <span className="text-[11px] font-bold text-white truncate">Little AI</span>
            <span className="text-[9px] font-bold text-pink-300 uppercase">{status}</span>
          </div>
          <p className="text-[10px] text-gray-400 truncate">{aiText || userText || status}</p>
        </div>

        <div className="flex items-center space-x-1 pl-1">
          {onToggleMinimize && (
            <button
              onClick={onToggleMinimize}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs"
              title="Expand Voice View"
            >
              <i className="fas fa-expand"></i>
            </button>
          )}
          <button
            onClick={stopListening}
            className="w-8 h-8 rounded-full bg-red-500/25 hover:bg-red-500/40 text-red-400 flex items-center justify-center text-xs border border-red-500/30"
            title="Cut Phone"
          >
            <i className="fas fa-phone-slash"></i>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full flex flex-col items-center justify-between p-4 sm:p-8 overflow-hidden bg-transparent select-none">
      {/* Background Atmosphere & Ambient Glowing Rings (Crisp, reduced blur) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
         <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] sm:w-[480px] h-[320px] sm:h-[480px] bg-gradient-to-tr ${activeEmotionProfile.auraGradient} rounded-full blur-[60px] transition-all duration-1000 ${
           speaking 
             ? 'scale-125 opacity-80 animate-pulse' 
             : listening 
             ? 'scale-110 opacity-75' 
             : 'scale-90 opacity-30'
         }`}></div>

         {speaking && (
           <>
             <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] sm:w-[600px] h-[420px] sm:h-[600px] bg-gradient-to-r ${activeEmotionProfile.waterFlow} rounded-full blur-[70px] opacity-60 animate-[spin_10s_linear_infinite]`}></div>
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] sm:w-[380px] h-[260px] sm:h-[380px] border border-pink-400/30 rounded-full animate-ping opacity-20"></div>
           </>
         )}

         {listening && (
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[420px] h-[300px] sm:h-[420px] border border-red-500/30 rounded-full animate-pulse opacity-30"></div>
         )}
      </div>

      {/* Top Header Bar */}
      <div className="w-full flex items-center justify-between z-20 flex-wrap gap-2">
        <div className="flex items-center space-x-2">
          {onViewChange && (
            <button
              onClick={() => {
                onPlaySound?.('click');
                onViewChange(AppView.CHAT);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-md active:scale-95 cursor-pointer"
              title="Back to Main Chat"
            >
              <i className="fas fa-arrow-left text-xs text-pink-400"></i>
              <span>Back</span>
            </button>
          )}

          <div className={`px-3.5 py-1.5 rounded-2xl border backdrop-blur-xl flex items-center space-x-2 shadow-lg transition-all bg-transparent ${activeEmotionProfile.badgeBorder}`}>
            <div className="w-9 h-6 aspect-[3/2] rounded-lg bg-transparent border border-pink-400/30 flex items-center justify-center shadow-inner">
              <CuteFlower3DIcon className="w-4 h-4" />
            </div>
            <span className={`text-[10px] sm:text-[10.5px] font-black uppercase tracking-wider ${activeEmotionProfile.badgeText}`}>
              {activeEmotionProfile.label}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 sm:space-x-2">
          {/* Voice Tuning Button */}
          <button
            onClick={() => {
              onPlaySound?.('click');
              setShowVoiceControls(!showVoiceControls);
            }}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center space-x-1.5 shadow-md ${
              showVoiceControls 
                ? 'bg-pink-600/30 border-pink-500 text-pink-300 shadow-[0_0_15px_rgba(236,72,153,0.3)]' 
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300 hover:text-white'
            }`}
            title="Emotional Synthesis & Voice Tuning"
          >
            <i className="fas fa-sliders text-pink-400 text-xs"></i>
            <span className="hidden sm:inline">Voice Engine</span>
          </button>

          {/* Diagnostic Log Toggle */}
          <button
            onClick={() => {
              onPlaySound?.('click');
              setShowLogs(!showLogs);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-white text-xs font-bold transition-all"
            title="Toggle Live Diagnostics"
          >
            <i className="fas fa-terminal text-xs"></i>
          </button>

          {/* Minimize Background Button */}
          {isRunning && onToggleMinimize && (
            <button
              onClick={onToggleMinimize}
              className="px-2.5 sm:px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-xl rounded-xl text-xs font-bold text-white flex items-center space-x-1.5 shadow-lg transition-all active:scale-95 cursor-pointer"
              title="Run in background"
            >
              <i className="fas fa-compress text-xs text-pink-400"></i>
              <span className="hidden sm:inline">Background</span>
            </button>
          )}
        </div>
      </div>

      {/* Voice Tuning Panel Drawer */}
      {showVoiceControls && (
        <div className="w-full max-w-md bg-[#121218]/95 border border-pink-500/30 backdrop-blur-2xl rounded-2xl p-4 shadow-[0_0_40px_rgba(0,0,0,0.8)] z-30 my-2 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="text-xs font-bold text-white flex items-center space-x-1.5">
              <i className="fas fa-heart text-pink-400 text-xs"></i>
              <span>Ultra-Human Female Voice Engine</span>
            </span>
            <button 
              onClick={() => setShowVoiceControls(false)}
              className="text-gray-400 hover:text-white text-xs"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <div className="text-left">
              <p className="text-[11px] font-bold text-pink-300">Emotional Synthesis (TTS)</p>
              <p className="text-[9.5px] text-gray-400">Adaptive emotional pitch & cadence (non-robotic)</p>
            </div>
            <button
              onClick={() => setEmotionalSynthesisEnabled(!emotionalSynthesisEnabled)}
              className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${
                emotionalSynthesisEnabled 
                  ? 'bg-pink-600 text-white shadow-[0_0_12px_rgba(236,72,153,0.5)]' 
                  : 'bg-white/10 text-gray-400'
              }`}
            >
              {emotionalSynthesisEnabled ? 'ENABLED' : 'OFF'}
            </button>
          </div>

          {/* Sweet Natural Female Voice Presets */}
          <div className="pt-2 border-b border-white/5 pb-2.5">
            <div className="text-[10px] font-bold text-gray-300 mb-1.5 flex items-center justify-between">
              <span>Voice Sweetness & Pitch</span>
              <span className="text-pink-400 font-mono">
                {voicePersona === 'sweet_girl' ? '🌸 Sweet & Melodic' : voicePersona === 'gentle_companion' ? '💖 Gentle & Warm' : '✨ Lively & Sparkle'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => {
                  setVoicePersona('sweet_girl');
                  setBaseSpeechPitch(1.12);
                  setBaseSpeechRate(0.94);
                }}
                className={`px-2 py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                  voicePersona === 'sweet_girl'
                    ? 'bg-pink-600/40 border-pink-500 text-white shadow-[0_0_10px_rgba(236,72,153,0.3)]'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                🌸 Sweet Girl
              </button>
              <button
                onClick={() => {
                  setVoicePersona('gentle_companion');
                  setBaseSpeechPitch(1.04);
                  setBaseSpeechRate(0.90);
                }}
                className={`px-2 py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                  voicePersona === 'gentle_companion'
                    ? 'bg-rose-600/40 border-rose-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.3)]'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                💖 Gentle Warm
              </button>
              <button
                onClick={() => {
                  setVoicePersona('lively_sparkle');
                  setBaseSpeechPitch(1.20);
                  setBaseSpeechRate(0.98);
                }}
                className={`px-2 py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                  voicePersona === 'lively_sparkle'
                    ? 'bg-fuchsia-600/40 border-fuchsia-500 text-white shadow-[0_0_10px_rgba(217,70,239,0.3)]'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                ✨ Lively Sweet
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-gray-400 font-bold">
                <span>Speed</span>
                <span className="text-pink-300">{baseSpeechRate.toFixed(2)}x</span>
              </div>
              <input 
                type="range" 
                min="0.75" 
                max="1.25" 
                step="0.02" 
                value={baseSpeechRate} 
                onChange={(e) => setBaseSpeechRate(parseFloat(e.target.value))}
                className="w-full accent-pink-500 cursor-pointer h-1.5 bg-white/10 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-gray-400 font-bold">
                <span>Pitch (Low = Deeper)</span>
                <span className="text-pink-300">{baseSpeechPitch.toFixed(2)}</span>
              </div>
              <input 
                type="range" 
                min="0.75" 
                max="1.35" 
                step="0.02" 
                value={baseSpeechPitch} 
                onChange={(e) => setBaseSpeechPitch(parseFloat(e.target.value))}
                className="w-full accent-pink-500 cursor-pointer h-1.5 bg-white/10 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-gray-400 font-bold">
                <span>Volume</span>
                <span className="text-pink-300">{Math.round(speechVolume * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="1" 
                step="0.05" 
                value={speechVolume} 
                onChange={(e) => setSpeechVolume(parseFloat(e.target.value))}
                className="w-full accent-pink-500 cursor-pointer h-1.5 bg-white/10 rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Interactive Center Area */}
      <div className="z-10 text-center space-y-4 sm:space-y-6 max-w-lg w-full my-auto">
         <div className="space-y-2">
            <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tighter drop-shadow-[0_0_35px_rgba(236,72,153,0.6)]">
              Little Ai <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-fuchsia-300 to-cyan-300 italic">Live</span>
            </h1>
            
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-pink-500/10 border border-pink-500/30 backdrop-blur-md shadow-[0_0_20px_rgba(236,72,153,0.3)]">
              <span className={`w-2.5 h-2.5 rounded-full ${listening ? 'bg-red-500 animate-pulse' : speaking ? 'bg-pink-400 animate-pulse' : 'bg-emerald-400'}`}></span>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-pink-200">
                {status}
              </p>
            </div>
         </div>

         {/* Dialogue Transcript with Dynamic Arrival Glow (Crisp, High Contrast & Subtle Blur) */}
         <div className={`min-h-16 max-h-28 flex flex-col items-center justify-center space-y-1.5 px-5 py-2.5 rounded-2xl bg-black/40 border backdrop-blur-sm overflow-y-auto custom-scrollbar transition-all duration-500 ${
           aiText ? 'border-pink-500/40 shadow-[0_0_20px_rgba(236,72,153,0.25)]' : userText ? 'border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.2)]' : 'border-white/10'
         }`}>
            {userText && (
              <p className="text-cyan-300 font-medium italic text-xs sm:text-sm animate-in fade-in duration-300 tracking-wide">
                "{userText}"
              </p>
            )}

            {aiText && (
              <p className="text-pink-200 font-bold text-sm sm:text-base line-clamp-3 leading-relaxed drop-shadow-[0_0_15px_rgba(236,72,153,0.4)] animate-in fade-in duration-300">
                "{aiText}"
              </p>
            )}

            {!userText && !aiText && (
              <p className="text-gray-400 text-xs font-medium tracking-wide">
                Tap Live Sync to start talking. Little AI replies naturally in your exact language.
              </p>
            )}
         </div>

         {/* BIG LIVE SYNC TAP BUTTON & GLOWING SCALING ORB */}
         <div className="relative inline-block mx-auto my-3">
            {/* Ambient Aura that scales and glows dynamically */}
            <div className={`absolute inset-0 -m-8 sm:-m-14 rounded-full bg-gradient-to-tr ${activeEmotionProfile.auraGradient} blur-3xl transition-all duration-700 pointer-events-none ${
              speaking 
                ? 'scale-145 opacity-100 animate-pulse' 
                : listening
                ? 'scale-125 opacity-90'
                : 'scale-95 opacity-40'
            }`}></div>

            {/* Audio Equalizer Bars above avatar when speaking */}
            {speaking && (
              <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-end space-x-1.5 h-8 pointer-events-none z-20">
                <span className="w-1.5 bg-pink-400 rounded-full animate-[pulse_0.6s_ease-in-out_infinite] h-6 shadow-[0_0_10px_#f472b6]"></span>
                <span className="w-1.5 bg-white rounded-full animate-[pulse_0.8s_ease-in-out_infinite_0.1s] h-8 shadow-[0_0_12px_#ffffff]"></span>
                <span className="w-1.5 bg-cyan-300 rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.2s] h-5 shadow-[0_0_10px_#67e8f9]"></span>
                <span className="w-1.5 bg-pink-500 rounded-full animate-[pulse_0.9s_ease-in-out_infinite_0.15s] h-7 shadow-[0_0_12px_#ec4899]"></span>
                <span className="w-1.5 bg-fuchsia-400 rounded-full animate-[pulse_0.7s_ease-in-out_infinite_0.25s] h-6 shadow-[0_0_10px_#e879f9]"></span>
              </div>
            )}

            {/* Luminous Pulsing Orb Button (Transparent Glass with Dynamic Emotion Glow) */}
            <button
              onClick={listening ? stopListening : startListening}
              className={`flex h-40 w-40 sm:h-48 sm:w-48 items-center justify-center rounded-full text-base sm:text-lg font-bold transition-all duration-500 relative z-10 select-none cursor-pointer backdrop-blur-2xl border ${
                listening
                  ? "bg-red-500/20 border-red-500/60 text-white orb-listening-glow shadow-[0_0_50px_rgba(239,68,68,0.6)]"
                  : speaking
                  ? `bg-gradient-to-tr ${activeEmotionProfile.waterFlow} border-pink-400/70 text-white orb-speaking-glow shadow-[0_0_60px_rgba(236,72,153,0.7)]`
                  : `bg-gradient-to-tr ${activeEmotionProfile.badgeBg} border-pink-500/40 text-white hover:border-pink-400 hover:scale-105 orb-idle-glow shadow-[0_0_35px_rgba(236,72,153,0.35)]`
              }`}
            >
              <div className="flex flex-col items-center justify-center space-y-1.5 pointer-events-none">
                <i className={`fas ${listening ? 'fa-stop' : speaking ? 'fa-volume-high' : 'fa-microphone'} text-3xl ${speaking ? 'animate-pulse text-pink-300 drop-shadow-[0_0_15px_#f472b6]' : listening ? 'text-red-300 drop-shadow-[0_0_15px_#f87171]' : 'text-pink-400 drop-shadow-[0_0_12px_#f472b6]'}`}></i>
                <span className="text-xs sm:text-sm uppercase font-black tracking-wider text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]">
                  {listening ? "Listening" : speaking ? "Speaking" : "Live Sync"}
                </span>
                <span className="text-[9.5px] font-bold text-pink-300/90 font-mono tracking-tight">
                  {listening ? "Tap to Stop" : speaking ? "Sweet Voice Active" : "Sweet Girl Voice"}
                </span>
              </div>
            </button>
         </div>

        {/* Bottom Call Action Controls */}
        <div className="flex justify-center items-center space-x-4 pt-2">
           {/* Stop / Cut Button */}
           <button 
            onClick={stopListening} 
            disabled={!listening && !speaking}
            className={`h-11 px-6 rounded-full flex items-center space-x-2 border transition-all shadow-xl ${
              !listening && !speaking
                ? 'opacity-30 cursor-not-allowed border-white/5 bg-white/5 text-gray-500' 
                : 'border-red-500/60 bg-red-600/35 hover:bg-red-600/55 text-red-200 hover:border-red-400 shadow-red-600/30 active:scale-95'
            }`}
            title="End Live Voice Call"
           >
              <i className="fas fa-phone-slash text-sm text-red-300"></i>
              <span className="text-xs font-bold uppercase tracking-wider text-red-200">End Call</span>
           </button>
        </div>
      </div>

      {/* Diagnostics Logs Drawer */}
      {showLogs && (
        <div className="w-full max-w-lg bg-[#0b0c10]/95 border border-white/15 rounded-2xl p-3 backdrop-blur-2xl text-[11px] font-mono text-gray-300 max-h-44 overflow-y-auto custom-scrollbar z-30 mt-3 animate-in fade-in duration-150">
          <div className="flex justify-between items-center pb-2 border-b border-white/10 text-xs font-bold text-gray-200">
            <span>Diagnostic & Voice Monitor</span>
            <button onClick={() => setDiagnosticLogs([])} className="text-[10px] text-pink-400 hover:underline">Clear</button>
          </div>
          <div className="space-y-1 pt-2">
            {diagnosticLogs.length === 0 ? (
              <p className="text-gray-500 italic">No logs yet. Tap Live Sync to talk.</p>
            ) : (
              diagnosticLogs.map((log, idx) => (
                <div key={idx} className={log.includes('ERROR') ? 'text-rose-400' : log.includes('WARN') ? 'text-amber-400' : 'text-gray-300'}>
                  {log}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveView;
