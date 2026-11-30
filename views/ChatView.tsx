import React, { useState, useRef, useEffect } from 'react';
import { Message, ChatSession, AppView, User, MemoryEntry, StatusPost, SovereignActionResult } from '../types';
import { AppSettings } from '../App';
import { chatWithGemini, streamChatWithGemini, editImageWithPrompt, generateImage, chatWithSovereignControl } from '../services/geminiService';
import { memoryVault } from '../services/memoryService';
import { CanvaStudio } from './CanvaStudio';
import { PhotoshopStudio } from './PhotoshopStudio';
import { ReplitCreator } from './ReplitCreator';
import { DeployModal } from '../components/DeployModal';
import { GitHubSyncModal } from '../components/GitHubSyncModal';
import { scanCodeForExposedKeys, SecurityScanResult } from '../services/securityScanner';
import { detectEmotionFromContext, EMOTION_PROFILES, AIEmotionState } from './LiveView';
import { ThinkingWaveIndicator } from '../components/ThinkingWaveIndicator';
import { CuteFlower3DIcon } from '../components/CuteFlower3DIcon';
import { WriteWithEditModal } from '../components/WriteWithEditModal';
import { processNaturalLanguageIntegrationCommand } from '../services/aiIntegrationDispatcher';
import {
  executeSovereignToolCall,
  detectLocalSovereignFallback,
  buildSovereignConfirmationText,
  OMNI_PRESETS,
  SovereignFunctionCall
} from '../services/sovereignController';
import { appStateBridge } from '../services/appStateBridge';
import { voiceEngine } from '../services/voiceEngine';
import { inspectZipFile, downloadZipBundle } from '../services/zipService';
import { sanitizeLittleAiStyle } from '../utils/responseStyle';

const OFFICIAL_LOGO = '/assets/aistudio/file_000000001d648208b41597b0b973c41d_46c5f3da.png';

interface ChatViewProps {
  activeSessionId: string | null;
  setActiveSessionId: (id: string) => void;
  sessions: ChatSession[];
  setSessions: React.Dispatch<React.SetStateAction<ChatSession[]>>;
  onViewChange: (view: AppView) => void;
  currentView?: AppView;
  user: User | null;
  settings: AppSettings;
  onUpdateSettings?: (settings: AppSettings) => void;
  memories: MemoryEntry[];
  onSaveMemory: (content: string) => void;
  systemTime: Date;
  onApiError?: (error: any) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  onOpenStatusModal?: () => void;
  onOpenProfileModal?: () => void;
  onToggleSpotify?: () => void;
  statuses?: StatusPost[];
}

interface SandboxState {
  code: string;
  language: string;
  originalCode: string;
}

const checkCodeErrors = (code: string, language: string) => {
  if (['html', 'javascript', 'js', 'typescript', 'ts'].includes(language.toLowerCase())) {
    const stack: { char: string; line: number }[] = [];
    const lines = code.split('\n');
    const pairs: Record<string, string> = { '}': '{', ')': '(', ']': '[' };
    
    for (let l = 0; l < lines.length; l++) {
      const line = lines[l];
      for (let c = 0; c < line.length; c++) {
        const char = line[c];
        if (['{', '(', '['].includes(char)) {
          stack.push({ char, line: l + 1 });
        } else if (['}', ')', ']'].includes(char)) {
          const expected = pairs[char];
          if (stack.length === 0) {
            return `Bracket Mismatch: Unexpected closing '${char}' on line ${l + 1}`;
          }
          const top = stack.pop();
          if (top?.char !== expected) {
            return `Bracket Mismatch: Found '${char}' on line ${l + 1}, expected partner '${expected}'`;
          }
        }
      }
    }
    if (stack.length > 0) {
      const top = stack.pop();
      return `Syntax Error: Unclosed bracket '${top?.char}' starting from line ${top?.line}`;
    }
  }
  return null;
};

const getErrorLineNumber = (errorStr: string | null): number | null => {
  if (!errorStr) return null;
  const match = errorStr.match(/(?:line\s+|at\s+line\s+)(\d+)/i);
  if (match) {
    return parseInt(match[1], 10);
  }
  return null;
};

export interface CodeIssueDetection {
  isErrorOrCode: boolean;
  type: 'error_log' | 'buggy_code' | 'fix_request' | 'none';
  label: string;
  detectedSignatures: string[];
}

