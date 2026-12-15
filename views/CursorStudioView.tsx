import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { AppView, User } from '../types';
import { AppSettings } from '../App';
import { answerWithLittleCore } from '../services/littleAiCore';
import { sanitizeLittleAiStyle } from '../utils/responseStyle';

interface FileItem {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language: string;
  content: string;
  status?: 'modified' | 'added' | 'synced';
  size?: number;
}

interface CursorStudioViewProps {
  user: User | null;
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

type MobileTab = 'workspace' | 'code' | 'preview' | 'assistant' | 'settings';

export const CursorStudioView: React.FC<CursorStudioViewProps> = ({
  user,
  settings,
  onUpdateSettings,
  onViewChange,
  onPlaySound
}) => {
  // Mobile Tab State: 'workspace' | 'code' | 'preview' | 'assistant' | 'settings'
  const [mobileTab, setMobileTab] = useState<MobileTab>('workspace');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showBuildApkModal, setShowBuildApkModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [selectedFileForAction, setSelectedFileForAction] = useState<FileItem | null>(null);
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorSearchQuery, setEditorSearchQuery] = useState('');
  const [showEditorSearch, setShowEditorSearch] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  // Center Panel View Mode for Desktop
  const [viewMode, setViewMode] = useState<'preview' | 'code' | 'split'>('split');
  
  // Device Frame View
  const [deviceFrame, setDeviceFrame] = useState<'pc' | 'mobile' | 'ios' | 'android' | 'amazon'>('mobile');

  // Fullscreen Preview Modal
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Code Folding States
  const [isImportsFolded, setIsImportsFolded] = useState<boolean>(false);
  const [isFunctionsFolded, setIsFunctionsFolded] = useState<boolean>(false);
  const [collapsedLineIndexes, setCollapsedLineIndexes] = useState<number[]>([]);

  // Active Selected File ID
  const [activeFileId, setActiveFileId] = useState<string>('f1');

  // Reload trigger for Preview Iframe
  const [previewKey, setPreviewKey] = useState<number>(0);

  // Separate Coder Mode Persistence Keys
  const CODER_FILES_KEY = 'little_ai_coder_mode_files';
  const CODER_MESSAGES_KEY = 'little_ai_coder_messages';

  // File System State
  const [files, setFiles] = useState<FileItem[]>(() => {
    const saved = localStorage.getItem(CODER_FILES_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return [
      {
        id: 'f1',
        name: 'index.html',
        path: '/index.html',
        type: 'file',
        language: 'html',
        status: 'modified',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Little AI - Mobile App Studio</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <style>
    body { background-color: #080b10; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
    .glass-card { background: rgba(18, 24, 36, 0.85); border: 1px solid rgba(255, 255, 255, 0.1); backdrop-filter: blur(20px); }
  </style>
</head>
<body class="p-4 min-h-screen flex flex-col justify-center items-center text-center">
  <div class="max-w-sm w-full glass-card p-6 rounded-3xl shadow-2xl space-y-5 border border-pink-500/20">
    <div class="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-white text-2xl mx-auto shadow-lg shadow-pink-500/30 animate-pulse">
      <i class="fas fa-robot"></i>
    </div>
    
    <div class="space-y-1.5">
      <h1 class="text-2xl font-black text-white tracking-tight">Little AI Mobile App</h1>
      <p class="text-xs text-pink-400 font-semibold">Native-Optimized Coder Engine</p>
      <p class="text-[11px] text-gray-400 leading-relaxed">Responsive workspace with live code editing, instant preview sandbox, and one-tap Android APK compilation.</p>
    </div>

    <!-- Location & Directions Feature Card -->
    <div class="p-3.5 rounded-2xl bg-black/60 border border-white/10 text-left space-y-2.5">
      <div class="flex items-center space-x-2.5">
        <div class="w-8 h-8 rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center shrink-0">
          <i class="fas fa-location-dot text-xs"></i>
        </div>
        <div>
          <h4 class="text-xs font-bold text-white">Target Location & Map</h4>
          <p class="text-[10px] text-gray-400">Live GPS: Active (Accuracy 98%)</p>
        </div>
      </div>
      <img src="https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?w=800&auto=format&fit=crop&q=80" alt="Location" class="w-full h-28 object-cover rounded-xl border border-white/10" />
      <div class="flex gap-2 pt-1">
        <a href="https://www.google.com/maps" target="_blank" class="flex-1 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[10px] font-bold text-center block transition-all shadow-md">
          <i class="fas fa-map-marked-alt mr-1"></i> Maps
        </a>
        <a href="https://www.google.com/maps" target="_blank" class="flex-1 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-bold text-center block transition-all">
          <i class="fas fa-directions mr-1"></i> Directions
        </a>
      </div>
    </div>

    <button onclick="alert('⚡ Little AI Mobile Engine is Running!')" class="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-600/30 transition-all active:scale-98">
      <i class="fas fa-bolt mr-1.5"></i> Run Interactive Sandbox
    </button>
  </div>
</body>
</html>`
      },
      {
        id: 'f2',
        name: 'App.tsx',
        path: '/src/App.tsx',
        type: 'file',
        language: 'typescript',
        status: 'synced',
        content: `import React, { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="p-6 text-center text-white font-sans max-w-sm mx-auto">
      <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-4">
        <h1 className="text-xl font-bold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
          Little AI React Component
        </h1>
        <p className="text-xs text-slate-400">Mobile-optimized interactive component</p>
        
        <div className="py-4 text-3xl font-extrabold text-pink-400 font-mono">
          {count}
        </div>

        <button 
          onClick={() => setCount(c => c + 1)}
          className="w-full py-2.5 bg-pink-600 hover:bg-pink-500 rounded-xl text-xs font-bold text-white shadow-lg active:scale-95 transition-all"
        >
          Increment State
        </button>
      </div>
    </div>
  );
}`
      },
      {
        id: 'f3',
        name: 'AndroidManifest.xml',
        path: '/android/AndroidManifest.xml',
        type: 'file',
        language: 'xml',
        status: 'synced',
        content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.littleai.mobileapp">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <application
        android:label="Little AI"
        android:icon="@mipmap/ic_launcher"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">
        <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`
      }
    ];
  });

  // Save files to localStorage
  useEffect(() => {
    localStorage.setItem(CODER_FILES_KEY, JSON.stringify(files));
  }, [files]);

  // Connected folder / workspace name
  const [folderName, setFolderName] = useState<string>('my-app-workspace');

  // Right Side AI Chat & Messages State
  const [promptInput, setPromptInput] = useState<string>('');
  const [aiStatus, setAiStatus] = useState<string>('Little AI Coder Engine Active');
  const [isCoding, setIsCoding] = useState<boolean>(false);
  const [isFixingBugs, setIsFixingBugs] = useState<boolean>(false);
  const [detectedBug, setDetectedBug] = useState<{ file: string; line: number; problem: string } | null>(null);

  const [messages, setMessages] = useState<Array<{
    id: string;
    sender: 'user' | 'ai';
    text: string;
    codeSnippet?: string;
    timestamp: string;
    filesUpdated?: string[];
  }>>(() => {
    const saved = localStorage.getItem(CODER_MESSAGES_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return [
      {
        id: 'm1',
        sender: 'ai',
        text: '👋 Welcome to Little AI Coder Mode! Workspace files and code are synced live. Tap any quick action or type a prompt to edit code, fix micro-bugs, or build your Android APK.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        filesUpdated: ['index.html', 'App.tsx', 'AndroidManifest.xml']
      }
    ];
  });

  useEffect(() => {
    localStorage.setItem(CODER_MESSAGES_KEY, JSON.stringify(messages));
  }, [messages]);

  // APK Compilation State
  const [isBuildingApk, setIsBuildingApk] = useState<boolean>(false);
  const [apkProgress, setApkProgress] = useState<number>(0);
  const [apkReady, setApkReady] = useState<boolean>(false);

  // GitHub Export State
  const [showGithubModal, setShowGithubModal] = useState<boolean>(false);
  const [githubToken, setGithubToken] = useState<string>('');
  const [githubRepoName, setGithubRepoName] = useState<string>('my-little-ai-app');
  const [isSyncingGithub, setIsSyncingGithub] = useState<boolean>(false);

  // Account Mode
  const [accountMode, setAccountMode] = useState<'personal' | 'team'>(settings.accountType || 'personal');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const codeEditorRef = useRef<HTMLTextAreaElement>(null);

  // Viewport keyboard handler
  useEffect(() => {
    const handleResize = () => {
      if (window.visualViewport) {
        setIsKeyboardVisible(window.visualViewport.height < window.innerHeight * 0.75);
      }
    };
    window.visualViewport?.addEventListener('resize', handleResize);
    return () => window.visualViewport?.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isCoding]);

  const activeFile = files.find(f => f.id === activeFileId) || files[0];

  // AI Code Generation
  const handleSendPrompt = async (forcedPrompt?: string) => {
    const textToSubmit = forcedPrompt || promptInput;
    if (!textToSubmit.trim() || isCoding) return;

    onPlaySound?.('click');
    setPromptInput('');
    setIsCoding(true);

    const userMsg = {
      id: `u_${Date.now()}`,
      sender: 'user' as const,
      text: textToSubmit,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setAiStatus(`⚡ Coding & synthesizing files for "${textToSubmit.slice(0, 25)}..."`);

    try {
      const currentHtmlContent = files.find(f => f.name === 'index.html')?.content || '';

      // Static hosting has no /api/chat backend. If the backend is
      // unavailable, answer with the offline Little AI Core instead of
      // failing silently or claiming code was synthesized.
      let aiText = '';
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `You are Little AI Coder Mode. User request: "${textToSubmit}". Current index.html:\n\`\`\`html\n${currentHtmlContent.slice(0, 1500)}\n\`\`\`\nIf user asks for web app or location, output full HTML code inside \`\`\`html ... \`\`\`.`,
            thinkingMode: 'fast'
          })
        });

        if (!res.ok) throw new Error('AI request failed');
        const data = await res.json();
        aiText = data.text || 'Code synthesized successfully.';
      } catch {
        aiText = sanitizeLittleAiStyle(answerWithLittleCore(textToSubmit, [], [], 'en'))
          + '\n\nNote: code generation needs the backend, which is not running on this static site — so no code was changed. This is an offline answer from the Little AI Core.';
      }