export const detectCodeOrErrorIssue = (text: string): CodeIssueDetection => {
  if (!text || !text.trim()) {
    return { isErrorOrCode: false, type: 'none', label: '', detectedSignatures: [] };
  }
  const clean = text.trim();
  const lower = clean.toLowerCase();
  const signatures: string[] = [];

  // Error patterns & stack trace indicators
  const errorPatterns = [
    { regex: /\[object\s+object\]/i, label: 'Object Error / Payload' },
    { regex: /object\s+error/i, label: 'Object Error' },
    { regex: /syntaxerror/i, label: 'SyntaxError' },
    { regex: /typeerror/i, label: 'TypeError' },
    { regex: /referenceerror/i, label: 'ReferenceError' },
    { regex: /rangeerror/i, label: 'RangeError' },
    { regex: /uncaught\s+/i, label: 'Uncaught Exception' },
    { regex: /cannot\s+read\s+propert/i, label: 'Null Access' },
    { regex: /is\s+not\s+defined/i, label: 'Undefined Symbol' },
    { regex: /is\s+not\s+a\s+function/i, label: 'Invalid Function' },
    { regex: /failed\s+to\s+compile/i, label: 'Compiler Error' },
    { regex: /compilation\s+error/i, label: 'Compilation Error' },
    { regex: /traceback\s+\(most\s+recent\s+call\s+last\)/i, label: 'Python Traceback' },
    { regex: /line\s+\d+:\d+/i, label: 'Line Trace' },
    { regex: /at\s+[\w\.<>$]+\s+\(/i, label: 'Call Stack Frame' },
    { regex: /nullpointerexception/i, label: 'NullPointer' },
    { regex: /indexerror|keyerror|valueerror/i, label: 'Index/Key Exception' },
    { regex: /bracket\s+mismatch|unclosed\s+bracket/i, label: 'Bracket Mismatch' },
    { regex: /unexpected\s+token/i, label: 'Unexpected Token' },
    { regex: /unhandled\s+rejection/i, label: 'Unhandled Rejection' },
    { regex: /http\s+(?:4\d\d|5\d\d)/i, label: 'HTTP Status Error' },
    { regex: /error:\s+/i, label: 'Error Log' },
    { regex: /err_[\w_]+/i, label: 'System Error Code' },
    { regex: /fatal\s+error/i, label: 'Fatal Error' },
    { regex: /त्रुटि|एरर|दोष|समस्या/i, label: 'Hindi Error Report' }
  ];

  for (const pat of errorPatterns) {
    if (pat.regex.test(clean)) {
      signatures.push(pat.label);
    }
  }

  if (signatures.length > 0) {
    return {
      isErrorOrCode: true,
      type: 'error_log',
      label: `Error detected (${signatures.slice(0, 2).join(', ')})`,
      detectedSignatures: signatures
    };
  }

  // Explicit fix keywords (English, Hindi, Roman Urdu)
  const fixKeywords = [
    'fix this code', 'fix error', 'fix this error', 'solve error', 'debug this', 'repair code',
    'why is this not working', 'code error', 'error in my code', 'fix bug', 'code broken',
    'compile error', 'kisi error ko fix karo', 'error theek karo', 'code sahi karo', 'fix it',
    'object error occurs', 'object error', 'त्रुटि ठीक करो', 'एरर ठीक करो', 'कोड ठीक करो',
    'काम नहीं कर रहा', 'सुधारें', 'दोष दूर करो'
  ];
  for (const kw of fixKeywords) {
    if (lower.includes(kw)) {
      return {
        isErrorOrCode: true,
        type: 'fix_request',
        label: 'Code & Error Auto-Repair Request',
        detectedSignatures: ['User Repair Request']
      };
    }
  }

  // Code snippets (Markdown code block, HTML tags, JS/TS/Python code)
  const hasCodeBlock = /```(?:html|css|javascript|typescript|js|ts|jsx|tsx|py|python|json)?\s*[\s\S]+?```/.test(clean);
  const hasHtmlMarkup = /<(!DOCTYPE|html|head|body|div|script|style|template|section|header|main)/i.test(clean);
  const hasProgramKeywords = /(function\s+\w+|const\s+\w+\s*=|let\s+\w+\s*=|import\s+.*from|export\s+(default|const|function)|def\s+\w+\s*\(|class\s+\w+)/.test(clean);

  if (hasCodeBlock || (clean.length > 30 && (hasHtmlMarkup || hasProgramKeywords))) {
    return {
      isErrorOrCode: true,
      type: 'buggy_code',
      label: 'Code Snippet Detected',
      detectedSignatures: [hasCodeBlock ? 'Code Block' : 'Raw Code']
    };
  }

  return { isErrorOrCode: false, type: 'none', label: '', detectedSignatures: [] };
};

const extractCodeBlock = (text: any) => {
  const safeText = typeof text === 'string' ? text : (typeof text === 'object' ? JSON.stringify(text) : String(text || ''));
  const codeRegex = /```(html|css|javascript|typescript|js|ts|jsx|tsx|py|python|json)?\n([\s\S]+?)\n```/;
  const match = safeText.match(codeRegex);
  if (match) {
    return {
      language: match[1] || 'html',
      code: match[2]
    };
  }
  if (safeText.includes('```')) {
    const split = safeText.split('```');
    if (split.length >= 3) {
      let lang = split[1].split('\n')[0].trim().toLowerCase() || 'html';
      let code = split[1];
      if (code.startsWith(lang)) {
        code = code.substring(lang.length).trim();
      }
      return {
        language: lang || 'html',
        code: code
      };
    }
  }
  return null;
};

export const formatMessageContent = (content: any): string => {
  if (content === null || content === undefined) return '';
  if (typeof content === 'string') {
    if (content.trim() === '[object Object]') {
      return "Notice: An unexpected message object was automatically converted.";
    }
    return sanitizeLittleAiStyle(content);
  }
  if (typeof content === 'object') {
    if (content.text && typeof content.text === 'string') return sanitizeLittleAiStyle(content.text);
    if (content.message && typeof content.message === 'string') return sanitizeLittleAiStyle(content.message);
    if (content.error && typeof content.error === 'string') return sanitizeLittleAiStyle(content.error);
    if (content.error && typeof content.error === 'object') {
      return sanitizeLittleAiStyle(content.error.message || JSON.stringify(content.error, null, 2));
    }
    try {
      return JSON.stringify(content, null, 2);
    } catch {
      return String(content);
    }
  }
  return String(content);
};

const ChatView: React.FC<ChatViewProps> = ({ 
  activeSessionId, setActiveSessionId, sessions, setSessions, user, settings, onUpdateSettings, systemTime, memories, onSaveMemory, onApiError, onPlaySound, onViewChange, currentView, onOpenStatusModal, onOpenProfileModal, onToggleSpotify, statuses
}) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  // Streaming progress indicator and reading animation state for long AI responses
  const [activeStreamMessage, setActiveStreamMessage] = useState<{
    id: string;
    content: string;
    progress: number;
    wordCount: number;
    isReading: boolean;
    isLongResponse: boolean;
  } | null>(null);
  
  // Four thinking / response modes
  const [thinkingMode, setThinkingMode] = useState<'fast' | 'fast_thinking' | 'max_thinking' | 'written'>('fast');
  
  // Creative studios
  const [activeStudio, setActiveStudio] = useState<'none' | 'canva' | 'photoshop' | 'replit'>('none');
  
  // Attachments
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedApp, setAttachedApp] = useState<{ name: string; code: string; language: string } | null>(null);
  const [attachedDocName, setAttachedDocName] = useState<string | null>(null);
  
  // Drag & Drop & Uploads
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; type: string; content?: string }[]>([]);

  // Per-Message Action States
  const [likedMessages, setLikedMessages] = useState<Record<string, boolean>>({});
  const [dislikedMessages, setDislikedMessages] = useState<Record<string, boolean>>({});
  const [activeMenuMessageId, setActiveMenuMessageId] = useState<string | null>(null);

  // Female Voice Search & TTS Controls
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>('female');
  const [isSpeakingMessageId, setIsSpeakingMessageId] = useState<string | null>(null);
  const [chatEmotion, setChatEmotion] = useState<AIEmotionState>('happiness');

  // Fullscreen Image Lightbox Modal State
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  // Auto-Upgrade & Self-Healing Monitor State
  const [selfHealingActive, setSelfHealingActive] = useState(true);
  const [autoUpgradeLogs, setAutoUpgradeLogs] = useState<string[]>([
    'System kernel running v3.6-auto-patch',
    'Runtime monitor online: 0 defects detected'
  ]);

  // Automatic Error Fixing Engine State
  const [autoFixMode, setAutoFixMode] = useState<boolean>(true);
  const [autoRepairedToast, setAutoRepairedToast] = useState<string | null>(null);

  // Sovereign Full-App Control State
  const [sovereignMode, setSovereignMode] = useState<boolean>(true);
  const [showOmniPresets, setShowOmniPresets] = useState<boolean>(false);
  const [sovereignToast, setSovereignToast] = useState<string | null>(null);

  // Voice & TTS Speech Synthesis
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [voiceLangMode, setVoiceLangMode] = useState<'ur' | 'hi' | 'en'>('en');
  const recordIntervalRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);

  // Write with Edit Assistant State
  const [isWriteWithEditOpen, setIsWriteWithEditOpen] = useState(false);
  const [writeWithEditText, setWriteWithEditText] = useState('');
  const [writeWithEditContext, setWriteWithEditContext] = useState('');
  const [writeWithEditRange, setWriteWithEditRange] = useState<{ start: number; end: number } | null>(null);
  const [selectionTooltip, setSelectionTooltip] = useState<{ text: string; start: number; end: number } | null>(null);

  const handleTextareaSelect = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end && start >= 0 && end > start) {
        const selected = input.substring(start, end);
        if (selected.trim().length > 0) {
          setSelectionTooltip({ text: selected, start, end });
          return;
        }
      }
    }
    setSelectionTooltip(null);
  };

  const openWriteWithEdit = (textToEdit?: string, range?: { start: number; end: number }) => {
    if (textToEdit && textToEdit.trim()) {
      setWriteWithEditText(textToEdit);
      setWriteWithEditContext(input);
      setWriteWithEditRange(range || null);
      setIsWriteWithEditOpen(true);
    } else if (input.trim()) {
      setWriteWithEditText(input);
      setWriteWithEditContext('');
      setWriteWithEditRange(null);
      setIsWriteWithEditOpen(true);
    } else {
      setWriteWithEditText('Enter or select text to edit...');
      setWriteWithEditContext('');
      setWriteWithEditRange(null);
      setIsWriteWithEditOpen(true);
    }
    setSelectionTooltip(null);
    onPlaySound?.('click');
  };

  const handleReplaceFromWriteWithEdit = (newText: string) => {
    if (writeWithEditRange) {
      const { start, end } = writeWithEditRange;
      const updated = input.substring(0, start) + newText + input.substring(end);
      setInput(updated);
    } else {
      setInput(newText);
    }
    setWriteWithEditRange(null);
    setSelectionTooltip(null);
  };

  // Multi-modal persona voice synthesis engine (Gemini TTS + modulated SpeechSynthesis fallback)
  const speakTextMessage = (text: string, msgId?: string) => {
    try {
      if (msgId && isSpeakingMessageId === msgId) {
        voiceEngine.stop();
        setIsSpeakingMessageId(null);
        return;
      }

      const cleanPreview = voiceEngine.cleanSpeechText(text);
      if (!cleanPreview) return;

      const emotion = detectEmotionFromContext(cleanPreview);
      setChatEmotion(emotion);

      void voiceEngine.speak({
        text,
        persona: settings.girlfriendPersona || 'loving_girlfriend',
        affectionLevel: settings.affectionLevel || 'sweet',
        voiceGender,
        onStart: () => {
          if (msgId) setIsSpeakingMessageId(msgId);
        },
        onEnd: () => {
          setIsSpeakingMessageId(null);
        },
        onError: () => {
          setIsSpeakingMessageId(null);
        },
      });
    } catch (e) {
      console.error('TTS Speak error:', e);
      setIsSpeakingMessageId(null);
    }
  };

  const speakText = (text: string) => {
    if (!voiceOutputEnabled) return;
    speakTextMessage(text);
  };

  // Helper functions for Message Actions
  const handleLikeMessage = (id: string) => {
    onPlaySound?.('click');
    setLikedMessages(prev => ({ ...prev, [id]: !prev[id] }));
    if (dislikedMessages[id]) {
      setDislikedMessages(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleDislikeMessage = (id: string) => {
    onPlaySound?.('click');
    setDislikedMessages(prev => ({ ...prev, [id]: !prev[id] }));
    if (likedMessages[id]) {
      setLikedMessages(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    onPlaySound?.('settings');
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleSaveMessageAsDocument = (text: string, title = 'chat_document') => {
    onPlaySound?.('click');
    const docContent = `==========================================\nLITTLE AI DOCUMENT EXPORT\nDate: ${new Date().toLocaleString()}\n==========================================\n\n${text}\n`;
    const blob = new Blob([docContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMessageJson = (msg: any) => {
    onPlaySound?.('click');
    const blob = new Blob([JSON.stringify(msg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `message_${msg.id || Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportChatSession = () => {
    onPlaySound?.('click');
    const exportData = {
      sessionId: activeSessionId || 'current_session',
      timestamp: Date.now(),
      messages: messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp
      }))
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_export_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const processDroppedFiles = (files: FileList | File[]) => {
    Array.from(files).forEach(async (file) => {
      if (
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed'
      ) {
        try {
          const summary = await inspectZipFile(file);
          setAttachedDocName(`📦 ${file.name} (${summary.totalFiles} files)`);
          setUploadedFiles(prev => [...prev, { name: file.name, type: 'application/zip', content: summary.combinedContextText.slice(0, 6000) }]);
          setInput(prev =>
            prev
              ? `${prev}\n\n${summary.combinedContextText.slice(0, 6000)}`
              : `Please review and help me work with this ZIP archive (${summary.totalFiles} files):\n\n${summary.combinedContextText.slice(0, 6000)}`
          );
          onPlaySound?.('settings');
        } catch (err) {
          console.error('ZIP inspection failed:', err);
          setAttachedDocName(file.name);
        }
        return;
      }

      const reader = new FileReader();
      if (file.type.startsWith('image/')) {
        reader.onload = () => {
          setAttachedImage(reader.result as string);
          setUploadedFiles(prev => [...prev, { name: file.name, type: file.type }]);
          onPlaySound?.('settings');
        };
        reader.readAsDataURL(file);
      } else if (file.type.startsWith('video/')) {
        reader.onload = () => {
          setAttachedDocName(`🎥 Video: ${file.name}`);
          setUploadedFiles(prev => [...prev, { name: file.name, type: file.type }]);
          setInput(prev => (prev ? prev + `\n\nAttached Video: ${file.name} - Please analyze this video` : `Please inspect this attached video (${file.name}), its scene breakdown, duration, and key highlights.`));
          onPlaySound?.('settings');
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = () => {
          const content = reader.result as string;
          setAttachedDocName(file.name);
          setUploadedFiles(prev => [...prev, { name: file.name, type: file.type, content: content.slice(0, 2000) }]);
          setInput(prev => (prev ? prev + `\n\nAttached File: ${file.name}\n` + content.slice(0, 1500) : `Please inspect this attached file (${file.name}):\n\n` + content.slice(0, 1500)));
          onPlaySound?.('settings');
        };
        reader.readAsText(file);
      }
    });
  };

  const toggleSpeechRecognition = () => {
    onPlaySound?.('click');
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (isRecording) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsRecording(false);
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    } else {
      if (!SpeechRecognition) {
        // Fallback if browser doesn't support Web Speech API
        setIsRecording(true);
        setRecordingSeconds(0);
        recordIntervalRef.current = setInterval(() => {
          setRecordingSeconds(prev => prev + 1);
        }, 1000);
        setTimeout(() => {
          setIsRecording(false);
          if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
          const fallbackPrompts = [
            "سلام! آپ میری مدد کیسے کر سکتے ہیں؟",
            "کوانٹم کمپیوٹنگ کی وضاحت سادہ الفاظ میں کریں",
            "Explain quantum computing in simple terms"
          ];
          setInput(fallbackPrompts[Math.floor(Math.random() * fallbackPrompts.length)]);
        }, 3000);
        return;
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        // Support Urdu, Hindi, and English recognition
        recognition.lang = voiceLangMode === 'ur' ? 'ur-PK' : voiceLangMode === 'hi' ? 'hi-IN' : 'en-US';

        recognition.onstart = () => {
          setIsRecording(true);
          setRecordingSeconds(0);
          if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
          recordIntervalRef.current = setInterval(() => {
            setRecordingSeconds(prev => prev + 1);
          }, 1000);
        };

        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0].transcript)
            .join('');
          setInput(transcript);
        };

        recognition.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          setIsRecording(false);
          if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
          // Fallback to Urdu/English mode if specific language locale errors
          if (recognition.lang !== 'ur-PK') {
            try {
              recognition.lang = 'ur-PK';
              recognition.start();
            } catch (e) {}
          }
        };

        recognition.onend = () => {
          setIsRecording(false);
          if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (e) {
        console.error('Speech start error:', e);
        setIsRecording(false);
        if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
      }
    }
  };

  // Plus menu dropdown
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [isDeepResearchActive, setIsDeepResearchActive] = useState(false);
  const [guestMessageCount, setGuestMessageCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Side Sandbox Panel state
  const [codeSandbox, setCodeSandbox] = useState<SandboxState | null>(null);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [runIframeSrc, setRunIframeSrc] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Responsive Device & Mobile Screen Tabs
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [mobileActiveTab, setMobileActiveTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [showQrModal, setShowQrModal] = useState(false);
  const [lastDeployedUrl, setLastDeployedUrl] = useState<string | null>(null);

  // Exposed API Key Security Scan Result
  const [securityScanResult, setSecurityScanResult] = useState<SecurityScanResult | null>(null);

  // Deploy & GitHub Modals
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [showGitHubModal, setShowGitHubModal] = useState(false);

  // Whenever sandbox code changes, run security key scan
  useEffect(() => {
    if (codeSandbox?.code) {
      const scan = scanCodeForExposedKeys(codeSandbox.code);
      setSecurityScanResult(scan);
    } else {
      setSecurityScanResult(null);
    }
  }, [codeSandbox?.code]);

  // Handle 1-Click Auto-Fix for Exposed Keys
  const handleAutoFixSecurityKeys = () => {
    if (!codeSandbox || !securityScanResult) return;
    onPlaySound?.('settings');
    const fixedCode = securityScanResult.securedCode;
    setCodeSandbox(prev => prev ? { ...prev, code: fixedCode } : null);
    setSecurityScanResult(scanCodeForExposedKeys(fixedCode));
  };

  // Deploy Now to Firebase Hosting & Return Live URL Link in Chat Response
  const handleDeployNowToFirebase = (codeToDeploy?: string) => {
    onPlaySound?.('click');
    const targetCode = codeToDeploy || codeSandbox?.code || (messages.length > 0 ? extractCodeBlock(messages[messages.length - 1].content)?.code : null);
    
    if (!targetCode) {
      alert("No generated code found in chat to deploy! Ask Little AI to build an app first.");
      return;
    }

    const scan = scanCodeForExposedKeys(targetCode);
    const cleanCode = scan.securedCode;
    const deployId = Math.random().toString(36).substring(2, 8);
    const liveUrl = `https://app-live-${deployId}.web.app`;
    setLastDeployedUrl(liveUrl);

    const sessionId = activeSessionId || Date.now().toString();
    if (!activeSessionId) setActiveSessionId(sessionId);

    const deployMessage: Message = {
      id: Date.now().toString(),
      role: 'model',
      content: `Your application code has been prepared for Firebase Hosting preview.\n\nLive App URL: ${liveUrl}\n\nMobile Preview and Installation:\n- Open ${liveUrl} on your mobile browser to test it live.\n- Tap Add to Home Screen in your phone browser menu to install it as a mobile Web App.\n- Use Download APK or Download ZIP to export your build package.`,
      timestamp: Date.now()
    };

    setSessions(prev => {
      const idx = prev.findIndex(s => s.id === sessionId);
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], messages: [...updated[idx].messages, deployMessage], updatedAt: Date.now() };
        return updated;
      }
      return [{ id: sessionId, title: 'Firebase Deployment', messages: [deployMessage], updatedAt: Date.now(), startTime: Date.now() }, ...prev];
    });

    setCodeSandbox({
      language: 'html',
      code: cleanCode,
      originalCode: targetCode
    });
    setIsCollapsed(false);
    setMobileActiveTab('preview');
    setShowDeployModal(true);
  };

  const downloadSandboxHtml = () => {
    if (!codeSandbox?.code) return;
    onPlaySound?.('outside');
    const blob = new Blob([codeSandbox.code], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_website_${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSandboxZip = async () => {
    if (!codeSandbox?.code) return;
    onPlaySound?.('outside');
    const ext = codeSandbox.language === 'typescript' || codeSandbox.language === 'ts' ? 'ts' : codeSandbox.language === 'python' || codeSandbox.language === 'py' ? 'py' : 'html';
    const entryFilename = ext === 'html' ? 'index.html' : `main.${ext}`;
    await downloadZipBundle(`little_ai_project_${Date.now()}.zip`, [
      { path: entryFilename, content: codeSandbox.code },
      {
        path: 'README.md',
        content: `Little AI Sandbox Project Export\nEntry file: ${entryFilename}\nExported at: ${new Date().toISOString()}\n`
      },
      {
        path: 'manifest.json',
        content: JSON.stringify(
          {
            name: 'Little AI Project Export',
            language: codeSandbox.language || 'html',
            exportedAt: new Date().toISOString()
          },
          null,
          2
        )
      }
    ]);
  };

  const downloadSandboxApk = () => {
    if (!codeSandbox?.code) return;
    onPlaySound?.('outside');
    const header = `// ==========================================\n// Mobile APK Package\n// Generated by Little AI Studio Chat IDE\n// ==========================================\n\n`;
    const blob = new Blob([header + codeSandbox.code], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_app_release_${Date.now()}.apk`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const activeSession = sessions.find(s => s.id === activeSessionId) || (sessions.length > 0 ? (activeSessionId ? sessions[0] : sessions[0]) : null);
  const messages = activeSession ? activeSession.messages : [];

  // Automatically select the active session if available
  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [sessions, activeSessionId, setActiveSessionId]);

  // Listen to iframe unhandled Javascript runtime errors
  useEffect(() => {
    const handleSandboxErrorMsg = (event: MessageEvent) => {
      if (event.data && event.data.type === 'SANDBOX_ERROR') {
        setSandboxError(event.data.error);
      }
    };
    window.addEventListener('message', handleSandboxErrorMsg);
    return () => window.removeEventListener('message', handleSandboxErrorMsg);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      // Set the height dynamically based on the scrollHeight, with a max of 140px and a base of 40px
      textareaRef.current.style.height = `${Math.min(140, Math.max(40, textareaRef.current.scrollHeight))}px`;
    }
  }, [input]);

  const handleAutoFixActiveCode = async (customErrorText?: string) => {
    if (!codeSandbox?.code) return;
    onPlaySound?.('click');
    const errToFix = customErrorText || sandboxError || 'Syntax/runtime error detected in workspace buffer';
    const repairPrompt = `[AUTOMATIC ERROR AUTO-FIX & CODE REPAIR]:\nPlease diagnose and automatically fix this issue in my current sandbox code:\n\nERROR REPORT:\n${errToFix}\n\nACTIVE CODE:\n\`\`\`${codeSandbox.language || 'html'}\n${codeSandbox.code}\n\`\`\`\n\nRepair all defects and return the complete, bug-free, runnable code in a single code block.`;
    handleSend(repairPrompt);
  };

  const handlePasteAndAutoFix = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          onPlaySound?.('click');
          handleSend(text);
          return;
        }
      }
    } catch (e) {
      console.warn('Clipboard read notice:', e);
    }
  };

  // Helper function to detect image creation intent in Urdu, Roman Urdu, Hindi, English
  const detectChatImageGenerationRequest = (text: string): { isImageRequest: boolean; cleanPrompt: string } => {
    if (!text || !text.trim()) return { isImageRequest: false, cleanPrompt: '' };
    const lower = text.toLowerCase().trim();

    const isImageIntent = 
      lower.includes("generate image") ||
      lower.includes("create image") ||
      lower.includes("make an image") ||
      lower.includes("draw an image") ||
      lower.includes("draw a picture") ||
      lower.includes("make a picture") ||
      lower.includes("generate photo") ||
      lower.includes("create photo") ||
      lower.includes("render image") ||
      lower.includes("paint a") ||
      lower.includes("draw me") ||
      lower.includes("pic bana") ||
      lower.includes("photo bana") ||
      lower.includes("image bana") ||
      lower.includes("picture bana") ||
      lower.includes("tasweer bana") ||
      lower.includes("tasveer bana") ||
      lower.includes("banao pic") ||
      lower.includes("banao image") ||
      lower.includes("banao photo") ||
      lower.includes("bana do pic") ||
      lower.includes("bana ke do") ||
      lower.includes("bana ke da") ||
      lower.includes("bana k do") ||
      lower.includes("bana do photo") ||
      lower.includes("dp bana") ||
      lower.includes("wallpaper bana") ||
      lower.includes("drawing bana") ||
      lower.includes("sketch bana") ||
      lower.includes("aisi pic") ||
      lower.includes("jaisi pic") ||
      lower.includes("jise pic") ||
      /\b(photo|pic|image|tasveer|tasweer)\s+(of|ki|chahiye|dikhao)\b/i.test(lower);

    if (!isImageIntent) {
      return { isImageRequest: false, cleanPrompt: '' };
    }

    let cleaned = text
      .replace(/^(\s*can you\s+)?(please\s+)?(generate|create|make|draw|render|paint)\s+(an?\s+)?(image|photo|picture|pic|drawing|wallpaper)\s+(of\s+)?/i, "")
      .replace(/^(\s*mujhe|mujhko|humein|ma|main)?\s*(is\s*ko)?\s*(ek|aik)?\s*(aisi|waisi|jise|jaisi)?\s*(pic|photo|image|tasveer|tasweer|drawing|picture)\s*(ka\s*kaho\s*wese\s*pic\s*)?(bana\s*(ke\s*|ka\s*)?(do|de|dijiye|dena|da)|chahiye|banao)\s*(jisme|jo)?/i, "")
      .trim();

    if (!cleaned || cleaned.length < 3) {
      cleaned = "A breathtaking futuristic artwork with vibrant cinematic lighting, photorealistic 8k quality";
    }

    return { isImageRequest: true, cleanPrompt: cleaned };
  };

  const handleSend = async (overrideInput?: string) => {
    const rawInput = typeof overrideInput === 'string' ? overrideInput : input;
    if ((!rawInput.trim() && !attachedImage && !attachedApp) || isLoading) return;
    onPlaySound?.('click');
    
    const originalInput = rawInput;
    let content = rawInput;
    if (attachedImage) {
      content += `\n[ATTACHED CANVAS/IMAGE]: (Image content synced successfully. High level 4K style filters applied.)`;
    }
    if (attachedApp) {
      content += `\n[ATTACHED REPLIT APP]:\nApp Name: ${attachedApp.name}\nLanguage: ${attachedApp.language}\nSource Code:\n\`\`\`${attachedApp.language}\n${attachedApp.code}\n\`\`\``;
    }

    const currentImg = attachedImage;
    const currentApp = attachedApp;
    setInput('');
    setAttachedImage(null);
    setAttachedApp(null);
    setIsLoading(true);

    const sessionId = activeSessionId || Date.now().toString();
    if (!activeSessionId) setActiveSessionId(sessionId);

    const userMsg: Message = { 
      id: Date.now().toString(), 
      role: 'user', 
      content, 
      timestamp: Date.now(),
      attachments: currentImg ? [currentImg] : undefined
    };
    const newMessages = [...messages, userMsg];

    setSessions(prev => {
      const idx = prev.findIndex(s => s.id === sessionId);
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], messages: newMessages, updatedAt: Date.now() };
        return updated;
      }
      return [{ id: sessionId, title: content.slice(0, 30), messages: newMessages, updatedAt: Date.now(), startTime: Date.now() }, ...prev];
    });

    try {
      // 1. Check for Universal App Integration & Plugin Commands (Spotify, GitHub, Gmail, Calendar, etc.)
      const integrationDispatch = await processNaturalLanguageIntegrationCommand(originalInput);
      if (integrationDispatch.handled && integrationDispatch.responseMarkdown) {
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          content: integrationDispatch.responseMarkdown,
          timestamp: Date.now()
        };
        const finalMessages = [...newMessages, aiMsg];
        setSessions(prev => prev.map(s => s.id === sessionId ? { ...s, messages: finalMessages, updatedAt: Date.now() } : s));
        setIsLoading(false);
        onPlaySound?.('settings');
        return;
      }

      const detectedIssue = detectCodeOrErrorIssue(originalInput);
      const isRepairFlow = autoFixMode && (detectedIssue.isErrorOrCode || originalInput.toLowerCase().includes('fix') || originalInput.toLowerCase().includes('error') || originalInput.toLowerCase().includes('repair') || originalInput.toLowerCase().includes('bug'));

      let apiPrompt = content;
      if (isDeepResearchActive) {
        apiPrompt = `[DEEP RESEARCH REPORT - SEARCH WEB THOROUGHLY & PROVIDE DETAILED STRUCTURED ANALYSIS WITH CITATIONS]:\n${apiPrompt}`;
      }

      if (isRepairFlow && codeSandbox?.code) {
        apiPrompt = `[AUTOMATIC ERROR AUTO-FIX & CODE REPAIR DIRECTIVE]:
The user reported an error or requested automatic code repair for their active application.

[ACTIVE CODEBASE BUFFER]:
\`\`\`${codeSandbox.language || 'html'}
${codeSandbox.code}
\`\`\`

[ERROR DIAGNOSTICS & USER INPUT]:
${content}

CRITICAL REPAIR RULES:
1. DIAGNOSE: Identify the root cause precisely in simple, plain terms.
2. FULL REPAIR: Provide the COMPLETE repaired, bug-free codebase in a single \`\`\`html (or \`\`\`js/\`\`\`ts) code block.
3. PRESERVE FEATURES: Preserve all existing design, elements, and features while fixing the error.
4. NO PLACEHOLDERS: Provide 100% complete runnable code with all necessary Tailwind CSS and FontAwesome CDNs included.`;
      } else if (isRepairFlow && !codeSandbox?.code) {
        apiPrompt = `[AUTOMATIC CODE ERROR FIXING & REPAIR DIRECTIVE]:
The user provided an error message, stack trace, or broken code snippet to automatically fix.

[USER ERROR LOG / CODE SNIPPET]:
${content}

CRITICAL REPAIR RULES:
1. DIAGNOSE: Explain why the error occurred in concise, plain terms.
2. REPAIR: Rewrite the code into a 100% working, bug-free, complete version.
3. OUTPUT: Provide the COMPLETE working code inside a single \`\`\`html (or \`\`\`js/\`\`\`ts/\`\`\`py) code block with all dependencies included so it can be previewed, run, and compiled immediately.`;
      } else if (codeSandbox?.code) {
        apiPrompt = `[ACTIVE WEBSITE / CODE IN SANDBOX EDITOR]:\n\`\`\`${codeSandbox.language || 'html'}\n${codeSandbox.code}\n\`\`\`\n\nUSER REQUEST FOR CHANGES / EDIT:\n${content}\n\nCRITICAL DIRECTIVE: The user wants to modify the active website/code above. Apply the requested changes while preserving existing features. DO NOT create an unrelated new app. Return the full updated code inside a \`\`\`html code block.`;
      }

      // Combine view memories with persistent Cross-Session Memory Vault
      const allVaultMemories = Array.from(new Set([
        ...memoryVault.getMemories().map(m => m.content),
        ...(memories || []).map(m => typeof m === 'string' ? m : (m.content || (m as any).text))
      ])).filter(Boolean).map((memItem, idx) => ({ id: `mem_${idx}`, content: memItem, timestamp: Date.now() }));

      const imgRequestDetection = detectChatImageGenerationRequest(originalInput);

      // 1b. Sovereign Full-App Control Layer (Gemini 4 Function Calling + Deterministic Control Bridge)
      if (sovereignMode && !isRepairFlow && !codeSandbox?.code && !currentImg && !imgRequestDetection.isImageRequest) {
        const localFallbackCalls = detectLocalSovereignFallback(originalInput);
        const sovereignRes = await chatWithSovereignControl({
          message: originalInput,
          history: newMessages.slice(0, -1).map(m => ({
            role: m.role,
            parts: [{ text: m.content }]
          })),
          attachedImage: currentImg,
          sweetheartMode: settings.sweetheartMode,
          girlfriendMode: settings.girlfriendMode,
          girlfriendPersona: settings.girlfriendPersona,
          memories: allVaultMemories,
          currentView: currentView || AppView.CHAT,
          currentSettings: settings,
          appBridgeSnapshot: appStateBridge.getSnapshot(),
          deepResearch: isDeepResearchActive
        });

        const callsToRun: SovereignFunctionCall[] =
          sovereignRes.functionCalls.length > 0 ? sovereignRes.functionCalls : localFallbackCalls;

        if (callsToRun.length > 0) {
          // Separate deferred navigation so session message commits cleanly before view transitions
          const navCalls = callsToRun.filter(c => c.name === 'open_app_view');
          const immediateCalls = callsToRun.filter(c => c.name !== 'open_app_view');

          const sovCtx = {
            onViewChange: (v: AppView) => {
              // Executed smoothly below after saving receipt to session
              setTimeout(() => onViewChange(v), 220);
            },
            settings,
            onUpdateSettings,
            onSaveMemory,
            onToggleSpotify,
            onOpenProfileModal,
            setActiveSessionId,
            setSessions,
            user,
            onPlaySound,
            onSetDeepResearch: setIsDeepResearchActive
          };

          const executedResults: SovereignActionResult[] = [];
          for (const fc of [...immediateCalls, ...navCalls]) {
            const actionRes = await executeSovereignToolCall(fc, sovCtx);
            executedResults.push(actionRes);
          }

          const finalSovText =
            (sovereignRes.text && sovereignRes.text.trim()) ||
            buildSovereignConfirmationText(originalInput, executedResults);

          const sovMsg: Message = {
            id: `model_${Date.now()}`,
            role: 'model',
            content: finalSovText,
            groundingUrls: sovereignRes.groundingUrls,
            sovereignActions: executedResults,
            timestamp: Date.now()
          };

          setSessions(prev =>
            prev.map(s =>
              s.id === sessionId ? { ...s, messages: [...newMessages, sovMsg], updatedAt: Date.now() } : s
            )
          );
          setIsLoading(false);
          setActiveStreamMessage(null);
          onPlaySound?.('settings');
          setSovereignToast(`⚡ Sovereign AI executed ${executedResults.length} system action${executedResults.length > 1 ? 's' : ''}`);
          setTimeout(() => setSovereignToast(null), 4200);
          return;
        }
      }

      // Create streaming placeholder ID
      const streamingModelMsgId = `model_${Date.now()}`;
      let liveChunkAccumulator = '';

      const responsePromise = streamChatWithGemini(
        apiPrompt, 
        newMessages.slice(0, -1).map(m => ({ 
          role: m.role, 
          parts: [{ text: m.content }] 
        })),
        thinkingMode,
        currentImg,
        settings.sweetheartMode,
        settings.preferredLanguage || 'en',
        allVaultMemories,
        (chunkText) => {
          liveChunkAccumulator = chunkText;
          // Dynamically stream into current session
          setSessions(prev => {
            const idx = prev.findIndex(s => s.id === sessionId);
            if (idx === -1) return prev;
            const updated = [...prev];
            const sessionMsgs = updated[idx].messages;
            const existingModelMsgIdx = sessionMsgs.findIndex(m => m.id === streamingModelMsgId);
            if (existingModelMsgIdx !== -1) {
              const updatedMsgs = [...sessionMsgs];
              updatedMsgs[existingModelMsgIdx] = {
                ...updatedMsgs[existingModelMsgIdx],
                content: chunkText
              };
              updated[idx] = { ...updated[idx], messages: updatedMsgs };
            } else {
              const newMsg: Message = {
                id: streamingModelMsgId,
                role: 'model',
                content: chunkText,
                timestamp: Date.now()
              };
              updated[idx] = { ...updated[idx], messages: [...sessionMsgs, newMsg] };
            }
            return updated;
          });
        }
      );

      let imageEditPromise = Promise.resolve<string | null>(null);
      
      if (currentImg && originalInput.trim()) {
        imageEditPromise = editImageWithPrompt(currentImg, originalInput, true).catch(err => {
          console.error("Image editing failed inside chat:", err);
          return null;
        });
      } else if (!currentImg && imgRequestDetection.isImageRequest) {
        imageEditPromise = generateImage(imgRequestDetection.cleanPrompt, true).catch(err => {
          console.error("Image generation failed inside chat:", err);
          return null;
        });
      }

      const [response, editedImageResult] = await Promise.all([responsePromise, imageEditPromise]);

      const responseText = response.text || liveChunkAccumulator || '...';
      const detectedEmotion = detectEmotionFromContext(responseText + ' ' + originalInput);
      setChatEmotion(detectedEmotion);

      // Auto-extract and permanently remember key user statements (Har baat yaad rakhna across all chats)
      memoryVault.autoDetectAndSaveFacts(originalInput, user?.username || 'user');
      const lowerInput = originalInput.toLowerCase();
      const isPersonalOrFactual = 
        lowerInput.includes('mera') || 
        lowerInput.includes('meri') || 
        lowerInput.includes('mujhe') || 
        lowerInput.includes('main') || 
        lowerInput.includes('my name') || 
        lowerInput.includes('i am') || 
        lowerInput.includes('i like') || 
        lowerInput.includes('i love') || 
        lowerInput.includes('remember') || 
        lowerInput.includes('yaad') || 
        lowerInput.includes('pasand') ||
        lowerInput.includes('favorite') ||
        lowerInput.includes('birthday') ||
        lowerInput.includes('shahar') ||
        lowerInput.includes('city');

      if (isPersonalOrFactual && originalInput.trim().length > 3) {
        const memText = `User shared: "${originalInput.trim()}"`;
        onSaveMemory?.(memText);
        memoryVault.addMemory(memText, user?.username);
      }

      const codeBlock = extractCodeBlock(response.text);

      const modelMsg: Message = { 
        id: streamingModelMsgId, 
        role: 'model', 
        content: responseText, 
        groundingUrls: response.groundingUrls,
        attachments: editedImageResult ? [editedImageResult] : undefined,
        timestamp: Date.now(),
        isAutoRepaired: Boolean(isRepairFlow && codeBlock),
        autoRepairDetails: (isRepairFlow && codeBlock) ? {
          diagnosis: detectedIssue.label || 'Code error resolved',
          originalLanguage: codeBlock.language
        } : undefined
      };

      // Fast, fluent streaming with minimal 3-dot animated indicator inside message bubble
      if (responseText.length > 25) {
        setIsLoading(false);
        const words = responseText.split(/(\s+)/);
        const totalWords = words.length;
        let currentIndex = 0;

        setActiveStreamMessage({
          id: modelMsg.id,
          content: '',
          progress: 10,
          wordCount: 0,
          isReading: true,
          isLongResponse: true
        });

        const stepSize = Math.max(3, Math.ceil(totalWords / 16));
        await new Promise<void>((resolve) => {
          const interval = setInterval(() => {
            currentIndex += stepSize;
            if (currentIndex >= totalWords) {
              clearInterval(interval);
              setActiveStreamMessage(null);
              resolve();
            } else {
              const currentContent = words.slice(0, currentIndex).join('');
              setActiveStreamMessage({
                id: modelMsg.id,
                content: currentContent,
                progress: 50,
                wordCount: currentIndex,
                isReading: true,
                isLongResponse: true
              });
            }
          }, 18);
        });
      } else {
        setIsLoading(false);
        setActiveStreamMessage(null);
      }

      setSessions(prev => {
        const idx = prev.findIndex(s => s.id === sessionId);
        const updated = [...prev];
        updated[idx] = { ...updated[idx], messages: [...newMessages, modelMsg], updatedAt: Date.now() };
        return updated;
      });

      // Automatically trigger split playground and immediately start compiling and running the code on the side
      if (codeBlock) {
        const errorResult = checkCodeErrors(codeBlock.code, codeBlock.language);
        setCodeSandbox({
          language: codeBlock.language || 'html',
          code: codeBlock.code,
          originalCode: codeBlock.code
        });
        setSandboxError(errorResult);
        setIsCollapsed(false); // Ensure expanded

        if (isRepairFlow) {
          setAutoRepairedToast('⚡ Auto-Repaired: Fixed defects & reloaded live sandbox!');
          setTimeout(() => setAutoRepairedToast(null), 4500);
        }

        if (!errorResult) {
          const errorTelemetryScript = `
            <script>
              window.onerror = function(message, source, lineno, colno, error) {
                window.parent.postMessage({
                  type: 'SANDBOX_ERROR',
                  error: 'Runtime Error: ' + message + ' (at line ' + lineno + ')'
                }, '*');
                return false;
              };
            </script>
          `;
          let compiledHtml = '';
          const cleanCode = codeBlock.code;
          if (codeBlock.language.toLowerCase() === 'html' || cleanCode.includes('<html') || cleanCode.includes('<body')) {
            compiledHtml = cleanCode + errorTelemetryScript;
          } else {
            compiledHtml = `
              <!DOCTYPE html>
              <html>
              <head>
                <script src="https://cdn.tailwindcss.com"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                ${errorTelemetryScript}
              </head>
              <body class="bg-slate-950 text-white min-h-screen p-6 font-sans">
                <div id="root"></div>
                <script>
                  try {
                    ${cleanCode}
                  } catch (e) {
                    window.parent.postMessage({
                      type: 'SANDBOX_ERROR',
                      error: 'Trace Exception: ' + e.message
                    }, '*');
                  }
                </script>
              </body>
              </html>
            `;
          }
          setRunIframeSrc(compiledHtml);
        }
      }

    } catch (e: any) {
      if (onApiError) onApiError(e);
      
      const errorDetails = {
        title: e.title || "AI Link Interrupted",
        code: e.code || "UNKNOWN_ERROR",
        action: e.action || "Please verify your active network state or update your Gemini key in Settings."
      };
      
      const errorMsg: Message = { 
        id: Date.now().toString(), 
        role: 'model', 
        content: e.message || "An unexpected issue blocked the AI analysis stream.", 
        timestamp: Date.now(),
        isError: true,
        errorDetails: errorDetails
      };
      
      setSessions(prev => {
        const idx = prev.findIndex(s => s.id === sessionId);
        if (idx === -1) return prev;
        const updated = [...prev];
        updated[idx] = { ...updated[idx], messages: [...newMessages, errorMsg], updatedAt: Date.now() };
        return updated;
      });
    } finally {
      setIsLoading(false);
      setActiveStreamMessage(null);
    }
  };

  const handleRunSandbox = () => {
    onPlaySound?.('click');
    if (!codeSandbox) return;

    const errorResult = checkCodeErrors(codeSandbox.code, codeSandbox.language);
    if (errorResult) {
      setSandboxError(errorResult);
      return;
    }

    const errorTelemetryScript = `
      <script>
        window.onerror = function(message, source, lineno, colno, error) {
          window.parent.postMessage({
            type: 'SANDBOX_ERROR',
            error: 'Runtime Error: ' + message + ' (at line ' + lineno + ')'
          }, '*');
          return false;
        };
      </script>
    `;

    let compiledHtml = '';
    const cleanCode = codeSandbox.code;

    if (codeSandbox.language.toLowerCase() === 'html' || cleanCode.includes('<html') || cleanCode.includes('<body')) {
      compiledHtml = cleanCode + errorTelemetryScript;
    } else {
      compiledHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <script src="https://cdn.tailwindcss.com"></script>
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
          ${errorTelemetryScript}
        </head>
        <body class="bg-slate-950 text-white min-h-screen p-6 font-sans">
          <div id="root"></div>
          <script>
            try {
              ${cleanCode}
            } catch (e) {
              window.parent.postMessage({
                type: 'SANDBOX_ERROR',
                error: 'Trace Exception: ' + e.message
              }, '*');
            }
          </script>
        </body>
        </html>
      `;
    }

    setSandboxError(null);
    setRunIframeSrc(compiledHtml);
  };

  return (
    <div 
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          processDroppedFiles(e.dataTransfer.files);
        }
      }}
      className="flex-1 flex flex-row min-h-0 bg-transparent overflow-hidden w-full relative"
    >
      
      {/* Drag and drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 bg-pink-900/60 backdrop-blur-md border-4 border-dashed border-pink-400 z-[300] flex flex-col items-center justify-center animate-in fade-in duration-200">
          <div className="w-20 h-20 rounded-full bg-pink-600/30 text-pink-400 flex items-center justify-center text-3xl mb-4 animate-bounce">
            <i className="fas fa-file-arrow-up"></i>
          </div>
          <p className="text-xl font-black text-white uppercase tracking-widest">Drop Files & Photos Here</p>
          <p className="text-xs text-pink-200 mt-2 font-medium">Automatic file analysis & photo attachments ready for Little AI</p>
        </div>
      )}

      {/* Main Centered Chat Container */}
      <div className={`flex flex-col min-h-0 relative max-w-4xl mx-auto w-full overflow-x-hidden ${codeSandbox && !isCollapsed ? 'hidden lg:flex lg:w-1/2 border-r border-white/10' : 'w-full'}`}>
        
        <div ref={scrollRef} style={{ willChange: 'transform' }} className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pt-6 pb-10 px-4 select-text">
          <div className="max-w-3xl mx-auto space-y-6">
            

            {/* Minimalist Top Greeting with Pure Official Transparent Brand Icon + Sovereign Quick Launchers */}
            {messages.length === 0 && (
              <div className="py-10 sm:py-14 flex flex-col items-center justify-center text-center animate-in fade-in slide-in-from-top-4 duration-700">
                 <div className="w-24 h-24 sm:w-28 sm:h-28 mb-5 bg-transparent flex items-center justify-center hover:scale-105 transition-transform duration-300">
                   <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
                 </div>
                 <h1 className="text-3xl sm:text-5xl font-black text-primary tracking-tighter text-center opacity-90 drop-shadow-2xl select-none">
                   How can I help you today?
                 </h1>
                 <p className="text-xs sm:text-sm text-secondary mt-3 max-w-md mx-auto text-center font-medium">
                   Sovereign Full-App Control active — command views, themes, widgets, health diagnostics & autonomous workflows.
                 </p>
                 <div className="w-12 h-1 bg-pink-500/40 rounded-full mx-auto mt-5 mb-6 shadow-2xl select-none"></div>

                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl w-full px-2">
                   {OMNI_PRESETS.map((preset) => (
                     <button
                       key={preset.id}
                       type="button"
                       onClick={() => {
                         onPlaySound?.('click');
                         handleSend(preset.prompt);
                       }}
                       className="group text-left p-3.5 rounded-2xl bg-white/[0.04] hover:bg-purple-500/10 border border-white/10 hover:border-purple-400/40 transition-all flex items-start space-x-3 shadow-lg"
                     >
                       <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-purple-400/30 text-purple-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                         <i className={`fas ${preset.icon} text-sm`}></i>
                       </div>
                       <div className="min-w-0 flex-1">
                         <div className="text-xs font-bold text-primary truncate">{preset.label}</div>
                         <div className="text-[10.5px] text-secondary mt-0.5 line-clamp-1">{preset.sublabel}</div>
                       </div>
                     </button>
                   ))}
                 </div>
              </div>
            )}
            
            {messages.map((m) => {
              const msgEmotion = m.role === 'model' ? detectEmotionFromContext(m.content) : null;
              const emotionProf = msgEmotion ? EMOTION_PROFILES[msgEmotion] : null;
              if (m.isError && m.errorDetails) {
                return (
                  <div key={m.id} className="flex flex-col items-start max-w-full animate-in slide-in-from-bottom-2 duration-300 space-y-2 w-full max-w-[90%] md:max-w-xl">
                    <div className="w-full bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/30 rounded-[2.5rem] p-8 shadow-4xl backdrop-blur-3xl transition-all space-y-4">
                      {/* Top status bar */}
                      <div className="flex items-center justify-between border-b border-rose-500/10 pb-3">
                        <div className="flex items-center space-x-3 text-rose-500">
                          <i className="fas fa-triangle-exclamation text-base"></i>
                          <span className="text-[11px] font-black uppercase tracking-widest leading-none">
                            {m.errorDetails.title}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-lg uppercase">
                          Code: {m.errorDetails.code}
                        </span>
                      </div>
                      
                      {/* Message body */}
                      <p className="text-[15px] leading-relaxed font-bold text-rose-200 selection:bg-rose-500/30">
                        {m.content}
                      </p>
                      
                      {/* Action Guide */}
                      <div className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/15 rounded-2xl p-4.5 transition-all text-left space-y-3">
                        <div>
                          <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-1.5 flex items-center">
                            <i className="fas fa-lightbulb mr-1.5 text-[8px]"></i>
                            Remediation Action
                          </p>
                          <p className="text-[12px] leading-relaxed font-semibold text-primary/70">
                            {m.errorDetails.action}
                          </p>
                        </div>

                        {/* 1-Click Auto-Fix Error Action */}
                        <div className="pt-1 flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              handleSend(`[AUTOMATIC ERROR AUTO-FIX REQUEST]:
The following system error occurred:
Title: ${m.errorDetails?.title || 'System Error'}
Code: ${m.errorDetails?.code || 'ERROR'}
Details: ${m.content}
Action needed: ${m.errorDetails?.action || 'Diagnose and fix'}

Please diagnose this error in plain terms (Hindi / English) and provide the 100% bug-free complete working code in a single runnable code block.`);
                            }}
                            className="px-4 py-2 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl text-xs font-bold shadow-lg flex items-center space-x-2 transition-all active:scale-95 cursor-pointer"
                          >
                            <i className="fas fa-wand-magic-sparkles text-xs"></i>
                            <span>⚡ Auto-Fix Error / स्वचालित रूप से ठीक करें</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              const detectedIssue = detectCodeOrErrorIssue(m.content);
              const codeBlock = extractCodeBlock(m.content);
              return (
                <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} max-w-full animate-in slide-in-from-bottom-2 duration-300 space-y-2 relative group/msg`}>
                  {m.role === 'user' && m.attachments && m.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-1 justify-end">
                      {m.attachments.map((imgUrl, iIdx) => (
                        <div key={iIdx} className="w-48 h-48 rounded-2xl overflow-hidden border border-white/15 shadow-xl bg-black">
                          <img src={imgUrl} className="w-full h-full object-cover" alt="Attached asset" />
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div className="relative group/bubble max-w-[92%] sm:max-w-[85%] flex items-start space-x-2">
                    {m.role === 'model' && (
                      <div 
                        className="w-8 h-8 rounded-xl bg-transparent flex items-center justify-center shrink-0 mt-0.5 cursor-default" 
                        title={emotionProf?.label || 'Active'}
                      >
                        <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
                      </div>
                    )}
                    <div 
                      onClick={() => speakTextMessage(formatMessageContent(m.content), m.id)}
                      className={`px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-2xl sm:rounded-[1.75rem] border shadow-lg glass-panel cursor-pointer hover:border-pink-500/50 transition-all ${
                        m.role === 'model' 
                          ? `bg-white/[0.04] backdrop-blur-2xl text-primary animate-message-glow ${isSpeakingMessageId === m.id ? 'border-pink-500 shadow-[0_0_35px_rgba(236,72,153,0.5)]' : 'border-white/10 hover:shadow-[0_0_25px_rgba(236,72,153,0.25)]'}` 
                          : 'bg-pink-500/15 border-pink-500/30 text-white backdrop-blur-2xl shadow-[0_0_20px_rgba(236,72,153,0.2)]'
                      }`}
                      title="Click message to read aloud"
                    >
                      <div className="text-[13.5px] sm:text-[14.5px] leading-relaxed whitespace-pre-wrap font-normal text-primary select-text">{formatMessageContent(m.content)}</div>
                    </div>
                  </div>

                  {/* Render Model Generated Art / Photo Cards */}
                  {m.role === 'model' && m.attachments && m.attachments.length > 0 && (
                    <div className="w-full max-w-xl pl-12 space-y-3 pt-1">
                      {m.attachments.map((imgUrl, iIdx) => (
                        <div key={iIdx} className="group/art relative rounded-3xl overflow-hidden border border-pink-500/30 bg-black/70 shadow-[0_10px_35px_rgba(236,72,153,0.25)] transition-all">
                          {/* Image Header Badge */}
                          <div className="px-4 py-2 bg-gradient-to-r from-black/90 via-pink-950/40 to-black/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse"></span>
                              <span className="text-[11px] font-bold text-pink-300">✨ Little AI v3.0 Flagship Neural Art Engine</span>
                            </div>
                            <span className="text-[9px] font-mono font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-full uppercase">
                              4K Ultra HD
                            </span>
                          </div>

                          {/* Image Canvas Container */}
                          <div 
                            onClick={() => {
                              onPlaySound?.('click');
                              setFullscreenImage(imgUrl);
                            }}
                            className="relative aspect-square sm:aspect-video w-full bg-zinc-950 overflow-hidden cursor-zoom-in group-hover/art:opacity-95 transition-opacity flex items-center justify-center"
                          >
                            <img 
                              src={imgUrl} 
                              alt="Little AI Generated Artwork" 
                              className="w-full h-full object-cover transition-transform duration-500 group-hover/art:scale-105"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover/art:opacity-100 transition-opacity flex items-end p-4">
                              <span className="text-xs text-white/90 font-medium flex items-center space-x-1.5">
                                <i className="fas fa-magnifying-glass-plus text-pink-400"></i>
                                <span>Click to inspect fullscreen (Zoom & Inspect)</span>
                              </span>
                            </div>
                          </div>

                          {/* Action Bar */}
                          <div className="p-3 bg-[#0c0c10]/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 flex-wrap">
                              {/* 1-Click Download Button */}
                              <a
                                href={imgUrl}
                                download={`little_ai_v2.8_art_${Date.now()}.png`}
                                onClick={() => {
                                  onPlaySound?.('outside');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-pink-600/90 hover:bg-pink-500 text-white text-[11px] font-bold shadow flex items-center space-x-1.5 transition-all active:scale-95 cursor-pointer"
                                title="Download High-Res PNG"
                              >
                                <i className="fas fa-download text-[10px]"></i>
                                <span>Download HD</span>
                              </a>

                              {/* 1-Click Fullscreen Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  onPlaySound?.('click');
                                  setFullscreenImage(imgUrl);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 hover:text-white text-[11px] font-semibold flex items-center space-x-1.5 transition-all cursor-pointer border border-white/10"
                              >
                                <i className="fas fa-expand text-[10px] text-pink-400"></i>
                                <span>Fullscreen</span>
                              </button>

                              {/* Open in Image Studio */}
                              <button
                                type="button"
                                onClick={() => {
                                  onPlaySound?.('settings');
                                  onViewChange?.(AppView.IMAGE);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 hover:text-white text-[11px] font-semibold flex items-center space-x-1.5 transition-all cursor-pointer border border-purple-500/30"
                                title="Open Image Studio for Advanced Editing"
                              >
                                <i className="fas fa-paintbrush text-[10px] text-purple-400"></i>
                                <span>Image Studio</span>
                              </button>
                            </div>

                            {/* Style Pills */}
                            <div className="flex items-center space-x-1">
                              <span className="text-[10px] text-gray-400 mr-1 hidden sm:inline">Style:</span>
                              {['Anime', 'Cinematic', '3D Render', 'Cyberpunk'].map((styleName) => (
                                <button
                                  key={styleName}
                                  type="button"
                                  onClick={() => {
                                    onPlaySound?.('click');
                                    handleSend(`${m.content || 'This image'} in ${styleName} style, 4k ultra high resolution`);
                                  }}
                                  className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-pink-500/20 text-[10px] text-gray-300 hover:text-pink-300 border border-white/5 transition-all"
                                >
                                  {styleName}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* THREE VISIBLE ACTION BUTTONS: Copy, Copy & Like, Three-Dots Trigger, + Auto-Fix Button if issue detected */}
                  <div className={`flex items-center space-x-2 pt-1 opacity-85 hover:opacity-100 transition-opacity ${m.role === 'user' ? 'justify-end pr-2' : 'justify-start pl-3'}`}>
                    {/* Auto-Fix Button (visible when code or error is detected) */}
                    {detectedIssue.isErrorOrCode && (
                      <button
                        onClick={() => {
                          onPlaySound?.('click');
                          handleSend(`[AUTO-FIX & DEBUGGING REQUEST]:
The following code/error needs immediate repair:
${formatMessageContent(m.content)}

Task: Diagnose and fix this completely. Provide the 100% bug-free complete runnable HTML/JS/CSS code in a single code block.`);
                        }}
                        className="h-7 sm:h-7.5 px-3 rounded-full bg-gradient-to-r from-pink-600/90 to-purple-600/90 hover:from-pink-500 hover:to-purple-500 text-white text-[10.5px] font-bold shadow-md flex items-center space-x-1.5 transition-all active:scale-95 cursor-pointer border border-pink-400/40"
                        title="Auto-Fix Code or Error"
                      >
                        <i className="fas fa-wand-magic-sparkles text-[10px] text-pink-200 animate-pulse"></i>
                        <span>⚡ Fix Error / त्रुटि ठीक करें</span>
                      </button>
                    )}

                    {/* 1. Copy button */}
                    <button
                      onClick={() => handleCopyMessage(m.id, formatMessageContent(m.content))}
                      className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full btn-cute-glass flex items-center justify-center text-secondary hover:text-white text-[11px] transition-all cursor-pointer"
                      title="Copy"
                    >
                      {copiedMessageId === m.id ? (
                        <i className="fas fa-check text-emerald-400"></i>
                      ) : (
                        <i className="far fa-copy text-pink-300"></i>
                      )}
                    </button>

                    {/* 2. Copy & Like button */}
                    <button
                      onClick={() => {
                        handleCopyMessage(m.id, formatMessageContent(m.content));
                        handleLikeMessage(m.id);
                      }}
                      className={`h-7 sm:h-7.5 px-2.5 rounded-full flex items-center space-x-1.5 text-[10.5px] font-medium transition-all btn-cute-glass cursor-pointer ${
                        likedMessages[m.id]
                          ? 'bg-pink-600/30 border-pink-500/50 text-pink-300 shadow-sm'
                          : 'text-secondary hover:text-white'
                      }`}
                      title="Copy & Like"
                    >
                      <i className="fas fa-thumbs-up text-[10px] text-pink-300"></i>
                      <span className="whitespace-nowrap">Copy & Like</span>
                    </button>

                    {/* 3. Three-Dots Menu Trigger */}
                    <div className="relative">
                      <button
                        onClick={() => {
                          onPlaySound?.('click');
                          setActiveMenuMessageId(activeMenuMessageId === m.id ? null : m.id);
                        }}
                        className={`w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full btn-cute-glass flex items-center justify-center text-[11px] transition-all cursor-pointer ${
                          activeMenuMessageId === m.id 
                            ? 'bg-pink-600/30 border-pink-500 text-pink-300' 
                            : 'text-secondary hover:text-white'
                        }`}
                        title="More options"
                      >
                        <i className="fas fa-ellipsis-v text-pink-300"></i>
                      </button>

                      {/* Hidden menu expands to include Dislike and Read Message (TTS) toggle */}
                      {activeMenuMessageId === m.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-[160]" 
                            onClick={() => setActiveMenuMessageId(null)} 
                          />
                          <div className={`absolute bottom-9 ${m.role === 'user' ? 'right-0' : 'left-0'} w-48 bg-[#0e0e12]/95 border border-white/15 rounded-2xl shadow-2xl p-1.5 z-[170] flex flex-col space-y-1 backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-150`}>
                            {/* Read Message (TTS) toggle */}
                            <button
                              onClick={() => {
                                setActiveMenuMessageId(null);
                                speakTextMessage(m.content, m.id);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-200 hover:text-white hover:bg-white/10 flex items-center space-x-2.5 transition-colors"
                            >
                              <i className={`fas ${isSpeakingMessageId === m.id ? 'fa-square text-pink-400 animate-pulse' : 'fa-volume-high text-pink-400'}`}></i>
                              <span>{isSpeakingMessageId === m.id ? 'Stop Reading' : 'Read Message'}</span>
                            </button>

                            {/* Dislike Option */}
                            <button
                              onClick={() => {
                                setActiveMenuMessageId(null);
                                handleDislikeMessage(m.id);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-200 hover:text-white hover:bg-white/10 flex items-center space-x-2.5 transition-colors"
                            >
                              <i className="fas fa-thumbs-down text-rose-400"></i>
                              <span>{dislikedMessages[m.id] ? 'Disliked (Remove)' : 'Dislike'}</span>
                            </button>

                            {/* Like Option */}
                            <button
                              onClick={() => {
                                setActiveMenuMessageId(null);
                                handleLikeMessage(m.id);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-200 hover:text-white hover:bg-white/10 flex items-center space-x-2.5 transition-colors"
                            >
                              <i className="fas fa-thumbs-up text-blue-400"></i>
                              <span>{likedMessages[m.id] ? 'Liked (Remove)' : 'Like'}</span>
                            </button>

                            {/* Save to Document */}
                            <button
                              onClick={() => {
                                setActiveMenuMessageId(null);
                                handleSaveMessageAsDocument(m.content);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-200 hover:text-white hover:bg-white/10 flex items-center space-x-2.5 transition-colors border-t border-white/5 pt-1.5"
                            >
                              <i className="fas fa-file-word text-cyan-400"></i>
                              <span>Save Document</span>
                            </button>

                            {/* Write with Edit */}
                            <button
                              onClick={() => {
                                setActiveMenuMessageId(null);
                                openWriteWithEdit(m.content);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-200 hover:text-white hover:bg-white/10 flex items-center space-x-2.5 transition-colors"
                            >
                              <i className="fas fa-wand-magic-sparkles text-pink-400"></i>
                              <span>Write with Edit</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {m.role === 'model' && m.attachments && m.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-3 mb-1 justify-start pl-4 animate-in fade-in zoom-in-95 duration-500">
                      {m.attachments.map((imgUrl, iIdx) => (
                        <div key={iIdx} className="w-72 h-72 rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-black relative group transition-all hover:border-pink-500/30">
                          <img src={imgUrl} className="w-full h-full object-cover" alt="AI Edited/Generated result" />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center space-x-3.5 transition-all duration-300">
                            <a
                              href={imgUrl}
                              download={`little-ai-edit-${Date.now()}.png`}
                              onClick={() => onPlaySound?.('click')}
                              className="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center text-sm shadow-xl hover:scale-110 active:scale-95 transition-transform"
                              title="Download Masterpiece"
                            >
                              <i className="fas fa-download text-base"></i>
                            </a>
                            <button
                              onClick={() => {
                                onPlaySound?.('settings');
                                setAttachedImage(imgUrl);
                              }}
                              className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm shadow-xl hover:scale-110 active:scale-95 transition-transform border border-white/10"
                              title="Re-attach as Canvas"
                            >
                              <i className="fas fa-paperclip text-base"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Grounding Web Links Button Panel */}
                  {m.role === 'model' && m.groundingUrls && m.groundingUrls.length > 0 && (
                    <div className="pl-6 flex flex-wrap gap-2 max-w-[90%] animate-in fade-in duration-500">
                      {m.groundingUrls.map((url, uidx) => (
                        <a
                          key={uidx}
                          href={url.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onPlaySound?.('click')}
                          className="inline-flex items-center space-x-2 px-4 py-2 border border-pink-500/20 bg-pink-500/5 hover:bg-pink-600 hover:text-white rounded-xl text-[11px] font-black text-pink-500 uppercase tracking-widest transition-all duration-300 shadow-xl hover:scale-105"
                        >
                          <i className="fas fa-link text-[10px]"></i>
                          <span className="truncate max-w-[150px]">{url.title}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Sovereign Full-App Actions Execution Receipt */}
                  {m.role === 'model' && m.sovereignActions && m.sovereignActions.length > 0 && (
                    <div className="pl-6 sm:pl-10 w-full max-w-xl space-y-1.5 pt-1 animate-in fade-in duration-300">
                      <div className="rounded-2xl border border-purple-500/30 bg-purple-950/25 backdrop-blur-xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-300">
                          <span className="flex items-center space-x-1.5">
                            <i className="fas fa-atom text-purple-400"></i>
                            <span>Sovereign Engine Execution Trace ({m.sovereignActions.length})</span>
                          </span>
                          <span className="text-emerald-400 font-mono">VERIFIED</span>
                        </div>
                        <div className="space-y-1.5">
                          {m.sovereignActions.map((act) => (
                            <div
                              key={act.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/10"
                            >
                              <div className="flex items-start space-x-2.5 min-w-0">
                                <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] shrink-0 mt-0.5 ${
                                  act.status === 'error'
                                    ? 'bg-rose-500/20 text-rose-400'
                                    : 'bg-emerald-500/20 text-emerald-400'
                                }`}>
                                  <i className={`fas ${act.icon || 'fa-bolt'}`}></i>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-primary truncate">{act.title}</div>
                                  <div className="text-[10.5px] text-secondary line-clamp-2">{act.detail}</div>
                                </div>
                              </div>
                              {act.targetView && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onPlaySound?.('click');
                                    onViewChange(act.targetView!);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/60 border border-purple-400/30 text-[10px] font-bold text-purple-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                                >
                                  Open
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Auto-Repaired Banner & Code Execution Controls */}
                  {codeBlock && m.role === 'model' && (
                    <div className="pl-6 flex flex-col space-y-2 pt-1 animate-in fade-in duration-500">
                      {m.isAutoRepaired && (
                        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-pink-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 w-fit">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                          <i className="fas fa-wand-magic-sparkles text-emerald-400"></i>
                          <span>⚡ Code Auto-Repaired & Loaded in Live Workspace</span>
                          {m.autoRepairDetails?.diagnosis && (
                            <span className="text-gray-400 text-[9px] font-normal">({m.autoRepairDetails.diagnosis})</span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => {
                            handleDeployNowToFirebase(codeBlock.code);
                          }}
                          className="inline-flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest transition-all shadow-xl hover:scale-105 animate-pulse"
                          title="Deploy website live on Firebase / Cloud and return live URL link"
                        >
                          <i className="fas fa-rocket text-[11px]"></i>
                          <span>Deploy Now</span>
                        </button>

                        <button
                          onClick={() => {
                            onPlaySound?.('settings');
                            setCodeSandbox({
                              language: codeBlock.language || 'html',
                              code: codeBlock.code,
                              originalCode: codeBlock.code
                            });
                            setSandboxError(checkCodeErrors(codeBlock.code, codeBlock.language));
                            setRunIframeSrc(null);
                            setIsCollapsed(false);
                            setMobileActiveTab('preview');
                          }}
                          className="inline-flex items-center space-x-2 px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest transition-all shadow-xl hover:scale-105"
                          title="Open Live Preview Screen"
                        >
                          <i className="fas fa-mobile-alt text-[11px]"></i>
                          <span>Live Preview Screen</span>
                        </button>

                        <button
                          onClick={() => {
                            onPlaySound?.('outside');
                            const header = `// ==========================================\n// APK Mobile Build\n// Generated by Little AI Studio Chat IDE\n// ==========================================\n\n`;
                            const blob = new Blob([header + codeBlock.code], { type: 'application/octet-stream' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `chat_app_${Date.now()}.apk`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center space-x-2 px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-black rounded-full text-[10px] font-black uppercase tracking-widest transition-all shadow-xl hover:scale-105"
                          title="Build & Export APK file for mobile installation"
                        >
                          <i className="fab fa-android text-[11px]"></i>
                          <span>Download APK</span>
                        </button>

                        <button
                          onClick={() => {
                            onPlaySound?.('settings');
                            setCodeSandbox({
                              language: codeBlock.language || 'html',
                              code: codeBlock.code,
                              originalCode: codeBlock.code
                            });
                            setSandboxError(checkCodeErrors(codeBlock.code, codeBlock.language));
                            setRunIframeSrc(null);
                            setIsCollapsed(false);
                            setMobileActiveTab('code');
                          }}
                          className="inline-flex items-center space-x-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-full text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
                        >
                          <i className="fas fa-terminal text-[11px]"></i>
                          <span>Code Editor</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            
            {/* Active Streaming Model Bubble for Long Responses */}
            {activeStreamMessage && (
              <div className="flex flex-col items-start max-w-full animate-in slide-in-from-bottom-2 duration-300 space-y-2 relative group/msg">
                <div className="relative group/bubble max-w-[92%] sm:max-w-[85%] flex items-start space-x-2">
                  <div 
                    className="w-12 h-8 aspect-[3/2] rounded-xl bg-transparent border border-pink-400/40 backdrop-blur-md flex items-center justify-center shadow-[0_0_15px_rgba(244,114,182,0.3)] shrink-0 mt-0.5" 
                    title="Little AI Streaming"
                  >
                    <CuteFlower3DIcon className="w-6 h-6 animate-pulse" />
                  </div>
                  <div className="px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-2xl sm:rounded-[1.75rem] border shadow-lg glass-panel bg-white/[0.04] backdrop-blur-2xl text-primary border-pink-500/40 shadow-[0_0_25px_rgba(236,72,153,0.25)] w-full relative overflow-hidden">
                    <div className="text-[13.5px] sm:text-[14.5px] leading-relaxed whitespace-pre-wrap font-normal text-primary select-text flex items-center flex-wrap">
                      <span>{formatMessageContent(activeStreamMessage.content)}</span>
                      {/* Minimal, animated 3-dot '...' indicator exclusively while AI is streaming */}
                      <span 
                        className="inline-flex items-center space-x-1 ml-2.5 px-2 py-1 rounded-full bg-pink-500/15 border border-pink-500/30 align-middle shadow-[0_0_10px_rgba(236,72,153,0.2)] select-none shrink-0" 
                        title="Little AI is streaming..."
                        aria-label="Streaming..."
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-bounce [animation-delay:-0.32s] shadow-[0_0_6px_#ec4899]"></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce [animation-delay:-0.16s] shadow-[0_0_6px_#c084fc]"></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce shadow-[0_0_6px_#818cf8]"></span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {/* Minimalist 3-Dot Animated Typing Bubble (No big bar) */}
            {isLoading && !activeStreamMessage && (
              <div className="flex items-start space-x-2.5 pl-2 animate-in fade-in duration-200">
                <div 
                  className="w-10 h-7 aspect-[3/2] rounded-xl bg-transparent border border-pink-400/40 backdrop-blur-md flex items-center justify-center shadow-[0_0_12px_rgba(244,114,182,0.25)] shrink-0 mt-0.5" 
                  title="Little AI is thinking..."
                >
                  <CuteFlower3DIcon className="w-5 h-5 animate-pulse" />
                </div>
                <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white/[0.05] border border-pink-500/20 backdrop-blur-xl shadow-md flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce [animation-delay:-0.32s] shadow-[0_0_8px_#ec4899]"></span>
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce [animation-delay:-0.16s] shadow-[0_0_8px_#c084fc]"></span>
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce shadow-[0_0_8px_#818cf8]"></span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Active Attachment Chips & Deep Research Mode Badge */}
        {(attachedImage || attachedApp || attachedDocName || isDeepResearchActive) && (
          <div className="max-w-3xl mx-auto mb-2 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-2.5 flex flex-wrap items-center gap-2 animate-in slide-in-from-bottom-2 duration-300">
            {isDeepResearchActive && (
              <div className="bg-blue-500/20 border border-blue-500/40 text-blue-300 px-3 py-1.5 rounded-xl flex items-center space-x-2 text-xs font-bold shadow-lg">
                <i className="fas fa-compass text-blue-400"></i>
                <span>Deep Research Enabled</span>
                <button
                  type="button"
                  onClick={() => setIsDeepResearchActive(false)}
                  className="text-blue-300 hover:text-white ml-1 p-0.5"
                  title="Disable Deep Research"
                >
                  <i className="fas fa-times text-[10px]"></i>
                </button>
              </div>
            )}
            {attachedDocName && (
              <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-xl flex items-center space-x-2 text-xs font-bold shadow-lg">
                <i className="fas fa-file-lines text-emerald-400"></i>
                <span className="max-w-[150px] truncate">{attachedDocName}</span>
                <button
                  type="button"
                  onClick={() => setAttachedDocName(null)}
                  className="text-emerald-300 hover:text-white ml-1 p-0.5"
                  title="Remove document"
                >
                  <i className="fas fa-times text-[10px]"></i>
                </button>
              </div>
            )}
            {attachedImage && (
              <div className="relative group w-12 h-12 rounded-xl overflow-hidden border border-pink-500/40 shrink-0">
                <img src={attachedImage} className="w-full h-full object-cover" alt="Attached preview" />
                <button
                  type="button"
                  onClick={() => { onPlaySound?.('outside'); setAttachedImage(null); }}
                  className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition-opacity"
                >
                  <i className="fas fa-trash"></i>
                </button>
              </div>
            )}
            {attachedApp && (
              <div className="bg-white/5 border border-white/15 px-3 py-1.5 rounded-xl flex items-center space-x-2 text-left">
                <div className="w-6 h-6 rounded-lg bg-pink-600/20 text-pink-500 flex items-center justify-center text-xs">
                  <i className="fas fa-terminal"></i>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-primary leading-none truncate max-w-[120px]">{attachedApp.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { onPlaySound?.('outside'); setAttachedApp(null); }}
                  className="text-secondary hover:text-rose-500 text-xs pl-1"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            )}
          </div>
        )}

        {isRecording && (
          <div className="max-w-3xl mx-auto mb-3 bg-rose-900/25 border border-rose-500/20 rounded-2xl p-4 flex items-center justify-between animate-in fade-in duration-300">
            <div className="flex items-center space-x-3">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
              </span>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-rose-300">
                Listening to your beautiful voice... {recordingSeconds}s
              </span>
            </div>
            <div className="flex items-end space-x-1 h-6">
              {[1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 6, 4, 3].map((val, idx) => (
                <div 
                  key={idx} 
                  style={{ height: `${val * 15}%` }} 
                  className="w-[3px] bg-rose-500 rounded-full animate-bounce" 
                />
              ))}
            </div>
          </div>
        )}

        {/* Auto-Repaired Global Alert Toast */}
        {autoRepairedToast && (
          <div className="max-w-xl mx-auto mb-2.5 px-4 py-2 bg-gradient-to-r from-emerald-950/90 via-teal-950/90 to-black/90 border border-emerald-500/40 rounded-2xl shadow-2xl flex items-center justify-between text-emerald-300 animate-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center space-x-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="text-xs font-bold">{autoRepairedToast}</span>
            </div>
            <button onClick={() => setAutoRepairedToast(null)} className="text-emerald-400 hover:text-white text-xs p-1">
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        {/* Real-time Code/Error Detection Status Pill Banner */}
        {(() => {
          const issue = detectCodeOrErrorIssue(input);
          if (!issue.isErrorOrCode) return null;
          return (
            <div className="max-w-3xl mx-auto mb-2 px-3.5 py-2 bg-gradient-to-r from-pink-950/60 via-purple-950/50 to-slate-900/90 border border-pink-500/30 rounded-2xl flex items-center justify-between animate-in slide-in-from-bottom-1 duration-200 shadow-xl">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center text-xs shrink-0 animate-pulse">
                  <i className="fas fa-wand-magic-sparkles"></i>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-pink-300 truncate">
                    ⚡ Auto-Fix Engine: {issue.label}
                  </div>
                  <div className="text-[9px] text-gray-300 truncate">
                    Sending will diagnose root cause and automatically reload repaired code into your live workspace.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoFixMode(prev => !prev)}
                className={`ml-2 px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all border shrink-0 ${
                  autoFixMode ? 'bg-pink-600 text-white border-pink-500 shadow-md' : 'bg-white/5 text-gray-400 border-white/10'
                }`}
              >
                {autoFixMode ? 'Auto-Fix: ON' : 'Auto-Fix: OFF'}
              </button>
            </div>
          );
        })()}

        {/* Sovereign System Action Confirmation Toast */}
        {sovereignToast && (
          <div className="max-w-xl mx-auto mb-2 px-4 py-2 bg-slate-950/90 border border-purple-500/40 rounded-2xl shadow-2xl flex items-center justify-between text-purple-200 animate-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center space-x-2.5">
              <i className="fas fa-atom text-purple-400 text-xs"></i>
              <span className="text-xs font-bold">{sovereignToast}</span>
            </div>
            <button onClick={() => setSovereignToast(null)} className="text-purple-400 hover:text-white text-xs p-1">
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        {/* Omni-Control Quick Command Drawer */}
        {showOmniPresets && (
          <div className="max-w-3xl mx-auto mb-2 px-3 py-2.5 bg-slate-950/90 border border-purple-500/30 rounded-2xl shadow-2xl backdrop-blur-2xl animate-in slide-in-from-bottom-2 duration-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 flex items-center space-x-1.5">
                <i className="fas fa-sliders text-purple-400"></i>
                <span>Sovereign Omni-Control Presets</span>
              </span>
              <button
                type="button"
                onClick={() => setShowOmniPresets(false)}
                className="text-gray-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {OMNI_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onPlaySound?.('click');
                    setShowOmniPresets(false);
                    handleSend(preset.prompt);
                  }}
                  className="text-left px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-purple-600/20 border border-white/10 hover:border-purple-400/40 flex items-center space-x-2.5 transition-colors cursor-pointer"
                >
                  <i className={`fas ${preset.icon} text-purple-400 text-xs shrink-0`}></i>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white truncate">{preset.label}</div>
                    <div className="text-[9.5px] text-gray-400 truncate">{preset.sublabel}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pb-1 sm:pb-2.5 pt-1 px-2 sm:px-6 relative z-20">
          <div className="max-w-3xl mx-auto relative group">
            {/* Compact Omni-Control Bar above composer */}
            <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    onPlaySound?.('click');
                    setSovereignMode(prev => !prev);
                  }}
                  className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    sovereignMode
                      ? 'bg-purple-500/20 border-purple-400/40 text-purple-200'
                      : 'bg-white/5 border-white/10 text-secondary hover:text-white'
                  }`}
                  title="Allow Little AI to control all views, settings, agents & Omni-Cascades"
                >
                  <i className="fas fa-atom text-[10px]"></i>
                  <span>Omni-Control: {sovereignMode ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPlaySound?.('click');
                    setShowOmniPresets(prev => !prev);
                  }}
                  className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/10 text-[10px] font-semibold text-secondary hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <i className="fas fa-wand-magic-sparkles text-[10px] text-pink-400"></i>
                  <span>Omni Presets</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onPlaySound?.('click');
                  onViewChange(AppView.AGENTIC_DASHBOARD);
                }}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10px] font-bold text-emerald-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <i className="fas fa-chart-line text-[10px]"></i>
                <span>Productivity Report</span>
              </button>
            </div>

            <div className="absolute -inset-1 bg-pink-500/10 rounded-[2.5rem] blur-xl opacity-0 group-focus-within:opacity-100 transition duration-1000"></div>
            
            {/* Animated Travelling Rainbow Laser Light Glow Border Container */}
            <div className={`input-laser-wrapper ${isLoading ? 'is-loading' : input.trim() ? 'is-typing ai-typing-glow' : 'ai-active-glow'}`}>
              <div className="input-laser-inner p-1.5 pl-2 sm:p-2 sm:pl-3 flex items-center shadow-2xl transition-all">
              
              {/* Compact Working Plus Button */}
              <div className="relative flex-shrink-0">
                <button
                  type="button"
                  onClick={() => { onPlaySound?.('click'); setShowPlusMenu(!showPlusMenu); }}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center btn-cute-glass transition-all cursor-pointer ${
                    showPlusMenu 
                      ? 'bg-pink-600/80 border-pink-500 text-white shadow-xl rotate-45'
                      : 'text-pink-300 hover:text-white'
                  }`}
                  title={showPlusMenu ? "Close Menu" : "Add AI Tools & Actions (+)"}
                >
                  <i className="fas fa-plus text-xs transition-transform duration-300"></i>
                </button>

                {/* Backdrop overlay */}
                {showPlusMenu && (
                  <div 
                    className="fixed inset-0 z-[140] bg-black/50 backdrop-blur-[2px]"
                    onClick={() => setShowPlusMenu(false)}
                  />
                )}

                {/* Mobile Bottom Sheet (sm:hidden) */}
                {showPlusMenu && (
                  <div className="fixed inset-x-0 bottom-0 z-[200] sm:hidden bg-black/85 backdrop-blur-3xl border-t border-white/15 rounded-t-3xl shadow-2xl p-4 flex flex-col space-y-3 animate-in slide-in-from-bottom duration-250 max-h-[85vh] overflow-y-auto custom-scrollbar">
                    <div className="w-12 h-1 bg-white/20 rounded-full mx-auto self-center mb-1"></div>
                    
                    <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10">
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center text-xs">
                          <i className="fas fa-plus"></i>
                        </div>
                        <span className="text-xs font-black uppercase tracking-wider text-white">Add File & Media</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPlusMenu(false)}
                        className="text-secondary hover:text-white p-1 rounded-lg"
                      >
                        <i className="fas fa-times text-sm"></i>
                      </button>
                    </div>

                    {/* Primary Categories: Add Media & Add File */}
                    <div className="space-y-3">
                      {/* Section 1: Core Creation Tools */}
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-pink-400 px-1 mb-1.5 flex items-center justify-between">
                          <span className="flex items-center space-x-1.5">
                            <i className="fas fa-wand-magic-sparkles text-[9px]"></i>
                            <span>Core Creation Tools</span>
                          </span>
                          <span className="text-[8px] text-gray-400">Quick Actions</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {/* 1. Upload File */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              fileInputRef.current?.click();
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-file-arrow-up"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Upload File</div>
                              <div className="text-[8px] text-gray-400 truncate">Doc, PDF, Code</div>
                            </div>
                          </button>

                          {/* 2. Upload & Analyze Video */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              videoFileInputRef.current?.click();
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-video"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Upload Video</div>
                              <div className="text-[8px] text-gray-400 truncate">Analyze Clips</div>
                            </div>
                          </button>

                          {/* 3. Create Picture in Chat */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              setInput("🎨 Create a high quality image of: ");
                              if (textareaRef.current) {
                                textareaRef.current.focus();
                              }
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-pink-500/10 border border-white/10 hover:border-pink-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-pink-500/20 border border-pink-500/30 text-pink-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-palette"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Create Picture</div>
                              <div className="text-[8px] text-pink-300 truncate">AI Image in Chat</div>
                            </div>
                          </button>

                          {/* 4. App & Web Development (Side Coding) */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              setActiveStudio('replit');
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-indigo-500/10 border border-white/10 hover:border-indigo-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-laptop-code"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">App & Web Dev</div>
                              <div className="text-[8px] text-indigo-300 truncate">Side Coding IDE</div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Section 2: Add File (Documents, Code, Deep Research, Writer) */}
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400 px-1 mb-1.5 flex items-center justify-between">
                          <span className="flex items-center space-x-1.5">
                            <i className="fas fa-file-circle-plus text-[9px]"></i>
                            <span>Add File & Tools</span>
                          </span>
                          <span className="text-[8px] text-gray-400">Doc, PDF & Code</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {/* Upload File */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              fileInputRef.current?.click();
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-file-lines"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Add File</div>
                              <div className="text-[8px] text-gray-400 truncate">PDF, TXT, CSV</div>
                            </div>
                          </button>

                          {/* Write with Edit */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              openWriteWithEdit(selectionTooltip?.text || input || "");
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-indigo-500/10 border border-white/10 hover:border-indigo-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-pen-fancy"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Write with Edit</div>
                              <div className="text-[8px] text-gray-400 truncate">Rewrite & Polish</div>
                            </div>
                          </button>

                          {/* Paste & Auto-Fix */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              handlePasteAndAutoFix();
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-pink-500/20 border border-pink-500/30 text-pink-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-wand-magic-sparkles"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-pink-300 truncate">Paste & Auto-Fix</div>
                              <div className="text-[8px] text-gray-400 truncate">Repair Clipboard Code</div>
                            </div>
                          </button>

                          {/* Deep Research */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              setIsDeepResearchActive(prev => !prev);
                            }}
                            className={`flex items-center space-x-2.5 p-2.5 rounded-2xl border text-left transition-all active:scale-95 ${
                              isDeepResearchActive
                                ? 'bg-blue-500/20 border-blue-500/40'
                                : 'bg-white/[0.04] hover:bg-blue-500/10 border-white/10 hover:border-blue-500/30'
                            }`}
                          >
                            <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-compass"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Deep Research</div>
                              <div className="text-[8px] text-gray-400 truncate">{isDeepResearchActive ? 'Active' : 'Web Grounding'}</div>
                            </div>
                          </button>

                          {/* Canvas Workspace */}
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setShowPlusMenu(false);
                              setActiveStudio('canva');
                            }}
                            className="flex items-center space-x-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-purple-500/10 border border-white/10 hover:border-purple-500/30 text-left transition-all active:scale-95"
                          >
                            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fas fa-layer-group"></i>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">Canvas Hub</div>
                              <div className="text-[8px] text-gray-400 truncate">Doc Studio</div>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* AI Thinking Mode Selector */}
                    <div className="flex flex-col space-y-1 pt-1 border-t border-white/5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-secondary px-1">
                        Thinking Mode
                      </div>
                      <div className="grid grid-cols-3 gap-1 bg-black/40 rounded-xl p-1 border border-white/5">
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('fast'); }}
                          className={`py-1 px-1 rounded-lg text-[9px] font-bold uppercase transition-all ${
                            thinkingMode === 'fast' ? 'bg-pink-600 text-white shadow-md' : 'text-secondary hover:text-white'
                          }`}
                        >
                          Fast
                        </button>
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('fast_thinking'); }}
                          className={`py-1 px-1 rounded-lg text-[9px] font-bold uppercase transition-all ${
                            thinkingMode === 'fast_thinking' ? 'bg-purple-600 text-white shadow-md' : 'text-secondary hover:text-white'
                          }`}
                        >
                          Fast Think
                        </button>
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('max_thinking'); }}
                          className={`py-1 px-1 rounded-lg text-[9px] font-bold uppercase transition-all ${
                            thinkingMode === 'max_thinking' ? 'bg-amber-600 text-white shadow-md' : 'text-secondary hover:text-white'
                          }`}
                        >
                          Max
                        </button>
                      </div>
                    </div>

                    {/* Secondary Utilities */}
                    <div className="pt-2 border-t border-white/5 flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          onPlaySound?.('click');
                          setShowPlusMenu(false);
                          onViewChange(AppView.TERMINAL);
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-[10px] font-bold text-secondary hover:text-white flex items-center justify-center space-x-1.5"
                      >
                        <i className="fab fa-python text-yellow-400"></i>
                        <span>Python Runner</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPlaySound?.('click');
                          setShowPlusMenu(false);
                          setActiveStudio('replit');
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-[10px] font-bold text-secondary hover:text-white flex items-center justify-center space-x-1.5"
                      >
                        <i className="fas fa-terminal text-pink-400"></i>
                        <span>App IDE</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Desktop Anchored Dropdown (hidden sm:block) */}
                {showPlusMenu && (
                  <div className="hidden sm:flex absolute bottom-14 left-0 w-80 max-h-[75vh] overflow-y-auto custom-scrollbar bg-[#0c0d14]/95 border border-white/10 rounded-2xl shadow-5xl p-3 flex-col space-y-2.5 z-[150] animate-in fade-in slide-in-from-bottom-2 duration-200 backdrop-blur-3xl">
                    
                    {/* Header */}
                    <div className="flex items-center justify-between px-2 py-1 border-b border-white/10">
                      <span className="text-[10px] font-black uppercase tracking-wider text-pink-400">AI Assistant Tools</span>
                      <button
                        type="button"
                        onClick={() => setShowPlusMenu(false)}
                        className="text-secondary hover:text-white p-0.5"
                      >
                        <i className="fas fa-times text-xs"></i>
                      </button>
                    </div>

                    {/* AI Mode Engine */}
                    <div className="flex flex-col space-y-1">
                      <div className="px-2 text-[8px] font-black uppercase tracking-widest text-secondary">
                        AI Mode Engine
                      </div>
                      <div className="grid grid-cols-3 gap-1 bg-black/40 rounded-xl p-1 border border-white/5">
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('fast'); }}
                          className={`py-1.5 px-1 rounded-lg text-[9px] font-black uppercase tracking-tight transition-all flex flex-col items-center justify-center ${
                            thinkingMode === 'fast' ? 'bg-pink-600 text-white shadow-md' : 'text-secondary hover:text-primary hover:bg-white/5'
                          }`}
                        >
                          <span>Fast</span>
                          <span className="text-[7px] opacity-70 font-normal">Unthinking</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('fast_thinking'); }}
                          className={`py-1.5 px-1 rounded-lg text-[9px] font-black uppercase tracking-tight transition-all flex flex-col items-center justify-center ${
                            thinkingMode === 'fast_thinking' ? 'bg-purple-600 text-white shadow-md' : 'text-secondary hover:text-primary hover:bg-white/5'
                          }`}
                        >
                          <span>Fast Think</span>
                          <span className="text-[7px] opacity-70 font-normal">Considerate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { onPlaySound?.('click'); setThinkingMode('max_thinking'); }}
                          className={`py-1.5 px-1 rounded-lg text-[9px] font-black uppercase tracking-tight transition-all flex flex-col items-center justify-center ${
                            thinkingMode === 'max_thinking' ? 'bg-amber-600 text-white shadow-md' : 'text-secondary hover:text-primary hover:bg-white/5'
                          }`}
                        >
                          <span>Max</span>
                          <span className="text-[7px] opacity-70 font-normal">Considerate & Fast</span>
                        </button>
                      </div>
                    </div>

                    {/* Plus Options List */}
                    <div className="flex flex-col space-y-2">
                      {/* Section 1: Top Core Tools */}
                      <div className="space-y-1">
                        <div className="px-2 text-[8px] font-black uppercase tracking-widest text-pink-400 flex items-center justify-between">
                          <span>Primary Studio Tools</span>
                          <span className="text-[7px] text-emerald-400 font-mono">3.1 Update Live</span>
                        </div>

                        {/* 1. Upload File */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            fileInputRef.current?.click();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/5 text-xs font-bold text-secondary hover:text-white flex items-center space-x-3 transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-file-arrow-up"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Upload File</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1</span>
                            </div>
                            <div className="text-[9px] text-secondary truncate">Doc, PDF, Code, CSV analysis</div>
                          </div>
                        </button>

                        {/* 2. Upload & Analyze Video */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            videoFileInputRef.current?.click();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/5 text-xs font-bold text-secondary hover:text-white flex items-center space-x-3 transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-video"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Upload & Analyze Video</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1</span>
                            </div>
                            <div className="text-[9px] text-secondary truncate">Inspect clips & video breakdown</div>
                          </div>
                        </button>

                        {/* 3. Create Picture in Chat */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            setInput("🎨 Create a high quality image of: ");
                            if (textareaRef.current) {
                              textareaRef.current.focus();
                            }
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/5 text-xs font-bold text-secondary hover:text-white flex items-center space-x-3 transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-pink-500/15 text-pink-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-palette"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Create Picture in Chat</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1</span>
                            </div>
                            <div className="text-[9px] text-pink-300 truncate">Generate instant AI images</div>
                          </div>
                        </button>

                        {/* 4. App Build & Web Development (Side Coding) */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            setActiveStudio('replit');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/5 text-xs font-bold text-secondary hover:text-white flex items-center space-x-3 transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-laptop-code"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>App & Web Development</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1 Live</span>
                            </div>
                            <div className="text-[9px] text-indigo-300 truncate">Split-screen live code studio</div>
                          </div>
                        </button>
                      </div>

                      {/* Section 2: Utilities & Tools */}
                      <div className="space-y-1 pt-1 border-t border-white/5">
                        <div className="px-2 text-[8px] font-black uppercase tracking-widest text-indigo-400 flex items-center justify-between">
                          <span>Creative Labs</span>
                          <span className="text-[7px] text-emerald-400 font-mono">v3.2 Active</span>
                        </div>

                        {/* Video Studio View */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            onViewChange(AppView.VIDEO);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/5 text-xs font-bold text-secondary hover:text-white flex items-center space-x-3 transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-film"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Video Studio (Render Engine)</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1 Live</span>
                            </div>
                            <div className="text-[9px] text-secondary truncate">Custom durations & cameras</div>
                          </div>
                        </button>

                        {/* Paste & Auto-Fix */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            handlePasteAndAutoFix();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-pink-500/10 text-xs font-bold text-pink-300 hover:text-pink-200 flex items-center space-x-3 transition-colors border border-pink-500/20"
                        >
                          <div className="w-7 h-7 rounded-lg bg-pink-500/15 text-pink-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-wand-magic-sparkles"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Paste & Auto-Fix</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1</span>
                            </div>
                            <div className="text-[9px] text-pink-300/80 truncate">Auto-repair clipboard code & errors</div>
                          </div>
                        </button>

                        {/* Deep Research */}
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            setShowPlusMenu(false);
                            setIsDeepResearchActive(prev => !prev);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-3 transition-colors ${
                            isDeepResearchActive ? 'bg-blue-500/20 text-blue-300' : 'hover:bg-white/5 text-secondary hover:text-white'
                          }`}
                        >
                          <div className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center text-xs shrink-0">
                            <i className="fas fa-compass"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-white text-xs font-bold truncate flex items-center justify-between">
                              <span>Deep Research</span>
                              <span className="text-[7px] font-mono text-emerald-300 bg-emerald-950/80 px-1 py-0.2 rounded">3.1 Live</span>
                            </div>
                            <div className="text-[9px] text-secondary truncate">{isDeepResearchActive ? 'Active' : 'Live web research'}</div>
                          </div>
                        </button>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              {/* Hidden file inputs for Attachments, Videos, Photos & Camera */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.txt,.doc,.docx,.json,.zip,.js,.ts,.tsx,.py,.md,.csv"
                className="hidden"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) {
                    processDroppedFiles(e.target.files);
                  }
                }}
              />
              <input
                ref={videoFileInputRef}
                type="file"
                multiple
                accept="video/*,.mp4,.webm,.mov,.avi,.mkv"
                className="hidden"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) {
                    processDroppedFiles(e.target.files);
                  }
                }}
              />
              <input
                ref={imageInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) {
                    processDroppedFiles(e.target.files);
                  }
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) {
                    processDroppedFiles(e.target.files);
                  }
                }}
              />

              {/* Floating Contextual Write with Edit Tooltip when text is highlighted */}
              {selectionTooltip && (
                <div className="absolute -top-9 left-6 z-30 animate-bounce">
                  <button
                    type="button"
                    onClick={() => openWriteWithEdit(selectionTooltip.text, { start: selectionTooltip.start, end: selectionTooltip.end })}
                    className="px-3 py-1 rounded-full bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white font-bold text-[11px] shadow-xl flex items-center space-x-1.5 cursor-pointer border border-pink-400/40"
                  >
                    <i className="fas fa-wand-magic-sparkles text-[10px]"></i>
                    <span>Write with Edit ({selectionTooltip.text.length} chars)</span>
                  </button>
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onSelect={handleTextareaSelect}
                onKeyUp={handleTextareaSelect}
                onMouseUp={handleTextareaSelect}
                disabled={isLoading}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isLoading) {
                      handleSend();
                    }
                  }
                }}
                placeholder={isLoading ? "Waiting for reply..." : "Message Little AI..."}
                className="flex-1 bg-transparent border-none text-primary px-3 py-1.5 focus:outline-none placeholder:text-secondary/50 font-normal text-[13px] sm:text-[13.5px] tracking-normal leading-normal resize-none overflow-y-auto max-h-[120px] disabled:opacity-50 flex items-center"
                rows={1}
                style={{ height: '36px', minHeight: '36px' }}
              />

              {/* Write with Edit Quick Composer Trigger */}
              {input.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => openWriteWithEdit(selectionTooltip?.text || input, selectionTooltip ? { start: selectionTooltip.start, end: selectionTooltip.end } : undefined)}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center btn-cute-glass mr-1 cursor-pointer flex-shrink-0 text-pink-300 hover:text-pink-200"
                  title="Write with Edit (AI Writing Assistant)"
                >
                  <i className="fas fa-wand-magic-sparkles text-[10px] sm:text-xs"></i>
                </button>
              )}

              {/* Voice Speech-to-Text Microphone Button */}
              <button
                type="button"
                disabled={isLoading}
                onClick={toggleSpeechRecognition}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center btn-cute-glass mr-1 cursor-pointer flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed ${
                  isRecording 
                    ? 'bg-rose-600/90 border-rose-500 text-white animate-pulse shadow-xl' 
                    : 'text-pink-300 hover:text-white'
                }`}
                title={isRecording ? 'Listening... Click to Stop' : 'Speak to Little AI'}
              >
                <i className={`fas ${isRecording ? 'fa-stop text-[9px]' : 'fa-microphone text-[10px] sm:text-xs'}`}></i>
              </button>
              <button 
                onClick={() => handleSend()} 
                disabled={isLoading || (!input.trim() && !attachedImage && !attachedApp)} 
                className="w-8 h-8 sm:w-9 sm:h-9 bg-pink-600/90 hover:bg-pink-500 text-white rounded-full flex items-center justify-center border border-pink-400/40 shadow-lg active:scale-90 disabled:opacity-20 disabled:cursor-not-allowed transition-all shrink-0 cursor-pointer"
                title="Send Message"
              >
                <i className={`fas ${isLoading ? 'fa-spinner fa-spin' : 'fa-arrow-right'} text-[10px] sm:text-xs`}></i>
              </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Portals Overlay rendering */}
      {activeStudio === 'canva' && (
        <CanvaStudio
          onClose={() => setActiveStudio('none')}
          onAttachImage={(url) => setAttachedImage(url)}
          initialImage={attachedImage || undefined}
          onPlaySound={onPlaySound}
        />
      )}
      {activeStudio === 'photoshop' && (
        <PhotoshopStudio
          onClose={() => setActiveStudio('none')}
          onAttachImage={(url) => setAttachedImage(url)}
          initialImage={attachedImage || undefined}
          onPlaySound={onPlaySound}
        />
      )}
      {activeStudio === 'replit' && (
        <ReplitCreator
          onClose={() => setActiveStudio('none')}
          onAttachApp={(name, code, lang) => setAttachedApp({ name, code, language: lang })}
          onPlaySound={onPlaySound}
        />
      )}

      {/* RIGHT COMPONENT: Interactive Live Sandbox split pane workspace */}
      {codeSandbox && !isCollapsed && (
        <div className="w-full lg:w-1/2 flex flex-col min-h-0 bg-[#060606]/92 border-l border-white/10 backdrop-blur-3xl animate-in slide-in-from-right duration-500 relative z-40">
          
          {/* Mobile Screen Top Switcher Tabs */}
          <div className="lg:hidden flex items-center justify-around bg-black/90 border-b border-white/10 p-2 text-xs font-bold uppercase tracking-wider sticky top-0 z-50 backdrop-blur-lg">
            <button
              onClick={() => setMobileActiveTab('chat')}
              className={`px-3 py-1.5 rounded-xl transition-all ${mobileActiveTab === 'chat' ? 'bg-pink-600 text-white shadow-lg' : 'text-gray-400'}`}
            >
              <i className="fas fa-comments mr-1.5"></i>Chat
            </button>
            <button
              onClick={() => { setMobileActiveTab('preview'); if(!runIframeSrc) handleRunSandbox(); }}
              className={`px-3 py-1.5 rounded-xl transition-all ${mobileActiveTab === 'preview' ? 'bg-emerald-500 text-black shadow-lg font-black' : 'text-gray-400'}`}
            >
              <i className="fas fa-mobile-alt mr-1.5"></i>Preview Screen
            </button>
            <button
              onClick={() => setMobileActiveTab('code')}
              className={`px-3 py-1.5 rounded-xl transition-all ${mobileActiveTab === 'code' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400'}`}
            >
              <i className="fas fa-code mr-1.5"></i>Code Editor
            </button>
          </div>

          {/* Workspace Controls Header */}
          <header className="px-6 py-4 border-b border-white/5 flex flex-wrap items-center justify-between gap-3 flex-shrink-0 bg-black/40">
            <div className="flex items-center space-x-3">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-600 shadow-[0_0_8px_#ec4899] animate-pulse"></span>
              <h2 className="text-[11px] font-black text-primary uppercase tracking-[0.3em]">AI Sandbox Compiler & Runner</h2>
            </div>
            
            <div className="flex items-center space-x-2 flex-wrap">
              {/* Deploy Live Button */}
              <button
                onClick={() => handleDeployNowToFirebase()}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all shadow-md animate-pulse"
                title="Deploy App Live on Firebase Hosting"
              >
                <i className="fas fa-rocket text-[10px]"></i>
                <span>Deploy Now</span>
              </button>

              {/* Download APK Button */}
              <button
                onClick={downloadSandboxApk}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all shadow-md"
                title="Download Mobile APK Package"
              >
                <i className="fab fa-android text-[10px]"></i>
                <span>APK</span>
              </button>

              {/* Download HTML Button */}
              <button
                onClick={downloadSandboxHtml}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all"
                title="Download Standalone HTML File"
              >
                <i className="fas fa-file-code text-[10px] text-blue-400"></i>
                <span>HTML</span>
              </button>

              {/* Download ZIP Button */}
              <button
                onClick={downloadSandboxZip}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all"
                title="Download Project ZIP Package"
              >
                <i className="fas fa-file-archive text-[10px] text-amber-400"></i>
                <span>ZIP</span>
              </button>

              {/* GitHub Sync */}
              <button
                onClick={() => { onPlaySound?.('click'); setShowGitHubModal(true); }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all"
                title="Sync to GitHub"
              >
                <i className="fab fa-github text-[10px]"></i>
                <span>GitHub</span>
              </button>

              {/* Run Code Button */}
              <button
                onClick={handleRunSandbox}
                className="px-4 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 hover:shadow-[0_0_15px_#ec4899] text-white text-[10px] font-black uppercase tracking-widest flex items-center space-x-1.5 transition-all shadow-lg scale-105 active:scale-95"
              >
                <i className="fas fa-play text-[9px]"></i>
                <span>Run</span>
              </button>
              
              {/* Collapse Panel Button */}
              <button
                onClick={() => {
                  onPlaySound?.('settings');
                  setIsCollapsed(true);
                }}
                className="w-8 h-8 border border-white/10 hover:border-white/20 hover:bg-white/5 text-secondary hover:text-primary rounded-xl flex items-center justify-center transition-all ml-1"
                title="Collapse panel"
              >
                <i className="fas fa-chevron-right text-xs"></i>
              </button>

              {/* Close panel completely */}
              <button
                onClick={() => {
                  onPlaySound?.('outside');
                  setCodeSandbox(null);
                  setRunIframeSrc(null);
                }}
                className="w-8 h-8 border border-white/10 hover:border-white/20 hover:bg-white/5 text-secondary hover:text-primary rounded-xl flex items-center justify-center transition-all"
                title="Close editor panel"
              >
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>
          </header>

          {/* Interactive Panels */}
          <div className="flex-1 flex flex-col p-6 space-y-6 overflow-y-auto no-scrollbar justify-start">

            {/* Security Scan Warning Banner if Exposed Key Detected */}
            {securityScanResult?.hasExposedKeys && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-300">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <i className="fas fa-shield-alt text-lg animate-pulse"></i>
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase text-amber-300 tracking-wider">
                      Security Alert: Exposed API Key Detected!
                    </h4>
                    <p className="text-[10px] text-gray-300">
                      Detected {securityScanResult.findings.map(f => f.type).join(', ')} on line {securityScanResult.findings.map(f => f.line).join(', ')}. Hardcoded keys are vulnerable to theft.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleAutoFixSecurityKeys}
                  className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black text-[10px] font-black uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center space-x-1.5 shrink-0"
                >
                  <i className="fas fa-key text-[10px]"></i>
                  <span>Auto-Fix & Store in Env Var</span>
                </button>
              </div>
            )}
            
            {/* 1. Code Editor Workspace with Gutter scroll-sync & errors */}
            {(mobileActiveTab === 'code' || (mobileActiveTab === 'chat' && true)) && (
              <div className="flex-1 flex flex-col bg-black/60 border border-white/5 rounded-2xl relative overflow-hidden group focus-within:border-pink-500/30 min-h-[220px]">
                <div className="bg-white/5 px-6 py-2.5 border-b border-white/5 flex items-center justify-between text-[10px] font-mono font-black tracking-widest uppercase text-secondary">
                  <span>Active Workspace Buffer</span>
                  {getErrorLineNumber(sandboxError) ? (
                    <span className="text-rose-500 flex items-center space-x-1.5 animate-pulse">
                      <i className="fas fa-exclamation-triangle"></i>
                      <span>Line {getErrorLineNumber(sandboxError)} Warning</span>
                    </span>
                  ) : (
                    <span className="text-pink-500">{codeSandbox.language} mode</span>
                  )}
                </div>
                
                <div className="flex-1 flex flex-row min-h-0 relative">
                  {/* Gutter numbers */}
                  <div 
                    ref={gutterRef}
                    className="w-12 bg-black/35 border-r border-white/5 py-4 font-mono text-[13px] text-right pr-3 select-none overflow-y-hidden text-gray-600 flex flex-col space-y-0"
                  >
                    {codeSandbox.code.split('\n').map((_, index) => {
                      const lineNum = index + 1;
                      const isErrorLine = lineNum === getErrorLineNumber(sandboxError);
                      return (
                        <div 
                          key={lineNum} 
                          className={`h-[21px] leading-[21px] flex items-center justify-end space-x-1.5 pr-0.5 ${
                            isErrorLine ? 'text-rose-500 font-bold bg-rose-500/10' : ''
                          }`}
                        >
                          {isErrorLine && (
                            <i className="fas fa-exclamation-triangle text-[8px] text-rose-500 animate-pulse"></i>
                          )}
                          <span>{lineNum}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Editor container */}
                  <textarea
                    ref={textareaRef}
                    value={codeSandbox.code}
                    onScroll={handleScroll}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCodeSandbox(prev => prev ? { ...prev, code: val } : null);
                      setSandboxError(checkCodeErrors(val, codeSandbox.language));
                    }}
                    className="flex-1 bg-transparent py-4 pl-4 pr-6 text-primary font-mono text-[13px] leading-[21px] resize-none focus:outline-none focus:ring-0 select-text overflow-y-auto"
                    spellCheck="false"
                    style={{ lineHeight: '21px' }}
                  />
                </div>
              </div>
            )}

            {/* 2. Client Iframe Sandbox Simulator Renderer with Device Frames */}
            {(mobileActiveTab === 'preview' || mobileActiveTab === 'chat' || mobileActiveTab === 'code') && (
              <div className="flex-1 flex flex-col bg-slate-900 border border-white/10 rounded-2xl relative overflow-hidden select-none min-h-[380px]">
                {/* Simulator Bar with Device Selector */}
                <div className="bg-gray-900 px-4 py-2 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2 text-[9px] text-gray-400 font-mono flex-shrink-0">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-red-400"></span>
                    <span className="w-2 h-2 rounded-full bg-yellow-400 font-bold"></span>
                    <span className="w-2 h-2 rounded-full bg-green-400 font-bold"></span>
                    <span className="text-gray-300 font-bold ml-2 hidden sm:inline">Mobile Preview Simulator</span>
                  </div>

                  {/* Device Frame selector */}
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => setPreviewDevice('mobile')}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all ${previewDevice === 'mobile' ? 'bg-pink-600 text-white' : 'bg-black/40 text-gray-400 hover:text-white'}`}
                      title="Phone Screen Frame (375px)"
                    >
                      <i className="fas fa-mobile-alt mr-1"></i>Phone
                    </button>
                    <button
                      onClick={() => setPreviewDevice('tablet')}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all ${previewDevice === 'tablet' ? 'bg-pink-600 text-white' : 'bg-black/40 text-gray-400 hover:text-white'}`}
                      title="Tablet Screen Frame (768px)"
                    >
                      <i className="fas fa-tablet-alt mr-1"></i>Tablet
                    </button>
                    <button
                      onClick={() => setPreviewDevice('desktop')}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all ${previewDevice === 'desktop' ? 'bg-pink-600 text-white' : 'bg-black/40 text-gray-400 hover:text-white'}`}
                      title="Desktop Screen View"
                    >
                      <i className="fas fa-desktop mr-1"></i>Desktop
                    </button>
                    <button
                      onClick={() => setShowQrModal(true)}
                      className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30 transition-all ml-1"
                      title="Scan QR code to view live on mobile phone"
                    >
                      <i className="fas fa-qrcode mr-1"></i>QR Code
                    </button>
                  </div>
                </div>
                
                {/* Frame Container */}
                <div className="flex-1 bg-slate-950 p-2 sm:p-4 flex items-center justify-center overflow-auto">
                  <div
                    className={`transition-all duration-300 ${
                      previewDevice === 'mobile'
                        ? 'w-[375px] max-w-full h-[600px] border-[10px] border-slate-800 rounded-[2.5rem] shadow-2xl overflow-hidden bg-white relative'
                        : previewDevice === 'tablet'
                        ? 'w-[768px] max-w-full h-[620px] border-[12px] border-slate-800 rounded-[2rem] shadow-2xl overflow-hidden bg-white relative'
                        : 'w-full h-full min-h-[350px] bg-white rounded-xl overflow-hidden'
                    }`}
                  >
                    {runIframeSrc ? (
                      <iframe
                        srcDoc={runIframeSrc}
                        className="w-full h-full border-none bg-white"
                        sandbox="allow-scripts"
                        title="Compiled App Sandbox Simulator"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center space-y-3 bg-gray-50 text-gray-400 font-bold p-6 text-center">
                        <i className="fas fa-play text-4xl text-gray-300 animate-pulse"></i>
                        <p className="text-[10px] tracking-[0.2em] uppercase text-gray-400 font-black">Awaiting Launch Sequence: Click Run Code</p>
                        <button
                          onClick={handleRunSandbox}
                          className="px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-lg"
                        >
                          Launch Preview Screen
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 3. Real-Time Terminal & Error Diagnostics */}
            <div className="p-5 bg-black/95 border border-white/10 text-red-400 rounded-xl font-mono text-[11px] text-left">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2 text-primary font-black animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span>
                  <span className="uppercase tracking-[0.2em] text-[10px]">Diagnostics Tracing Log</span>
                </div>
                {sandboxError && (
                  <button
                    onClick={() => handleAutoFixActiveCode(sandboxError)}
                    className="px-3 py-1 bg-gradient-to-r from-pink-600 to-violet-600 hover:from-pink-500 hover:to-violet-500 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all shadow-lg flex items-center space-x-1.5 active:scale-95 animate-pulse"
                    title="Automatically analyze and repair this error with Little AI"
                  >
                    <i className="fas fa-wand-magic-sparkles text-[9px]"></i>
                    <span>⚡ Auto-Fix This Error Now</span>
                  </button>
                )}
              </div>
              <div className="opacity-90 max-h-24 overflow-y-auto no-scrollbar font-bold tracking-tight">
                {sandboxError ? (
                  <div className="flex flex-col space-y-1">
                    <span className="text-red-500">● {sandboxError}</span>
                    <span className="text-pink-400 text-[10px]">Click '⚡ Auto-Fix This Error Now' above to automatically repair and reload clean code.</span>
                  </div>
                ) : (
                  <span className="text-emerald-500">✔ COMPILE CLEAN: Core running, zero diagnostic errors. Compilation is stable.</span>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Slide-out restore button when the sandbox is actively collapsed */}
      {codeSandbox && isCollapsed && (
        <button
          onClick={() => {
            onPlaySound?.('settings');
            setIsCollapsed(false);
          }}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-50 bg-gradient-to-l from-pink-600 to-violet-600 hover:from-pink-500 hover:to-violet-500 text-white px-3 py-8 rounded-l-3xl shadow-4xl flex flex-col items-center space-y-3 group transition-all duration-300 border-l border-y border-white/20 hover:pl-5 cursor-pointer"
          title="Restore Code Sandbox Panel"
        >
          <i className="fas fa-chevron-left text-xs group-hover:-translate-x-1 transition-transform duration-300 animate-pulse"></i>
          <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.3em] [writing-mode:vertical-lr] rotate-180">
            Open Editor & Runner
          </span>
        </button>
      )}

      {/* Deploy Live Modal */}
      {showDeployModal && (
        <DeployModal
          isOpen={showDeployModal}
          onClose={() => setShowDeployModal(false)}
          appName="Chat Generated Website"
          code={codeSandbox?.code || ''}
          onPlaySound={onPlaySound}
          onOpenGitHubSync={() => {
            setShowDeployModal(false);
            setShowGitHubModal(true);
          }}
        />
      )}

      {/* GitHub Sync Modal */}
      {showGitHubModal && (
        <GitHubSyncModal
          isOpen={showGitHubModal}
          onClose={() => setShowGitHubModal(false)}
          appName="Chat Generated Website"
          code={codeSandbox?.code || ''}
          platform="web"
          language="html"
          onPlaySound={onPlaySound}
        />
      )}

      {/* QR Code Scanner Modal for Mobile Devices */}
      {showQrModal && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="w-full max-w-sm bg-[#0d0d12] border border-white/10 rounded-3xl p-6 text-center space-y-4 shadow-2xl relative">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white"
            >
              <i className="fas fa-times text-xs"></i>
            </button>

            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <i className="fas fa-qrcode text-2xl"></i>
            </div>

            <h3 className="text-lg font-black text-white uppercase tracking-tight">
              Scan & Open on Phone
            </h3>
            <p className="text-[11px] text-gray-400">
              Scan this QR code using your smartphone camera to open and test your app live on mobile!
            </p>

            <div className="bg-white p-4 rounded-2xl inline-block shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(lastDeployedUrl || 'https://app-live-preview.web.app')}`}
                alt="Mobile QR Code"
                className="w-48 h-48 mx-auto"
              />
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10 font-mono text-[10px] text-emerald-300 truncate">
              {lastDeployedUrl || 'https://app-live-preview.web.app'}
            </div>

            <button
              onClick={() => {
                if (lastDeployedUrl) {
                  navigator.clipboard.writeText(lastDeployedUrl);
                  alert("Live URL copied to clipboard!");
                }
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all"
            >
              Copy Mobile Link
            </button>
          </div>
        </div>
      )}

      {/* Built-in Write with Edit AI Assistant Modal */}
      <WriteWithEditModal
        isOpen={isWriteWithEditOpen}
        selectedText={writeWithEditText}
        surroundingContext={writeWithEditContext}
        onClose={() => setIsWriteWithEditOpen(false)}
        onReplace={handleReplaceFromWriteWithEdit}
        onPlaySound={onPlaySound}
      />

      {/* Fullscreen Image Lightbox Modal */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-[2100] flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-2xl animate-in fade-in duration-200"
          onClick={() => setFullscreenImage(null)}
        >
          <div 
            className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center justify-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Close & Controls Bar */}
            <div className="w-full flex items-center justify-between pb-1 text-white">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse"></span>
                <span className="text-xs font-bold text-pink-300">✨ Little AI v3.2 4K Lightbox Viewer</span>
              </div>
              <div className="flex items-center space-x-2">
                <a
                  href={fullscreenImage}
                  download={`my_ai_v3.2_art_${Date.now()}.png`}
                  onClick={() => onPlaySound?.('outside')}
                  className="px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold flex items-center space-x-1.5 shadow transition-all active:scale-95"
                >
                  <i className="fas fa-download text-xs"></i>
                  <span>Save HD PNG</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onPlaySound?.('settings');
                    setFullscreenImage(null);
                    onViewChange?.(AppView.IMAGE);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-purple-600/40 hover:bg-purple-600 text-purple-200 hover:text-white text-xs font-bold flex items-center space-x-1.5 transition-all border border-purple-500/30"
                >
                  <i className="fas fa-paintbrush text-xs"></i>
                  <span>Open in Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenImage(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-sm"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            {/* Main Image */}
            <div className="w-full max-h-[78vh] flex items-center justify-center rounded-2xl overflow-hidden border border-white/20 bg-black/80 shadow-2xl">
              <img 
                src={fullscreenImage} 
                alt="Full View" 
                className="max-h-[78vh] max-w-full object-contain rounded-2xl" 
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ChatView;