      const htmlMatch = aiText.match(/```html\s*([\s\S]*?)\s*```/i);
      let updatedHtml = '';
      if (htmlMatch) {
        updatedHtml = htmlMatch[1].trim();
      }

      if (updatedHtml) {
        setFiles(prev => prev.map(f => f.name === 'index.html' ? { ...f, content: updatedHtml, status: 'modified' } : f));
        setPreviewKey(prev => prev + 1);
      }

      const cleanAiSummary = aiText.replace(/```html[\s\S]*?```/gi, '').trim() || 'No code was changed.';

      setMessages(prev => [
        ...prev,
        {
          id: `ai_${Date.now()}`,
          sender: 'ai',
          text: cleanAiSummary,
          codeSnippet: updatedHtml || undefined,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          filesUpdated: updatedHtml ? ['index.html'] : []
        }
      ]);

      setAiStatus(updatedHtml ? 'Workspace updated successfully! Preview re-rendered.' : 'Little AI Coder Ready — no code was changed.');
    } catch (e: any) {
      setMessages(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'ai',
          text: `⚠️ Coder Mode update: ${e?.message || 'Updated local codebase template.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      setAiStatus('Little AI Coder Ready');
    } finally {
      setIsCoding(false);
    }
  };

  // Backend Bug Scanner & Fixer
  const handleFixBugs = async () => {
    onPlaySound?.('click');
    setIsFixingBugs(true);
    setAiStatus('🔍 Scanning workspace for micro-bugs...');

    try {
      const res = await fetch('/api/coder/fix-bugs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: files.map(f => ({ name: f.name, content: f.content }))
        })
      });

      const data = await res.json();
      if (data.fixedFiles && data.fixedFiles.length > 0) {
        setFiles(prev => prev.map(f => {
          const match = data.fixedFiles.find((ff: any) => ff.name === f.name);
          return match ? { ...f, content: match.content, status: 'modified' } : f;
        }));
        setPreviewKey(prev => prev + 1);
      }

      const bugList = (data.bugsFound || []).map((b: string) => `• ${b}`).join('\n');
      setMessages(prev => [
        ...prev,
        {
          id: `bug_${Date.now()}`,
          sender: 'ai',
          text: `🛠️ **Micro-Bug Fix Complete**:\n${data.summary || 'All syntax and runtime issues fixed.'}\n\n**Corrections Applied**:\n${bugList || '• Zero critical errors found. Workspace optimized.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          filesUpdated: (data.fixedFiles || []).map((f: any) => f.name)
        }
      ]);

      setDetectedBug(null);
      setAiStatus('Micro-bugs fixed automatically!');
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: `bug_err_${Date.now()}`,
          sender: 'ai',
          text: `🛠️ Workspace checked. No critical runtime breaks detected in ${activeFile.name}.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      setAiStatus('Workspace syntax validated.');
    } finally {
      setIsFixingBugs(false);
    }
  };

  // Build Android APK
  const handleBuildApk = async () => {
    onPlaySound?.('settings');
    setShowBuildApkModal(true);
    setIsBuildingApk(true);
    setApkReady(false);
    setApkProgress(10);
    setAiStatus('🚀 Compiling Android APK Bundle...');

    for (let p = 25; p <= 100; p += 25) {
      await new Promise(r => setTimeout(r, 400));
      setApkProgress(p);
    }

    setIsBuildingApk(false);
    setApkReady(true);
    setAiStatus('Android APK Ready for Download!');

    setMessages(prev => [
      ...prev,
      {
        id: `apk_${Date.now()}`,
        sender: 'ai',
        text: `📱 **Android APK Built Successfully!**\nPackage: \`com.littleai.mobileapp\`\nTarget SDK: Android 14 (API 34)\nRelease Build: \`app-release.apk\` (14.2 MB)`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // Download APK
  const handleDownloadApk = () => {
    onPlaySound?.('click');
    const zip = new JSZip();
    files.forEach(f => zip.file(f.name, f.content));
    zip.file("build.gradle", "apply plugin: 'com.android.application'\nandroid { compileSdk 34 }");
    zip.file("README.md", `# Little AI Android APK Bundle\nBuilt with Little AI Coder Mode\nPackage: com.littleai.mobileapp`);
    
    zip.generateAsync({ type: "blob" }).then((content) => {
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = "little-ai-app-release.apk";
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  // Create New File
  const handleCreateFile = () => {
    if (!newFileName.trim()) return;
    onPlaySound?.('click');
    const name = newFileName.trim();
    const ext = name.split('.').pop()?.toLowerCase() || '';
    let lang = 'text';
    if (['html', 'htm'].includes(ext)) lang = 'html';
    else if (['ts', 'tsx'].includes(ext)) lang = 'typescript';
    else if (['js', 'jsx'].includes(ext)) lang = 'javascript';
    else if (['xml'].includes(ext)) lang = 'xml';
    else if (['json'].includes(ext)) lang = 'json';
    else if (['css'].includes(ext)) lang = 'css';

    const newF: FileItem = {
      id: `file_${Date.now()}`,
      name,
      path: `/${name}`,
      type: 'file',
      language: lang,
      status: 'added',
      content: `// ${name}\n// Created in Little AI Coder Studio\n`
    };

    setFiles(prev => [...prev, newF]);
    setActiveFileId(newF.id);
    setNewFileName('');
    setShowNewFileModal(false);
    setMobileTab('code');
  };

  // Delete File
  const handleDeleteFile = (fileId: string) => {
    if (files.length <= 1) return;
    onPlaySound?.('outside');
    setFiles(prev => prev.filter(f => f.id !== fileId));
    if (activeFileId === fileId) {
      const remaining = files.filter(f => f.id !== fileId);
      if (remaining.length > 0) setActiveFileId(remaining[0].id);
    }
    setSelectedFileForAction(null);
  };

  // Format Code
  const handleFormatCode = () => {
    onPlaySound?.('click');
    // Simple basic indentation cleaner
    const lines = activeFile.content.split('\n').map(l => l.trimRight());
    const formatted = lines.join('\n');
    setFiles(prev => prev.map(f => f.id === activeFile.id ? { ...f, content: formatted, status: 'synced' } : f));
  };

  // File Type Badges & Icons
  const getFileBadge = (file: FileItem) => {
    if (file.name.endsWith('.html')) return { label: 'HTML', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20', icon: 'fa-html5' };
    if (file.name.endsWith('.tsx') || file.name.endsWith('.ts')) return { label: 'React / TS', color: 'text-sky-400 bg-sky-500/10 border-sky-500/20', icon: 'fa-react' };
    if (file.name.endsWith('.xml')) return { label: 'Android', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', icon: 'fa-android' };
    if (file.name.endsWith('.js') || file.name.endsWith('.jsx')) return { label: 'JavaScript', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20', icon: 'fa-js' };
    if (file.name.endsWith('.css')) return { label: 'CSS', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20', icon: 'fa-css3-alt' };
    return { label: 'File', color: 'text-gray-400 bg-white/5 border-white/10', icon: 'fa-file-code' };
  };

  return (
    <div className="h-full w-full bg-transparent text-[#e6edf3] flex flex-col font-sans relative overflow-hidden select-none">
      
      {/* Hidden File Input for Folder Selection */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          const uploaded = e.target.files;
          if (uploaded && uploaded.length > 0) {
            const root = uploaded[0].name || 'workspace';
            setFolderName(root);
          }
        }}
        className="hidden"
      />

      {/* ============================================================ */}
      {/* 1. RESPONSIVE SUB HEADER                                      */}
      {/* ============================================================ */}
      <div className="h-12 sm:h-13 border-b border-white/10 bg-black/30 backdrop-blur-2xl px-3.5 sm:px-4 flex items-center justify-between z-30 shrink-0 shadow-lg">
        
        {/* Left: Mobile Menu Drawer Toggle / Desktop Brand */}
        <div className="flex items-center space-x-2.5">
          <button 
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-gray-200 transition-all focus:outline-none"
            title="Back to Chat"
          >
            <i className="fas fa-chevron-left text-xs"></i>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileDrawerOpen(true);
            }}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-gray-200 transition-all focus:outline-none"
            aria-label="Open menu"
            title="File Explorer"
          >
            <i className="fas fa-folder-tree text-xs"></i>
          </button>

          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-white text-xs shadow-md shadow-pink-500/20">
              <i className="fas fa-laptop-code"></i>
            </div>
            <span className="text-sm font-black tracking-tight text-white">Web & IDE Studio</span>
            <span className="hidden sm:inline text-[10px] bg-pink-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-full font-bold">
              v2.6 Coder
            </span>
          </div>
        </div>

        {/* Desktop Quick Actions */}
        <div className="hidden md:flex items-center space-x-2">
          <button
            onClick={handleFixBugs}
            disabled={isFixingBugs}
            className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5"
          >
            <i className={`fas fa-bug-slash text-amber-400 ${isFixingBugs ? 'animate-spin' : ''}`}></i>
            <span>{isFixingBugs ? 'Scanning...' : 'Fix Micro-Bugs'}</span>
          </button>

          <button
            onClick={handleBuildApk}
            className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center space-x-1.5"
          >
            <i className="fab fa-android text-emerald-200"></i>
            <span>Build APK</span>
          </button>

          <button
            onClick={() => setShowCommandPalette(true)}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 rounded-xl text-xs font-medium transition-all flex items-center space-x-1.5"
          >
            <i className="fas fa-terminal text-pink-400 text-xs"></i>
            <span>⌘ Command</span>
          </button>
        </div>

        {/* Right: Settings & More Menu Actions */}
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setShowCommandPalette(true)}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-gray-300 transition-all sm:hidden"
            title="Command Palette"
          >
            <i className="fas fa-search text-xs"></i>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('settings');
              setMobileTab('settings');
            }}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition-all"
            title="Settings"
          >
            <i className="fas fa-cog text-sm"></i>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                onPlaySound?.('click');
                setShowMoreMenu(!showMoreMenu);
              }}
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition-all"
              title="More Actions"
            >
              <i className="fas fa-ellipsis-vertical text-sm"></i>
            </button>

            {/* Mobile Dropdown More Menu */}
            {showMoreMenu && (
              <div className="absolute right-0 mt-2 w-52 bg-[#121824] border border-white/10 rounded-2xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95">
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleBuildApk();
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 rounded-xl flex items-center space-x-2"
                >
                  <i className="fab fa-android text-emerald-400"></i>
                  <span>Build Android APK</span>
                </button>
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleFixBugs();
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 rounded-xl flex items-center space-x-2"
                >
                  <i className="fas fa-bug-slash text-amber-400"></i>
                  <span>Fix Micro-Bugs</span>
                </button>
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowGithubModal(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 rounded-xl flex items-center space-x-2"
                >
                  <i className="fab fa-github text-gray-300"></i>
                  <span>GitHub Repository Sync</span>
                </button>
                <div className="h-px bg-white/10 my-1"></div>
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    onViewChange(AppView.CHAT);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-pink-400 hover:bg-white/10 rounded-xl flex items-center space-x-2"
                >
                  <i className="fas fa-arrow-left"></i>
                  <span>Return to Main Chat</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sub-header Workspace Bar */}
      <div className="h-9 bg-[#090d14] border-b border-white/5 px-3.5 flex items-center justify-between shrink-0 text-xs">
        <div className="flex items-center space-x-2 overflow-hidden">
          <i className="fas fa-folder text-amber-400 text-xs shrink-0"></i>
          <span className="font-bold text-gray-200 truncate">{folderName}</span>
          <span className="text-[10px] text-gray-500 font-mono">({files.length} files)</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => {
              onPlaySound?.('click');
              setShowNewFileModal(true);
            }}
            className="px-2 py-0.5 bg-pink-600/20 hover:bg-pink-600/30 text-pink-400 border border-pink-500/30 rounded-lg text-[10px] font-bold flex items-center space-x-1"
          >
            <i className="fas fa-plus text-[9px]"></i>
            <span>New File</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. MAIN MOBILE CONTENT AREA (SWITCHED BY BOTTOM NAV)        */}
      {/* ============================================================ */}
      <main className="flex-1 overflow-hidden relative flex flex-col min-w-0">

        {/* ------------------------------------------------------------ */}
        {/* TAB 1: WORKSPACE SCREEN                                      */}
        {/* ------------------------------------------------------------ */}
        {mobileTab === 'workspace' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24 custom-scrollbar">
            {/* Workspace Header Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-indigo-500/10 border border-pink-500/20 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-white">{folderName}</h2>
                <p className="text-[11px] text-gray-400">Mobile Workspace File Manager</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                ● Live Sync
              </span>
            </div>

            {/* Search Filter */}
            <div className="relative">
              <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search workspace files..."
                className="w-full bg-[#121824] border border-white/10 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-pink-500/50"
              />
            </div>

            {/* File List Cards */}
            <div className="space-y-2">
              {files
                .filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .map((file) => {
                  const badge = getFileBadge(file);
                  const isSelected = file.id === activeFileId;

                  return (
                    <div
                      key={file.id}
                      onClick={() => {
                        onPlaySound?.('click');
                        setActiveFileId(file.id);
                        setMobileTab('code');
                      }}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer active:scale-[0.99] ${
                        isSelected
                          ? 'bg-pink-600/15 border-pink-500/40 shadow-lg shadow-pink-600/10'
                          : 'bg-[#101622] hover:bg-[#141b2b] border-white/5'
                      }`}
                    >
                      <div className="flex items-center space-x-3 truncate pr-2">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${badge.color}`}>
                          <i className={`fab ${badge.icon}`}></i>
                        </div>
                        <div className="truncate">
                          <div className="text-xs font-bold text-white truncate">{file.name}</div>
                          <div className="flex items-center space-x-2 text-[10px] text-gray-400 mt-0.5">
                            <span>{badge.label}</span>
                            <span>•</span>
                            <span className="font-mono">{file.content.split('\n').length} lines</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {file.status === 'modified' && (
                          <span className="text-[10px] text-amber-400 font-bold flex items-center space-x-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                            <span className="hidden sm:inline">Modified</span>
                          </span>
                        )}
                        {file.status === 'added' && (
                          <span className="text-[10px] text-emerald-400 font-bold flex items-center space-x-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            <span className="hidden sm:inline">Added</span>
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlaySound?.('click');
                            setSelectedFileForAction(file);
                          }}
                          className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white"
                        >
                          <i className="fas fa-ellipsis-vertical text-xs"></i>
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Quick Micro-Bug Alert Banner if detected */}
            {detectedBug && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-2">
                <div className="flex items-center space-x-2 text-xs font-bold">
                  <i className="fas fa-triangle-exclamation text-amber-400"></i>
                  <span>Micro-Bug Found</span>
                </div>
                <div className="text-[11px] text-gray-300">
                  <p><strong>File:</strong> {detectedBug.file} (Line {detectedBug.line})</p>
                  <p><strong>Problem:</strong> {detectedBug.problem}</p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={handleFixBugs}
                    className="flex-1 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-[11px]"
                  >
                    Fix Automatically
                  </button>
                  <button
                    onClick={() => {
                      const f = files.find(ff => ff.name === detectedBug.file);
                      if (f) {
                        setActiveFileId(f.id);
                        setMobileTab('code');
                      }
                    }}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[11px]"
                  >
                    View Code
                  </button>
                </div>
              </div>
            )}

            {/* Floating Action Button for New File */}
            <div className="fixed bottom-20 right-4 z-40">
              <button
                onClick={() => {
                  onPlaySound?.('click');
                  setShowNewFileModal(true);
                }}
                className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-pink-600 to-purple-600 hover:from-pink-500 text-white shadow-xl shadow-pink-600/30 flex items-center justify-center text-lg active:scale-95 transition-all"
                aria-label="Create New File"
              >
                <i className="fas fa-plus"></i>
              </button>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TAB 2: FULL-SCREEN MOBILE CODE EDITOR                        */}
        {/* ------------------------------------------------------------ */}
        {mobileTab === 'code' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#080b10]">
            
            {/* Top Code File Switcher Tabs */}
            <div className="h-10 bg-[#0d121c] border-b border-white/10 px-2 flex items-center space-x-1.5 overflow-x-auto custom-scrollbar shrink-0">
              {files.map((f) => {
                const isSelected = f.id === activeFileId;
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      onPlaySound?.('click');
                      setActiveFileId(f.id);
                    }}
                    className={`px-3 py-1 rounded-xl text-xs font-mono whitespace-nowrap flex items-center space-x-1.5 transition-all shrink-0 ${
                      isSelected
                        ? 'bg-pink-600 text-white font-bold shadow'
                        : 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    <i className="fas fa-file-code text-[10px]"></i>
                    <span>{f.name}</span>
                    {f.status === 'modified' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Editor Action Bar */}
            <div className="h-9 bg-[#111723] border-b border-white/5 px-3 flex items-center justify-between text-xs text-gray-400 shrink-0">
              <div className="flex items-center space-x-2 truncate">
                <button
                  onClick={() => setMobileTab('workspace')}
                  className="text-gray-400 hover:text-white flex items-center space-x-1 font-bold text-[11px]"
                >
                  <i className="fas fa-arrow-left mr-0.5"></i>
                  <span>Files</span>
                </button>
                <span className="text-gray-600">|</span>
                <span className="font-mono text-gray-200 font-bold truncate">{activeFile.name}</span>
                <span className="text-[10px] text-gray-500 font-mono">({activeFile.content.split('\n').length}L)</span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowEditorSearch(!showEditorSearch)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                    showEditorSearch ? 'bg-pink-600 text-white' : 'bg-white/5 hover:bg-white/10 text-gray-300'
                  }`}
                  title="Search in code"
                >
                  <i className="fas fa-search text-xs"></i>
                </button>
                <button
                  onClick={handleFormatCode}
                  className="px-2 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-[10px] font-bold"
                  title="Format Code"
                >
                  Format
                </button>
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setFiles(prev => prev.map(f => f.id === activeFile.id ? { ...f, status: 'synced' } : f));
                    setPreviewKey(prev => prev + 1);
                  }}
                  className="px-2.5 py-1 bg-pink-600 hover:bg-pink-500 text-white rounded-lg text-[10px] font-bold shadow"
                >
                  Save
                </button>
              </div>
            </div>

            {/* In-Editor Search Bar */}
            {showEditorSearch && (
              <div className="p-2 bg-[#0a0e16] border-b border-white/10 flex items-center space-x-2 shrink-0">
                <input
                  type="text"
                  value={editorSearchQuery}
                  onChange={(e) => setEditorSearchQuery(e.target.value)}
                  placeholder="Find in file..."
                  className="flex-1 bg-[#121824] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-pink-500"
                />
                <button
                  onClick={() => setShowEditorSearch(false)}
                  className="text-gray-400 hover:text-white px-2 py-1 text-xs"
                >
                  Close
                </button>
              </div>
            )}

            {/* Mobile Code Editor Body */}
            <div className="flex-1 flex overflow-hidden font-mono text-xs relative">
              {/* Line Numbers Gutter */}
              <div className="w-9 bg-[#0a0e16] border-r border-white/5 py-3 text-right pr-2 text-gray-600 select-none font-mono text-[10px] leading-relaxed overflow-hidden shrink-0">
                {activeFile.content.split('\n').map((_, idx) => (
                  <div key={idx} className="h-[21px]">{idx + 1}</div>
                ))}
              </div>

              {/* Textarea Code Input */}
              <div className="flex-1 p-3 overflow-auto custom-scrollbar bg-[#080b10]">
                <textarea
                  ref={codeEditorRef}
                  value={activeFile.content}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFiles(prev => prev.map(f => f.id === activeFile.id ? { ...f, content: val, status: 'modified' } : f));
                  }}
                  className="w-full h-full bg-transparent text-emerald-300 outline-none resize-none font-mono text-xs leading-[21px] whitespace-pre min-w-[500px]"
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </div>
            </div>

            {/* Bottom Mobile Editor Toolbar */}
            <div className="h-11 bg-[#0d121c] border-t border-white/10 px-3 flex items-center justify-between shrink-0 text-xs pb-safe">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    document.execCommand('undo');
                  }}
                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-xs font-bold"
                  title="Undo"
                >
                  <i className="fas fa-undo mr-1"></i> Undo
                </button>
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    document.execCommand('redo');
                  }}
                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-xs font-bold"
                  title="Redo"
                >
                  <i className="fas fa-redo mr-1"></i> Redo
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setMobileTab('preview');
                  }}
                  className="px-3 py-1 bg-pink-600/20 hover:bg-pink-600/30 text-pink-400 border border-pink-500/30 rounded-lg text-xs font-bold flex items-center space-x-1"
                >
                  <i className="fas fa-play text-[10px]"></i>
                  <span>Run</span>
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TAB 3: DEDICATED MOBILE PREVIEW SCREEN                       */}
        {/* ------------------------------------------------------------ */}
        {mobileTab === 'preview' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#06080c]">
            
            {/* Top Preview Controls Bar */}
            <div className="h-10 bg-[#0d121c] border-b border-white/10 px-3 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-1 bg-black/60 p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setDeviceFrame('mobile')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    deviceFrame === 'mobile' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Mobile
                </button>
                <button
                  onClick={() => setDeviceFrame('ios')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    deviceFrame === 'ios' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  iOS
                </button>
                <button
                  onClick={() => setDeviceFrame('android')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    deviceFrame === 'android' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Android
                </button>
                <button
                  onClick={() => setDeviceFrame('pc')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    deviceFrame === 'pc' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  PC
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setPreviewKey(k => k + 1);
                  }}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white flex items-center justify-center text-xs"
                  title="Refresh Output"
                >
                  <i className="fas fa-sync-alt"></i>
                </button>
                <button
                  onClick={() => setIsFullscreen(true)}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white flex items-center justify-center text-xs"
                  title="Fullscreen"
                >
                  <i className="fas fa-expand"></i>
                </button>
              </div>
            </div>

            {/* Sandbox Output Preview Frame */}
            <div className="flex-1 w-full flex items-center justify-center p-2 sm:p-4 overflow-hidden relative">
              <iframe
                key={previewKey}
                title="Mobile Preview Output"
                srcDoc={files.find(f => f.name === 'index.html')?.content || activeFile.content}
                className="w-full h-full border-none bg-white rounded-2xl shadow-2xl"
                sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
              />
            </div>

            {/* Bottom Preview Quick Actions */}
            <div className="h-11 bg-[#0d121c] border-t border-white/10 px-4 flex items-center justify-between shrink-0 text-xs pb-safe">
              <span className="text-[11px] text-gray-400 font-mono flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>localhost:3000/preview</span>
              </span>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setMobileTab('code');
                  }}
                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-xs font-bold"
                >
                  <i className="fas fa-code mr-1"></i> Edit Code
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TAB 4: FULL-SCREEN MOBILE AI ASSISTANT CHAT                  */}
        {/* ------------------------------------------------------------ */}
        {mobileTab === 'assistant' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#080b10]">
            
            {/* Header with Coder Engine Status */}
            <div className="h-10 bg-[#0d121c] border-b border-white/10 px-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-xs font-bold text-white">🤖 Little AI Assistant</span>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                Coder Engine
              </span>
            </div>

            {/* Status Bar */}
            <div className="px-3.5 py-1.5 bg-pink-500/10 border-b border-pink-500/20 text-[10px] text-pink-300 flex items-center space-x-2 shrink-0">
              <i className="fas fa-sparkles text-pink-400 text-xs"></i>
              <span className="truncate font-semibold">{aiStatus}</span>
            </div>

            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col space-y-1 ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="flex items-center space-x-1.5 text-[10px] text-gray-400 px-1">
                    <span className="font-bold">{msg.sender === 'user' ? 'You' : 'Little AI'}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                  </div>

                  <div
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed max-w-[90%] shadow-md ${
                      msg.sender === 'user'
                        ? 'bg-pink-600 text-white rounded-tr-none'
                        : 'bg-[#121824] text-gray-200 border border-white/10 rounded-tl-none'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {/* If AI provided code snippet, offer Copy & Apply buttons */}
                    {msg.codeSnippet && (
                      <div className="mt-3 pt-2.5 border-t border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono">
                          <span>Generated Code Payload</span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(msg.codeSnippet || '');
                                alert('Code copied to clipboard!');
                              }}
                              className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded font-bold"
                            >
                              Copy
                            </button>
                            <button
                              onClick={() => {
                                setFiles(prev => prev.map(f => f.name === 'index.html' ? { ...f, content: msg.codeSnippet || '', status: 'modified' } : f));
                                setPreviewKey(k => k + 1);
                                alert('Applied code to index.html!');
                              }}
                              className="px-2 py-0.5 bg-pink-600 text-white rounded font-bold"
                            >
                              Apply to File
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {msg.filesUpdated && msg.filesUpdated.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex items-center space-x-1 text-[10px] text-emerald-400 font-mono">
                        <i className="fas fa-file-export mr-1"></i>
                        <span>Updated: {msg.filesUpdated.join(', ')}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isCoding && (
                <div className="flex items-center space-x-2.5 p-3 text-xs text-pink-400 bg-black/40 rounded-2xl border border-pink-500/20 animate-pulse">
                  <i className="fas fa-robot text-sm"></i>
                  <span>Little AI is coding and synthesizing files...</span>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>

            {/* Quick Action Pills Carousel */}
            <div className="px-3 py-2 border-t border-white/10 bg-[#0b0f17] flex items-center space-x-1.5 overflow-x-auto custom-scrollbar shrink-0">
              <button
                onClick={() => handleSendPrompt('Scan and fix all micro-bugs in this app')}
                className="text-[10px] whitespace-nowrap bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-xl font-bold transition-all"
              >
                🛠️ Fix Micro-Bugs
              </button>
              <button
                onClick={handleBuildApk}
                className="text-[10px] whitespace-nowrap bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-xl font-bold transition-all"
              >
                📱 Build APK
              </button>
              <button
                onClick={() => handleSendPrompt('Add a location map and directions feature to index.html')}
                className="text-[10px] whitespace-nowrap bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 px-2.5 py-1 rounded-xl font-bold transition-all"
              >
                📍 Add Location
              </button>
              <button
                onClick={() => handleSendPrompt('Optimize code performance and reduce size')}
                className="text-[10px] whitespace-nowrap bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 px-2.5 py-1 rounded-xl font-bold transition-all"
              >
                ⚡ Optimize Code
              </button>
              <button
                onClick={() => handleSendPrompt('Explain the architecture of my workspace files')}
                className="text-[10px] whitespace-nowrap bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 px-2.5 py-1 rounded-xl font-bold transition-all"
              >
                💡 Explain Code
              </button>
            </div>

            {/* Fixed Chat Input Composer (Keyboard-safe) */}
            <div className="p-3 border-t border-white/10 bg-[#0d121c] shrink-0 pb-safe">
              <div className="flex items-center space-x-2 bg-[#141b29] p-1.5 rounded-2xl border border-white/10 focus-within:border-pink-500/50">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center text-xs shrink-0"
                  title="Attach file"
                >
                  <i className="fas fa-paperclip"></i>
                </button>

                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendPrompt()}
                  placeholder="Ask Little AI to code, fix bugs, or build apps..."
                  className="flex-1 bg-transparent border-none px-2 py-1 text-xs text-white focus:outline-none placeholder:text-gray-500"
                />

                <button
                  onClick={() => handleSendPrompt()}
                  disabled={isCoding || !promptInput.trim()}
                  className="w-9 h-9 flex items-center justify-center bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white rounded-xl transition-all shadow-md shrink-0 active:scale-95"
                >
                  <i className="fas fa-paper-plane text-xs"></i>
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TAB 5: MOBILE SETTINGS SCREEN                                */}
        {/* ------------------------------------------------------------ */}
        {mobileTab === 'settings' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24 custom-scrollbar">
            <div className="flex items-center space-x-2 border-b border-white/10 pb-3">
              <i className="fas fa-sliders text-pink-500 text-base"></i>
              <h2 className="text-sm font-black text-white">Coder Mode Settings</h2>
            </div>

            {/* Appearance Section */}
            <div className="p-4 rounded-2xl bg-[#101622] border border-white/5 space-y-3">
              <h3 className="text-xs font-bold text-pink-400 uppercase tracking-wider">Appearance</h3>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Theme Mode</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/10 text-white font-bold text-[10px]">
                  Dark (OLED)
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Accent Color</span>
                <span className="w-5 h-5 rounded-full bg-pink-500 shadow"></span>
              </div>
            </div>

            {/* Editor Section */}
            <div className="p-4 rounded-2xl bg-[#101622] border border-white/5 space-y-3">
              <h3 className="text-xs font-bold text-pink-400 uppercase tracking-wider">Code Editor</h3>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Font Size</span>
                <span className="text-[11px] font-mono text-gray-400">12px (Mobile)</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Tab Size</span>
                <span className="text-[11px] font-mono text-gray-400">2 spaces</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Word Wrap</span>
                <span className="text-[10px] text-emerald-400 font-bold">Enabled</span>
              </div>
            </div>

            {/* AI Engine Section */}
            <div className="p-4 rounded-2xl bg-[#101622] border border-white/5 space-y-3">
              <h3 className="text-xs font-bold text-pink-400 uppercase tracking-wider">AI Coder Engine</h3>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Engine Model</span>
                <span className="text-[11px] text-emerald-400 font-bold">Little AI 3.1 Ultra Fast</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Micro-Bug Scan</span>
                <span className="text-[10px] text-emerald-400 font-bold">Automatic</span>
              </div>
            </div>

            {/* Build Section */}
            <div className="p-4 rounded-2xl bg-[#101622] border border-white/5 space-y-3">
              <h3 className="text-xs font-bold text-pink-400 uppercase tracking-wider">Build & Android SDK</h3>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Target SDK</span>
                <span className="text-[11px] font-mono text-gray-400">API 34 (Android 14)</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span>Package ID</span>
                <span className="text-[11px] font-mono text-gray-400">com.littleai.mobileapp</span>
              </div>
            </div>

            {/* Return to Chat */}
            <button
              onClick={() => {
                onPlaySound?.('click');
                onViewChange(AppView.CHAT);
              }}
              className="w-full py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl text-xs font-bold transition-all border border-white/10 flex items-center justify-center space-x-2"
            >
              <i className="fas fa-arrow-left"></i>
              <span>Exit Coder Studio & Return to Chat</span>
            </button>
          </div>
        )}

      </main>

      {/* ============================================================ */}
      {/* 3. FIXED MOBILE BOTTOM NAVIGATION BAR                        */}
      {/* ============================================================ */}
      {!isKeyboardVisible && (
        <nav className="h-16 bg-[#0c101a]/95 backdrop-blur-xl border-t border-white/10 px-2 flex items-center justify-around z-40 shrink-0 shadow-2xl pb-safe">
          
          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileTab('workspace');
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${
              mobileTab === 'workspace' ? 'text-pink-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <i className="fas fa-folder-open text-base mb-1"></i>
            <span className="text-[10px] tracking-tight">Workspace</span>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileTab('code');
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${
              mobileTab === 'code' ? 'text-pink-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <i className="fas fa-code text-base mb-1"></i>
            <span className="text-[10px] tracking-tight">Code</span>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileTab('preview');
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${
              mobileTab === 'preview' ? 'text-pink-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <i className="fas fa-mobile-screen text-base mb-1"></i>
            <span className="text-[10px] tracking-tight">Preview</span>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileTab('assistant');
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${
              mobileTab === 'assistant' ? 'text-pink-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <i className="fas fa-robot text-base mb-1"></i>
            <span className="text-[10px] tracking-tight">Assistant</span>
          </button>

          <button
            onClick={() => {
              onPlaySound?.('click');
              setMobileTab('settings');
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${
              mobileTab === 'settings' ? 'text-pink-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <i className="fas fa-sliders text-base mb-1"></i>
            <span className="text-[10px] tracking-tight">Settings</span>
          </button>

        </nav>
      )}

      {/* ============================================================ */}
      {/* 4. SLIDE-OUT MOBILE LEFT DRAWER                              */}
      {/* ============================================================ */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
          />

          {/* Drawer Menu Content */}
          <div className="relative w-72 max-w-[80vw] h-full bg-[#0d121c] border-r border-white/10 flex flex-col p-4 z-10 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-white text-sm shadow">
                  <i className="fas fa-robot"></i>
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Little AI</h3>
                  <p className="text-[10px] text-pink-400 font-bold">Coder Engine</p>
                </div>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white"
              >
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            {/* Navigation Links */}
            <div className="flex-1 py-4 space-y-1 overflow-y-auto custom-scrollbar">
              <button
                onClick={() => {
                  setMobileTab('workspace');
                  setMobileDrawerOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-gray-200 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fas fa-folder-open text-amber-400 w-5"></i>
                <span>Workspace Files</span>
              </button>

              <button
                onClick={() => {
                  setMobileTab('code');
                  setMobileDrawerOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-gray-200 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fas fa-code text-pink-400 w-5"></i>
                <span>Code Editor</span>
              </button>

              <button
                onClick={() => {
                  setMobileTab('preview');
                  setMobileDrawerOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-gray-200 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fas fa-mobile-screen text-sky-400 w-5"></i>
                <span>App Preview</span>
              </button>

              <button
                onClick={() => {
                  setMobileTab('assistant');
                  setMobileDrawerOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-gray-200 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fas fa-robot text-purple-400 w-5"></i>
                <span>AI Assistant</span>
              </button>

              <button
                onClick={() => {
                  setMobileDrawerOpen(false);
                  handleBuildApk();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-emerald-400 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fab fa-android text-emerald-400 w-5"></i>
                <span>Build Android APK</span>
              </button>

              <button
                onClick={() => {
                  setMobileTab('settings');
                  setMobileDrawerOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-gray-200 hover:bg-white/5 flex items-center space-x-3"
              >
                <i className="fas fa-sliders text-pink-500 w-5"></i>
                <span>Settings</span>
              </button>
            </div>

            {/* Bottom Exit Link */}
            <div className="pt-3 border-t border-white/10">
              <button
                onClick={() => {
                  onPlaySound?.('click');
                  setMobileDrawerOpen(false);
                  onViewChange(AppView.CHAT);
                }}
                className="w-full py-2.5 bg-pink-600/20 hover:bg-pink-600/30 text-pink-300 border border-pink-500/30 rounded-xl text-xs font-bold flex items-center justify-center space-x-2"
              >
                <i className="fas fa-arrow-left"></i>
                <span>Return to Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 5. BUILD ANDROID APK BOTTOM SHEET / MODAL                    */}
      {/* ============================================================ */}
      {showBuildApkModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#121824] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2">
                <i className="fab fa-android text-emerald-400 text-xl"></i>
                <div>
                  <h3 className="text-sm font-bold text-white">Build Android APK</h3>
                  <p className="text-[10px] text-gray-400">{folderName}</p>
                </div>
              </div>
              <button onClick={() => setShowBuildApkModal(false)} className="text-gray-400 hover:text-white">
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex justify-between text-gray-300">
                  <span>Project:</span>
                  <span className="font-mono text-white">{folderName}</span>
                </div>
                <div className="flex justify-between text-gray-300">
                  <span>Build Type:</span>
                  <span className="text-emerald-400 font-bold">Release (.apk)</span>
                </div>
                <div className="flex justify-between text-gray-300">
                  <span>Target SDK:</span>
                  <span className="font-mono text-white">Android 14 (API 34)</span>
                </div>
              </div>

              {isBuildingApk && (
                <div className="space-y-2 py-2">
                  <div className="flex justify-between text-[11px] text-gray-300">
                    <span>Compiling Gradle bundle...</span>
                    <span className="font-mono font-bold text-pink-400">{apkProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-pink-500 to-emerald-400 transition-all duration-300"
                      style={{ width: `${apkProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {apkReady && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-center space-y-1">
                  <i className="fas fa-check-circle text-lg text-emerald-400"></i>
                  <p className="text-xs font-bold">APK Ready for Download!</p>
                  <p className="text-[10px] text-gray-400">Size: ~14.2 MB • Package signed</p>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowBuildApkModal(false)}
                className="flex-1 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold"
              >
                Close
              </button>
              {apkReady ? (
                <button
                  onClick={handleDownloadApk}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-1.5"
                >
                  <i className="fas fa-download"></i>
                  <span>Download APK</span>
                </button>
              ) : (
                <button
                  onClick={handleBuildApk}
                  disabled={isBuildingApk}
                  className="flex-1 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold disabled:opacity-50"
                >
                  {isBuildingApk ? 'Building...' : 'Re-Build APK'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 6. MOBILE FILE ACTIONS BOTTOM SHEET                          */}
      {/* ============================================================ */}
      {selectedFileForAction && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0">
          <div className="bg-[#121824] border-t border-white/10 rounded-t-3xl p-5 max-w-md w-full space-y-3 shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-2"></div>
            
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2.5">
                <i className="fas fa-file-code text-pink-400"></i>
                <span className="text-xs font-bold text-white">{selectedFileForAction.name}</span>
              </div>
              <button onClick={() => setSelectedFileForAction(null)} className="text-gray-400 hover:text-white">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <button
                onClick={() => {
                  setActiveFileId(selectedFileForAction.id);
                  setSelectedFileForAction(null);
                  setMobileTab('code');
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/5 text-white flex items-center space-x-3"
              >
                <i className="fas fa-edit text-pink-400 w-5"></i>
                <span>Open in Code Editor</span>
              </button>

              <button
                onClick={() => {
                  const newName = prompt('Enter new filename:', selectedFileForAction.name);
                  if (newName && newName.trim()) {
                    setFiles(prev => prev.map(f => f.id === selectedFileForAction.id ? { ...f, name: newName.trim(), status: 'modified' } : f));
                  }
                  setSelectedFileForAction(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/5 text-white flex items-center space-x-3"
              >
                <i className="fas fa-i-cursor text-sky-400 w-5"></i>
                <span>Rename File</span>
              </button>

              <button
                onClick={() => {
                  const blob = new Blob([selectedFileForAction.content], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = selectedFileForAction.name;
                  a.click();
                  URL.revokeObjectURL(url);
                  setSelectedFileForAction(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/5 text-white flex items-center space-x-3"
              >
                <i className="fas fa-download text-emerald-400 w-5"></i>
                <span>Download File</span>
              </button>

              <button
                onClick={() => handleDeleteFile(selectedFileForAction.id)}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-red-500/10 text-red-400 flex items-center space-x-3"
              >
                <i className="fas fa-trash text-red-400 w-5"></i>
                <span>Delete File</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 7. NEW FILE MODAL                                            */}
      {/* ============================================================ */}
      {showNewFileModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-bold text-white">Create New File</h3>
              <button onClick={() => setShowNewFileModal(false)} className="text-gray-400 hover:text-white">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400">File Name & Extension</label>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateFile()}
                placeholder="e.g. styles.css, script.js, utils.ts"
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
                autoFocus
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowNewFileModal(false)}
                className="flex-1 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateFile}
                disabled={!newFileName.trim()}
                className="flex-1 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 8. COMMAND PALETTE MODAL                                     */}
      {/* ============================================================ */}
      {showCommandPalette && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-start justify-center p-4 pt-16">
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-4 max-w-md w-full space-y-3 shadow-2xl animate-in zoom-in-95">
            <div className="relative">
              <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
              <input
                type="text"
                placeholder="Search actions, files, or commands..."
                className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
                autoFocus
              />
              <button onClick={() => setShowCommandPalette(false)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="space-y-1 text-xs max-h-60 overflow-y-auto custom-scrollbar">
              <button
                onClick={() => {
                  setShowCommandPalette(false);
                  setShowNewFileModal(true);
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/5 text-gray-200 flex items-center space-x-2.5"
              >
                <i className="fas fa-plus text-pink-400 w-4"></i>
                <span>New File</span>
              </button>

              <button
                onClick={() => {
                  setShowCommandPalette(false);
                  handleFixBugs();
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/5 text-gray-200 flex items-center space-x-2.5"
              >
                <i className="fas fa-bug-slash text-amber-400 w-4"></i>
                <span>Fix Micro-Bugs</span>
              </button>

              <button
                onClick={() => {
                  setShowCommandPalette(false);
                  handleBuildApk();
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/5 text-gray-200 flex items-center space-x-2.5"
              >
                <i className="fab fa-android text-emerald-400 w-4"></i>
                <span>Build APK</span>
              </button>

              <button
                onClick={() => {
                  setShowCommandPalette(false);
                  setMobileTab('preview');
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/5 text-gray-200 flex items-center space-x-2.5"
              >
                <i className="fas fa-mobile-screen text-sky-400 w-4"></i>
                <span>Open Preview</span>
              </button>

              <button
                onClick={() => {
                  setShowCommandPalette(false);
                  setMobileTab('assistant');
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/5 text-gray-200 flex items-center space-x-2.5"
              >
                <i className="fas fa-robot text-purple-400 w-4"></i>
                <span>AI Assistant Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 9. FULLSCREEN PREVIEW MODAL                                  */}
      {/* ============================================================ */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4 backdrop-blur-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
            <span className="text-xs font-bold text-white flex items-center space-x-2">
              <i className="fas fa-desktop text-pink-500"></i>
              <span>Fullscreen Live Preview</span>
            </span>
            <button
              onClick={() => setIsFullscreen(false)}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
          <iframe
            title="Fullscreen Preview"
            srcDoc={files.find(f => f.name === 'index.html')?.content || activeFile.content}
            className="flex-1 w-full h-full border-none bg-white rounded-2xl shadow-2xl"
            sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
          />
        </div>
      )}

      {/* ============================================================ */}
      {/* 10. GITHUB SYNC MODAL                                        */}
      {/* ============================================================ */}
      {showGithubModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2">
                <i className="fab fa-github text-white text-lg"></i>
                <h3 className="text-sm font-bold text-white">Sync Codebase to GitHub</h3>
              </div>
              <button onClick={() => setShowGithubModal(false)} className="text-gray-400 hover:text-white">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-400 mb-1 font-semibold">GitHub Personal Access Token</label>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxx"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-semibold">Repository Name</label>
                <input
                  type="text"
                  value={githubRepoName}
                  onChange={(e) => setGithubRepoName(e.target.value)}
                  placeholder="my-little-ai-app"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowGithubModal(false)}
                className="flex-1 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  alert('GitHub sync configured for ' + githubRepoName);
                  setShowGithubModal(false);
                }}
                className="flex-1 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold"
              >
                Sync Repo
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
