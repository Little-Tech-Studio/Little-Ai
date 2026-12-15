import React, { useState, useRef, useEffect } from 'react';
import { generateCodeWithGemini, runVCodeCopilot } from '../services/geminiService';
import { saveToVault, getFromVault } from '../services/storageService';
import { AppView } from '../types';
import { DeployModal } from '../components/DeployModal';

const LANGUAGES = [
  'Auto-Detect', 'HTML/JS/CSS', 'TypeScript', 'Python', 'React (JSX)', 'Rust', 'Go', 'C++', 'Java', 'SQL', 'Bash'
];

interface SavedCode {
  id: string;
  lang: string;
  code: string;
  prompt: string;
  timestamp: number;
}

interface CodeViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  settings?: any;
}

const TEMPLATES = {
  dashboard: {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Modern Little Ai Portal</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="stylesheet" href="style.css">
</head>
<body class="bg-slate-950 text-slate-100 flex items-center justify-center min-h-screen relative overflow-hidden p-4">
    <div id="particle-container" class="absolute inset-0 pointer-events-none opacity-30"></div>
    
    <div class="z-10 w-full max-w-sm mx-auto p-6 bg-slate-900/60 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] shadow-2xl relative overflow-hidden text-center space-y-6">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 animate-pulse"></div>
        
        <div class="relative w-20 h-20 mx-auto bg-gradient-to-tr from-pink-500 to-indigo-500 rounded-3xl flex items-center justify-center text-white text-3xl shadow-xl animate-bounce">
            <i class="fas fa-microchip"></i>
        </div>

        <div class="space-y-2">
            <h1 class="text-3xl font-black uppercase tracking-tight text-white bg-clip-text text-transparent bg-gradient-to-r from-pink-400 to-indigo-400">Little Ai Hub</h1>
            <p class="text-xs text-slate-400 font-medium">Interactive Sandbox v1.0</p>
        </div>

        <div class="p-4 bg-slate-950/40 rounded-2xl border border-white/5 space-y-3">
            <div class="flex justify-between items-center text-xs">
                <span class="text-slate-500">System Core</span>
                <span id="system-status" class="text-emerald-400 font-bold uppercase animate-pulse">online</span>
            </div>
            <div id="counter-display" class="text-3xl font-bold text-white transition-all py-1">0</div>
        </div>

        <div class="space-y-3">
            <button id="click-btn" class="w-full bg-indigo-600 hover:bg-indigo-500 hover:shadow-indigo-500/30 text-white font-bold py-4 rounded-2xl transition-all shadow-lg text-sm flex items-center justify-center space-x-2">
                <i class="fas fa-plus"></i> <span>Increment Core</span>
            </button>
            <button id="theme-btn" class="w-full bg-white/5 hover:bg-white/10 text-slate-300 font-semibold py-3 rounded-2xl transition-all text-xs border border-white/5">
                Toggle Atmosphere
            </button>
        </div>
    </div>
    
    <script src="script.js"></script>
</body>
</html>`,
    'script.js': `// Interactive scripts for Little Ai Hub
let count = 0;
const counterDisplay = document.getElementById('counter-display');
const clickBtn = document.getElementById('click-btn');
const themeBtn = document.getElementById('theme-btn');
const systemStatus = document.getElementById('system-status');

if (clickBtn && counterDisplay) {
    clickBtn.addEventListener('click', () => {
        count++;
        counterDisplay.textContent = count;
        
        // Bounce effect
        counterDisplay.style.transform = 'scale(1.2) rotate(3deg)';
        setTimeout(() => {
            counterDisplay.style.transform = 'scale(1) rotate(0deg)';
        }, 150);

        if (count >= 10) {
            systemStatus.textContent = "boosted";
            systemStatus.className = "text-pink-400 font-bold uppercase animate-pulse";
        }
    });
}

if (themeBtn) {
    themeBtn.addEventListener('click', () => {
        const bgVal = document.body.className;
        if (bgVal.includes('slate-950')) {
            document.body.className = "bg-rose-950 text-rose-100 flex items-center justify-center min-h-screen relative overflow-hidden p-4 transition-all duration-700";
        } else if (bgVal.includes('rose-950')) {
            document.body.className = "bg-violet-950 text-violet-100 flex items-center justify-center min-h-screen relative overflow-hidden p-4 transition-all duration-700";
        } else {
            document.body.className = "bg-slate-950 text-slate-100 flex items-center justify-center min-h-screen relative overflow-hidden p-4 transition-all duration-700";
        }
    });
}

// Sparkle particle simulator
function createSparkle() {
    const container = document.getElementById('particle-container');
    if (!container) return;
    const sparkle = document.createElement('div');
    sparkle.style.position = 'absolute';
    const size = Math.random() * 8 + 4 + 'px';
    sparkle.style.width = size;
    sparkle.style.height = size;
    sparkle.style.borderRadius = '50%';
    sparkle.style.left = Math.random() * 100 + 'vw';
    sparkle.style.top = Math.random() * 100 + 'vh';
    sparkle.style.backgroundColor = 'rgba(236, 72, 153, 0.3)';
    sparkle.style.filter = 'blur(1px)';
    sparkle.style.transition = 'all 4s linear';
    container.appendChild(sparkle);
    setTimeout(() => sparkle.remove(), 6000);
}
setInterval(createSparkle, 900);
for(let i=0; i<8; i++) createSparkle();`,
    'style.css': `/* Custom VCode Sandbox Styling overrides */
body {
    transition: background-color 0.8s ease-in-out, color 0.8s ease;
}

#counter-display {
    transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.custom-card-active {
    box-shadow: 0 10px 30px rgba(99, 102, 241, 0.3);
}`
  },
  todo: {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sleek Task Flow</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="stylesheet" href="style.css">
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen p-4">
    <div class="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-6">
        <div class="flex items-center justify-between">
            <h1 class="text-2xl font-black uppercase tracking-tight text-white"><i class="fas fa-check-double text-purple-500 mr-2"></i>Tasks</h1>
            <span id="task-count" class="text-xs bg-purple-500/10 text-purple-400 font-bold px-3 py-1 rounded-full border border-purple-500/20">0 / 0</span>
        </div>

        <div class="flex space-x-2">
            <input id="new-todo" type="text" placeholder="Add a vital Little Ai link..." class="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500 text-white" />
            <button id="add-btn" class="bg-purple-600 hover:bg-purple-500 hover:shadow-purple-600/20 text-white font-bold px-4 py-3 rounded-xl transition-all"><i class="fas fa-plus"></i></button>
        </div>

        <div id="todo-list" class="space-y-3 max-h-72 overflow-y-auto pr-1">
            <!-- Dynamic Todos -->
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>`,
    'script.js': `const todoInput = document.getElementById('new-todo');
const addBtn = document.getElementById('add-btn');
const todoList = document.getElementById('todo-list');
const taskCount = document.getElementById('task-count');

let list = [
  { id: 1, text: 'Calibrate Little Ai array frequencies', done: false },
  { id: 2, text: 'Establish stable quantum feedback loop', done: true }
];

function render() {
  todoList.innerHTML = '';
  list.forEach(item => {
    const card = document.createElement('div');
    card.className = \`flex items-center justify-between p-4 bg-zinc-950/50 border border-zinc-800/60 rounded-2xl transition-all \${item.done ? 'opacity-50' : ''}\`;
    
    card.innerHTML = \`
      <div class="flex items-center space-x-3">
        <button onclick="toggleTodo(\${item.id})" class="w-5 h-5 rounded-md border border-zinc-700 flex items-center justify-center text-[10px] transition-all \${item.done ? 'bg-purple-600 border-purple-500 text-white' : 'hover:border-purple-500'}">
          \${item.done ? '<i class="fas fa-check"></i>' : ''}
        </button>
        <span class="text-xs font-medium \${item.done ? 'line-through text-zinc-500' : 'text-zinc-200'}" style="text-decoration-color: rgba(168, 85, 247, 0.5)">\${item.text}</span>
      </div>
      <button onclick="deleteTodo(\${item.id})" class="text-zinc-600 hover:text-red-400 transition-colors text-xs p-1"><i class="far fa-trash-alt"></i></button>
    \`;
    todoList.appendChild(card);
  });
  
  const doneCount = list.filter(t => t.done).length;
  taskCount.textContent = \`\${doneCount} / \${list.length}\`;
}

window.toggleTodo = function(id) {
  list = list.map(t => t.id === id ? { ...t, done: !t.done } : t);
  render();
};

window.deleteTodo = function(id) {
  list = list.filter(t => t.id !== id);
  render();
};

if (addBtn && todoInput) {
  addBtn.addEventListener('click', () => {
    const text = todoInput.value.trim();
    if (!text) return;
    list.unshift({ id: Date.now(), text, done: false });
    todoInput.value = '';
    render();
  });
  
  todoInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      addBtn.click();
    }
  });
}

render();`,
    'style.css': `/* Todo specific CSS updates */
#todo-list::-webkit-scrollbar {
  width: 4px;
}
#todo-list::-webkit-scrollbar-thumb {
  background: rgba(168, 85, 247, 0.2);
  border-radius: 10px;
}`
  }
};

const CodeView: React.FC<CodeViewProps> = ({ onViewChange, onPlaySound, settings }) => {
  // Navigation states
  const [viewMode, setViewMode] = useState<'vcode' | 'original'>('vcode');
  
  // ORIGINAL COMPILER STATE
  const [prompt, setPrompt] = useState('');
  const [selectedLang, setSelectedLang] = useState('HTML/JS/CSS');
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<SavedCode[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [showDeployModal, setShowDeployModal] = useState(false);

  // VCODE WORKSPACE STATE
  const [files, setFiles] = useState<{ [key: string]: string }>(() => {
    const saved = localStorage.getItem('vcode_workspace');
    if (saved) {
      try { return JSON.parse(saved); } catch(e) {}
    }
    return TEMPLATES.dashboard;
  });
  const [activeFile, setActiveFile] = useState<string>('index.html');
  const [activeSidebarTab, setActiveSidebarTab] = useState<'explorer' | 'copilot' | 'templates'>('explorer');
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotLogs, setCopilotLogs] = useState<Array<{ sender: 'user' | 'vcode', text: string }>>([
    { sender: 'vcode', text: 'VCode AI Dev Copilot online. Type instructions in English, Urdu or Roman Urdu to edit your codebase dynamically!' }
  ]);
  const [vcodeTerminalLogs, setVcodeTerminalLogs] = useState<string[]>([
    'VCode dev server initiated on http://localhost:8080',
    'Tailwind JIT engine waiting for modifications...',
    'Active files loaded: index.html, script.js, style.css ',
    'Type "help" to see available terminal actions.'
  ]);
  const [runKey, setRunKey] = useState(0);
  const [terminalInput, setTerminalInput] = useState('');
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [vcodeTerminalLogs]);

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = terminalInput.trim();
    if (!cmd) return;

    onPlaySound?.('click');
    setVcodeTerminalLogs(prev => [...prev, `$ ${cmd}`]);
    setTerminalInput('');

    // Parse command
    const parts = cmd.split(' ');
    const baseCmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    switch (baseCmd) {
      case 'help': {
        setVcodeTerminalLogs(prev => [
          ...prev,
          `Available signals & utilities:\n` +
          `  help                 Show list of active console hooks\n` +
          `  ls                   List virtual workspace index files\n` +
          `  cat [filename]       Print raw file contents to the matrix stream\n` +
          `  npm install          Simulate package installation with progress indicator\n` +
          `  git status           Log structural changes of sandbox index\n` +
          `  git log              Trace mock commit parameters of development\n` +
          `  node --version       Log active compiler core identifier\n` +
          `  npm run build        Run modular bundle pack compilation\n` +
          `  neofetch             Simulate hardware Little Ai specs overview\n` +
          `  clear                Flush all buffer indicators`
        ]);
        break;
      }
      case 'clear':
      case 'cls': {
        setVcodeTerminalLogs([]);
        break;
      }
      case 'ls':
      case 'dir': {
        const fileNames = Object.keys(files).join('    ');
        setVcodeTerminalLogs(prev => [
          ...prev,
          `Directory of /sandbox:\n  ${fileNames}    package.json`
        ]);
        break;
      }
      case 'cat': {
        if (!arg) {
          setVcodeTerminalLogs(prev => [...prev, `usage: cat [filename]`]);
        } else {
          const target = arg.trim();
          if (files[target] !== undefined) {
            setVcodeTerminalLogs(prev => [...prev, files[target]]);
          } else if (target === 'package.json') {
            setVcodeTerminalLogs(prev => [
              ...prev,
              `{\n  "name": "little-studio-sandbox",\n  "version": "1.0.0",\n  "private": true,\n  "dependencies": {\n    "tailwindcss": "^4.0.0"\n  }\n}`
            ]);
          } else {
            setVcodeTerminalLogs(prev => [...prev, `cat: ${target}: No such file or directory`]);
          }
        }
        break;
      }
      case 'node': {
        if (arg === '--version' || arg === '-v') {
          setVcodeTerminalLogs(prev => [...prev, `v20.11.0`]);
        } else {
          setVcodeTerminalLogs(prev => [...prev, `Usage: node --version or node -v to query execution version`]);
        }
        break;
      }
      case 'npm': {
        if (arg === '--version' || arg === '-v') {
          setVcodeTerminalLogs(prev => [...prev, `v10.2.4`]);
        } else if (arg.startsWith('install') || arg.startsWith('i')) {
          const pkg = arg.replace(/^install\s*/, '').replace(/^i\s*/, '').trim();
          const targetPkg = pkg || 'dependencies';
          
          setVcodeTerminalLogs(prev => [
            ...prev,
            `[1/4] Resolving packages...`,
          ]);

          // Stagger package installation progress for beautiful visuals!
          setTimeout(() => {
            setVcodeTerminalLogs(prev => [
              ...prev,
              `[2/4] Fetching remote payloads from https://registry.npmjs.org/${targetPkg}...`,
            ]);
          }, 600);

          setTimeout(() => {
            setVcodeTerminalLogs(prev => [
              ...prev,
              `[3/4] Linking package structures...`,
            ]);
          }, 1200);

          setTimeout(() => {
            setVcodeTerminalLogs(prev => [
              ...prev,
              `[4/4] Finalizing tree configurations...\n` +
              `+ ${targetPkg}@latest\n` +
              `Success: Added 1 package and audited 56 modules in 1.83s`
            ]);
          }, 1800);
        } else if (arg === 'run build') {
          handleCompileWorkspace();
        } else {
          setVcodeTerminalLogs(prev => [...prev, `Usage: npm install, npm --version, or npm run build`]);
        }
        break;
      }
      case 'git': {
        if (arg === 'status') {
          const modified = Object.keys(files).filter(k => files[k] !== TEMPLATES.dashboard[k as keyof typeof TEMPLATES.dashboard] && files[k] !== TEMPLATES.todo[k as keyof typeof TEMPLATES.todo]);
          if (modified.length === 0) {
            setVcodeTerminalLogs(prev => [
              ...prev,
              `On branch main\nYour branch is up to date with 'origin/main'.\n\nnothing to commit, working tree clean`
            ]);
          } else {
            const listMod = modified.map(f => `\tmodified:   ${f}`).join('\n');
            setVcodeTerminalLogs(prev => [
              ...prev,
              `On branch main\nYour branch is up to date with 'origin/main'.\n\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)\n\n${listMod}\n\nno changes added to commit (use "git add" and/or "git commit -a")`
            ]);
          }
        } else if (arg === 'log') {
          setVcodeTerminalLogs(prev => [
            ...prev,
            `commit 4fb38eacc1298d02 (HEAD -> main)\nAuthor: Little Coder <coder@little.io>\nDate:   ${new Date().toUTCString()}\n\n    feat: implemented functional terminal with beautiful mock controls\n\ncommit 18bdf408ef9120bc\nAuthor: System Init <init@vcode.dev>\nDate:   Wed May 20 18:00:00 2026\n\n    initial commit: setup setup sandbox environment`
          ]);
        } else {
          setVcodeTerminalLogs(prev => [...prev, `Usage: git status, or git log to inspect repository states`]);
        }
        break;
      }
      case 'neofetch': {
        setVcodeTerminalLogs(prev => [
          ...prev,
          `               ,ggg,          LITTLE STUDIO v1.2.0\n` +
          `              d8""P8i         --------------------\n` +
          `    ,gg,      dP   Yb         OS: WebKernel Sandbox v86\n` +
          `   d8"Yb      db              Host: Cloud Container Ingress\n` +
          `  dP   Yb     db              Kernel: React-${React.version || '18.x'}\n` +
          ` dP     Yb    db              Uptime: ${Math.floor(performance.now() / 1000)}s\n` +
          ` dP"""""""Yb  Yb,    ,P       Shell: custom_js_shell v0.9\n` +
          ` dP       Yb   "Y8888P"        Resolution: 1024x768 (Virtual IFrame)\n` +
          `                               CPU: Intel(R) Xeon(R) @ 2.8GHz\n` +
          `                               Memory: 1024MB / 4096MB\n` +
          `                               GPU: WebGL 2.0 (DirectX Shader)`
        ]);
        break;
      }
      case 'uptime': {
        const uptimeSeconds = Math.floor(performance.now() / 1000);
        const sec = uptimeSeconds % 60;
        const min = Math.floor(uptimeSeconds / 60) % 60;
        setVcodeTerminalLogs(prev => [...prev, `up ${min}m ${sec}s, load average: 0.08, 0.03, 0.01`]);
        break;
      }
      case 'whoami': {
        setVcodeTerminalLogs(prev => [...prev, `little_developer`]);
        break;
      }
      case 'date': {
        setVcodeTerminalLogs(prev => [...prev, new Date().toString()]);
        break;
      }
      default: {
        setVcodeTerminalLogs(prev => [...prev, `sh: command not found: ${baseCmd}. Type 'help' for support.`]);
        break;
      }
    }
  };

  useEffect(() => {
    const loadData = async () => {
      const saved = await getFromVault('little_ai_code_repo');
      if (saved) setHistory(saved);
    };
    loadData();
  }, []);

  useEffect(() => {
    localStorage.setItem('vcode_workspace', JSON.stringify(files));
  }, [files]);

  // ORIGINAL GENERATION SYSTEM
  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    onPlaySound?.('click');
    setLoading(true);
    setCode(null);
    setShowPreview(false);

    try {
      const result = await generateCodeWithGemini(prompt, selectedLang);
      setCode(result);
      const newEntry: SavedCode = { id: Date.now().toString(), lang: selectedLang, code: result, prompt, timestamp: Date.now() };
      setHistory([newEntry, ...history].slice(0, 30));
      await saveToVault('little_ai_code_repo', [newEntry, ...history]);
    } catch (e) {
      console.error(e);
      alert("Code synthesis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (code) {
      onPlaySound?.('scroll');
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadOriginal = () => {
    if (!code) return;
    onPlaySound?.('outside');
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `little-ai-code-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // VCODE INTEGRATED SYSTEMS
  const handleCompileWorkspace = () => {
    onPlaySound?.('click');
    setRunKey(prev => prev + 1);
    setVcodeTerminalLogs(prev => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] Recompiling module structures...`,
      `[${new Date().toLocaleTimeString()}] Bundling style.css rules...`,
      `[${new Date().toLocaleTimeString()}] Injected interactive listener hooks. Run complete.`
    ]);
  };

  const handleFileChange = (content: string) => {
    setFiles(prev => ({
      ...prev,
      [activeFile]: content
    }));
  };

  const handleSelectTemplate = (templateName: 'dashboard' | 'todo') => {
    onPlaySound?.('click');
    setFiles(TEMPLATES[templateName]);
    setActiveFile('index.html');
    setVcodeTerminalLogs(prev => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] Loaded template '${templateName}' successfully.`
    ]);
    setRunKey(prev => prev + 1);
  };

  const handleExportWorkspace = () => {
    onPlaySound?.('outside');
    const compiled = getCompiledSrcDoc();
    const blob = new Blob([compiled], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `little-ai-vcode-export-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAskCopilot = async () => {
    if (!copilotPrompt.trim() || copilotLoading) return;
    onPlaySound?.('click');
    setCopilotLoading(true);
    const currentPrompt = copilotPrompt;
    setCopilotLogs(prev => [...prev, { sender: 'user', text: currentPrompt }]);
    setCopilotPrompt('');

    try {
      const updatedFiles = await runVCodeCopilot(files, currentPrompt);
      if (updatedFiles && (updatedFiles['index.html'] || updatedFiles['script.js'] || updatedFiles['style.css'])) {
        setFiles({
          'index.html': updatedFiles['index.html'] || files['index.html'],
          'script.js': updatedFiles['script.js'] || files['script.js'],
          'style.css': updatedFiles['style.css'] || files['style.css']
        });
        setCopilotLogs(prev => [...prev, { sender: 'vcode', text: 'I have updated the workspace files! Check out the updated code and click RUN to preview!' }]);
        setVcodeTerminalLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Copilot successfully modified workspace assets.`,
          `[${new Date().toLocaleTimeString()}] File synchronization complete.`
        ]);
        setRunKey(prev => prev + 1);
      } else {
        setCopilotLogs(prev => [...prev, { sender: 'vcode', text: 'No modifications were returned. Please try rephrasing your request.' }]);
      }
    } catch (e: any) {
      console.error(e);
      setCopilotLogs(prev => [...prev, { sender: 'vcode', text: `Synthesis Error: ${e.message || 'Check terminal logs'}` }]);
    } finally {
      setCopilotLoading(false);
    }
  };

  const getCompiledSrcDoc = () => {
    let html = files['index.html'] || '';
    
    // Inject Custom CSS
    const stylesheetValue = `<style>${files['style.css'] || ''}</style>`;
    if (html.includes('<link rel="stylesheet" href="style.css">')) {
      html = html.replace('<link rel="stylesheet" href="style.css">', stylesheetValue);
    } else if (html.includes('</head>')) {
      html = html.replace('</head>', `${stylesheetValue}\n</head>`);
    }

    // Inject Custom Script
    const jsValue = `<script>${files['script.js'] || ''}</script>`;
    if (html.includes('<script src="script.js"></script>')) {
      html = html.replace('<script src="script.js"></script>', jsValue);
    } else if (html.includes('</body>')) {
      html = html.replace('</body>', `${jsValue}\n</body>`);
    }

    return html;
  };

  return (
    <div className="h-full w-full bg-transparent overflow-y-auto custom-scrollbar p-3 md:p-8 font-sans relative">
      <div className="max-w-7xl mx-auto space-y-6 pb-20 px-2 sm:px-4">
        {/* Toggle Head Space */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 border-b border-white/10 pt-2">
          <div className="flex items-center space-x-3 text-center sm:text-left">
            <button 
              onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white transition-all backdrop-blur-xl group"
              title="Back to Chat"
            >
              <i className="fas fa-chevron-left text-[10px] group-hover:-translate-x-0.5 transition-transform"></i>
              <span className="text-xs font-bold">Back</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
                <i className="fas fa-laptop-code text-indigo-400"></i>
                <span>Little AI Code Master v2.6</span>
              </h1>
              <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">
                {viewMode === 'vcode' ? 'Logical Code Creation & Multi-file IDE' : 'Instant AI Code Synthesis Engine'}
              </p>
            </div>
          </div>

          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1 backdrop-blur-3xl">
            <button 
              onClick={() => { onPlaySound?.('click'); setViewMode('vcode'); }}
              className={`px-3 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-bold uppercase tracking-wider transition-all ${viewMode === 'vcode' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
            >
              <i className="fas fa-network-wired mr-1.5"></i>VCode IDE
            </button>
            <button 
              onClick={() => { onPlaySound?.('click'); setViewMode('original'); }}
              className={`px-3 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-bold uppercase tracking-wider transition-all ${viewMode === 'original' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
            >
              <i className="fas fa-atom mr-1.5"></i>Single Compiler
            </button>
          </div>
        </div>

        {/* ==================== VCODE INTERACTIVE IDE MODE ==================== */}
        {viewMode === 'vcode' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-500">
            {/* LEFT COLUMN: ACTIVITY & TOOLBAR CONTROLS (GRID SPAN 4) */}
            <div className="lg:col-span-4 flex flex-col space-y-5">
              
              {/* VS CODE WORKSPACE CONTAINER */}
              <div className="bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-2xl overflow-hidden flex flex-col h-[580px]">
                
                {/* Visual Top TitleBar */}
                <div className="bg-white/[0.03] backdrop-blur-xl px-6 py-4 border-b border-white/15 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500/80"></span>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 ml-2">vcode_workspace</span>
                  </div>
                  <div className="flex items-center space-x-3 text-slate-500 text-xs">
                    <button title="Run Simulator" onClick={handleCompileWorkspace} className="hover:text-emerald-400 transition-colors"><i className="fas fa-play text-emerald-500"></i></button>
                    <button title="Export Project" onClick={handleExportWorkspace} className="hover:text-blue-400 transition-colors"><i className="fas fa-download"></i></button>
                  </div>
                </div>

                {/* Main Sidebar Interface with Active Section Tabs */}
                <div className="flex-1 flex min-h-0">
                  
                  {/* Left Icon Activity bar */}
                  <div className="w-14 bg-black/20 backdrop-blur-xl border-r border-white/5 flex flex-col items-center py-4 space-y-6 text-slate-500">
                    <button 
                      onClick={() => { onPlaySound?.('click'); setActiveSidebarTab('explorer'); }} 
                      className={`p-2.5 rounded-xl transition-all ${activeSidebarTab === 'explorer' ? 'bg-white/5 border border-white/10 text-blue-500' : 'hover:text-white'}`}
                      title="File Explorer"
                    >
                      <i className="far fa-folder-closed text-sm"></i>
                    </button>
                    <button 
                      onClick={() => { onPlaySound?.('click'); setActiveSidebarTab('copilot'); }} 
                      className={`p-2.5 rounded-xl transition-all relative ${activeSidebarTab === 'copilot' ? 'bg-white/5 border border-white/10 text-pink-500' : 'hover:text-white'}`}
                      title="AI Dev Copilot"
                    >
                      <i className="fas fa-robot text-sm"></i>
                      {copilotLoading && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pink-500 animate-ping"></span>}
                    </button>
                    <button 
                      onClick={() => { onPlaySound?.('click'); setActiveSidebarTab('templates'); }} 
                      className={`p-2.5 rounded-xl transition-all ${activeSidebarTab === 'templates' ? 'bg-white/5 border border-white/10 text-yellow-500' : 'hover:text-white'}`}
                      title="Workspace Templates"
                    >
                      <i className="fas fa-wand-magic-sparkles text-sm"></i>
                    </button>
                  </div>

                  {/* Right side content layout depends on Tab selection */}
                  <div className="flex-1 bg-transparent p-5 overflow-y-auto custom-scrollbar">
                    
                    {/* EXPLORER VIEW */}
                    {activeSidebarTab === 'explorer' && (
                      <div className="space-y-4 animate-in fade-in duration-300">
                        <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase text-slate-500 tracking-wider">PROJECT FILES</p>
                          <p className="text-[9px] text-slate-600 font-medium">Virtual simulation directory</p>
                        </div>
                        
                        <div className="space-y-2 pt-2">
                          {Object.keys(files).map((fileName) => {
                            const isSelected = activeFile === fileName;
                            const isHtml = fileName.endsWith('html');
                            const isJs = fileName.endsWith('js');
                            const isCss = fileName.endsWith('css');
                            let iconColor = "text-orange-500";
                            if (isJs) iconColor = "text-yellow-400";
                            if (isCss) iconColor = "text-cyan-400";
                            
                            return (
                              <button
                                key={fileName}
                                onClick={() => { onPlaySound?.('click'); setActiveFile(fileName); }}
                                className={`w-full text-left px-4 py-3 rounded-xl border transition-all text-xs flex items-center justify-between ${isSelected ? 'bg-blue-600/10 border-blue-500/25 text-white font-bold' : 'bg-white/[0.04] border-white/5 hover:border-white/15 text-slate-400'}`}
                              >
                                <div className="flex items-center space-x-3">
                                  <i className={`fab ${isHtml ? 'fa-html5' : isJs ? 'fa-js' : 'fa-css3-alt'} ${iconColor} text-sm`}></i>
                                  <span>{fileName}</span>
                                </div>
                                <span className="text-[9px] text-zinc-600 font-mono">{(files[fileName] || '').length}b</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* AI COPILOT VOICE & TEXT CHAT */}
                    {activeSidebarTab === 'copilot' && (
                      <div className="flex flex-col h-full animate-in fade-in duration-300">
                        <div className="space-y-1 mb-3">
                          <div className="flex items-center space-x-2 text-pink-500">
                            <i className="fas fa-brain text-xs"></i>
                            <span className="text-[10px] font-black uppercase tracking-wider">LITTLE AI COPILOT</span>
                          </div>
                          <p className="text-[9px] text-slate-600">Give directives in Urdu/English representing code modification</p>
                        </div>

                        {/* Logs section */}
                        <div className="flex-1 overflow-y-auto space-y-3 bg-black/20 backdrop-blur-xl border border-white/5 rounded-2xl p-3 max-h-[300px] custom-scrollbar text-[11px] leading-relaxed">
                          {copilotLogs.map((log, index) => (
                            <div key={index} className={`p-2.5 rounded-xl ${log.sender === 'user' ? 'bg-blue-600/10 border border-blue-500/20 text-blue-200 text-left' : 'bg-pink-600/10 border border-pink-500/20 text-pink-200 text-left'}`}>
                              <span className="font-extrabold block text-[9px] uppercase tracking-wider mb-0.5">{log.sender === 'user' ? 'User' : 'VCode AI'}</span>
                              <p className="font-mono">{log.text}</p>
                            </div>
                          ))}
                          {copilotLoading && (
                            <div className="p-2.5 rounded-xl bg-pink-600/10 border border-pink-500/20 text-pink-200 flex items-center space-x-2">
                              <i className="fas fa-spinner fa-spin text-[10px]"></i>
                              <span className="text-[10px] uppercase font-bold tracking-widest animate-pulse">Analyzing matrix...</span>
                            </div>
                          )}
                        </div>

                        {/* Input tools */}
                        <div className="mt-3 space-y-2">
                          <textarea
                            value={copilotPrompt}
                            onChange={(e) => setCopilotPrompt(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleAskCopilot();
                              }
                            }}
                            placeholder="e.g., background transparent kardo and header ka button rose kardo"
                            className="w-full bg-white/[0.04] border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-pink-500/60 font-mono h-16 resize-none"
                          />
                          <button
                            onClick={handleAskCopilot}
                            disabled={copilotLoading || !copilotPrompt.trim()}
                            className="w-full bg-pink-600 hover:bg-pink-500 disabled:bg-zinc-800 disabled:text-zinc-600 border border-pink-500/20 text-white font-extrabold text-[10px] py-3 rounded-xl transition-all uppercase tracking-widest active:scale-95 flex items-center justify-center space-x-2"
                          >
                            <i className="fas fa-wand-magic-sparkles"></i>
                            <span>Modify Workspace</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TEMPLATES DIRECTORY */}
                    {activeSidebarTab === 'templates' && (
                      <div className="space-y-4 animate-in fade-in duration-300">
                        <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase text-slate-500 tracking-wider">PROJECT TEMPLATES</p>
                          <p className="text-[9px] text-slate-600">Quick-start layout frameworks</p>
                        </div>

                        <div className="space-y-3 pt-2">
                          <div 
                            onClick={() => handleSelectTemplate('dashboard')}
                            className="p-4 bg-white/[0.04] border border-white/5 rounded-2xl cursor-pointer hover:border-yellow-500/30 hover:bg-white/[0.08] transition-all group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white group-hover:text-yellow-400 transition-colors">Little Ai Hub Dashboard</span>
                              <span className="text-[8px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full border border-yellow-500/20">Demo</span>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2">Responsive interactive analytics mockup with count registers and customizable views.</p>
                          </div>

                          <div 
                            onClick={() => handleSelectTemplate('todo')}
                            className="p-4 bg-white/[0.04] border border-white/5 rounded-2xl cursor-pointer hover:border-purple-500/30 hover:bg-white/[0.08] transition-all group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white group-hover:text-purple-400 transition-colors">TaskFlow Sandbox</span>
                              <span className="text-[8px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full border border-purple-500/20">App</span>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2">Functional todo application illustrating dynamic JS array insertions and deletes with style overrides.</p>
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>

                {/* Simulated build console footer info */}
                <div className="bg-black/20 p-3 px-5 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-500 uppercase tracking-widest font-mono">
                  <span>Server: online</span>
                  <span className="text-emerald-500 animate-pulse">port 8080</span>
                </div>
              </div>

              {/* PROJECT TERMINAL LOGS FRAME */}
              <div className="bg-black/85 border border-white/10 rounded-2xl p-5 shadow-inner grow relative overflow-hidden h-[240px] flex flex-col">
                <div className="text-[9px] font-mono text-blue-500 uppercase tracking-wider border-b border-white/5 pb-2 mb-2 flex items-center justify-between shrink-0">
                  <span><i className="fas fa-terminal text-blue-400 mr-2"></i>Virtual compiler_console</span>
                  <button onClick={() => setVcodeTerminalLogs(['Console trace cleared...'])} className="text-[8px] hover:text-white uppercase">Clear</button>
                </div>
                <div className="flex-1 overflow-y-auto font-mono text-[10px] text-zinc-300 space-y-1.5 pr-1 custom-scrollbar">
                  {vcodeTerminalLogs.map((log, i) => {
                    if (log.startsWith('$ ')) {
                      return (
                        <div key={i} className="text-blue-400 font-semibold mt-1">
                          <span className="text-emerald-500">vcode $</span> {log.slice(2)}
                        </div>
                      );
                    }
                    return (
                      <pre key={i} className="text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                        {log}
                      </pre>
                    );
                  })}
                  <div ref={terminalEndRef} />
                </div>
                <form onSubmit={handleTerminalSubmit} className="mt-2 pt-2 border-t border-white/5 flex items-center text-[10px] font-mono text-zinc-300 shrink-0">
                  <span className="text-emerald-500 mr-2 shrink-0">vcode $</span>
                  <input
                    type="text"
                    value={terminalInput}
                    onChange={(e) => setTerminalInput(e.target.value)}
                    placeholder="Type command (e.g., npm install, git status, help)..."
                    className="flex-1 bg-transparent border-none outline-none text-white placeholder-zinc-700 font-mono text-[10px] focus:ring-0 p-0"
                  />
                </form>
              </div>

            </div>

            {/* RIGHT COLUMN: CODE EDITOR WORKSPACE AND EMULATOR PREVIEW (GRID SPAN 8) */}
            <div className="lg:col-span-8 flex flex-col space-y-6">
              
              {/* STAGE CONTAINER WITH SIDE BY SIDE VIEW IN LARGE SCREEN, SCALED STACKS IN MOBILE */}
              <div className="bg-[#0c0c0e]/80 border border-white/10 rounded-[3rem] shadow-2xl flex flex-col min-h-[640px] overflow-hidden">
                
                {/* Visual Tab bar with list of open targets */}
                <div className="bg-white/[0.03] border-b border-white/15 px-6 py-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar">
                    {/* Active File visual tab indicator */}
                    <div className="flex items-center space-x-2 bg-white/10 px-5 py-2 rounded-xl text-xs font-bold text-white border border-white/15">
                      <i className={`fab ${activeFile.endsWith('html') ? 'fa-html5 text-orange-500' : activeFile.endsWith('js') ? 'fa-js text-yellow-400' : 'fa-css3-alt text-cyan-400'} text-xs`}></i>
                      <span>{activeFile}</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 ml-2 animate-pulse"></span>
                    </div>
                  </div>

                  {/* Run / Sync Controls */}
                  <div className="flex items-center space-x-3">
                    <button 
                      onClick={() => { onPlaySound?.('click'); setShowDeployModal(true); }}
                      className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[10px] uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all hover:scale-105 active:scale-95 flex items-center space-x-2 shadow-xl shadow-emerald-950/40"
                    >
                      <i className="fas fa-globe"></i>
                      <span>Deploy Website</span>
                    </button>
                    <button 
                      onClick={handleCompileWorkspace}
                      className="bg-emerald-600/80 hover:bg-emerald-500 text-white font-black text-[10px] uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all hover:scale-105 active:scale-95 flex items-center space-x-2 shadow-xl shadow-emerald-950/40"
                    >
                      <i className="fas fa-play"></i>
                      <span>Run Code</span>
                    </button>
                    <button 
                      onClick={handleExportWorkspace}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-[10px] uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all"
                    >
                      <i className="fas fa-file-export mr-1.5"></i>Export
                    </button>
                  </div>
                </div>

                {/* Sub Split Screen Core: Code Editor Left panel, visual Emulator Right panel */}
                <div className="flex-1 flex flex-col md:flex-row min-h-0">
                  
                  {/* LEFT: TEXTAREA WITH LIVE RUNNING COUNTER AND MONOSPACE DESIGN */}
                  <div className="flex-1 border-r border-white/5 flex flex-col bg-black/20 h-[350px] md:h-auto min-h-0 relative">
                    
                    {/* Simulated Gutter numbers column */}
                    <div className="absolute top-5 left-4 w-6 select-none font-mono text-[10px] text-slate-700 leading-[1.6rem] text-right pointer-events-none">
                      {Array.from({ length: 30 }).map((_, i) => (
                        <div key={i}>{i + 1}</div>
                      ))}
                    </div>

                    <textarea
                      value={files[activeFile] || ''}
                      onChange={(e) => handleFileChange(e.target.value)}
                      className="flex-1 bg-transparent text-slate-200 font-mono text-[11px] leading-[1.6rem] p-5 pl-14 focus:outline-none resize-none overflow-y-auto outline-none"
                      style={{ tabSize: 2 }}
                      placeholder="// Code editor loaded..."
                      spellCheck="false"
                    />
                    
                    {/* Helper hint */}
                    <div className="bg-white/[0.03] py-2 px-5 text-[9px] font-mono text-slate-600 border-t border-white/5 flex justify-between">
                      <span>LF  •  UTF-8  •  Space Size: 2</span>
                      <span>Line: {files[activeFile]?.split('\n').length || 1}</span>
                    </div>
                  </div>

                  {/* RIGHT: PORTABLE SMARTPHONE MOBILE SIMULATOR */}
                  <div className="w-full md:w-[350px] bg-black/20 shrink-0 p-5 flex flex-col items-center justify-center border-t md:border-t-0 border-white/5 relative">
                    <p className="absolute top-3 left-6 text-[8px] uppercase tracking-widest font-black text-slate-500 font-mono flex items-center">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-ping"></span>
                      <span>Preview Emulator</span>
                    </p>
                    
                    {/* Modern physical layout mockup */}
                    <div className="w-[280px] h-[500px] bg-[#030303] rounded-[3rem] border-[10px] border-[#1d1d23] shadow-2xl relative overflow-hidden flex flex-col">
                      {/* Speaker bar top pill */}
                      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-20 h-4 bg-zinc-950 rounded-full z-25 flex items-center justify-center">
                        <span className="w-1 h-1 rounded-full bg-indigo-500 opacity-60"></span>
                      </div>
                      
                      {/* Running iframe emulator */}
                      <iframe
                        key={runKey}
                        srcDoc={getCompiledSrcDoc()}
                        title="VCode Emulator"
                        className="w-full h-full bg-white border-none"
                        sandbox="allow-scripts"
                      />
                    </div>
                  </div>

                </div>

              </div>
              
              <p className="text-center text-[9px] text-gray-800 font-black uppercase tracking-[0.4em]">Integrated Sandbox Environment • Compiled on device via WebVCode Core</p>
            </div>
          </div>
        )}

        {/* ==================== ORIGINAL COMPILER VIEW MODE ==================== */}
        {viewMode === 'original' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-500">
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-[#0d0d0d]/80 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] p-8 space-y-8 shadow-2xl">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1">Logic Directive</label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., Build a beautiful weather app dashboard with glassmorphism..."
                    className="w-full bg-white/[0.04] border border-white/5 rounded-2xl p-6 text-white text-sm focus:outline-none focus:border-blue-500/50 h-44 resize-none font-mono animate-pulse-slow"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-400/80 uppercase tracking-widest px-1">Target Language</label>
                  <div className="grid grid-cols-2 gap-2">
                    {LANGUAGES.slice(1, 5).map(lang => (
                      <button key={lang} onClick={() => { onPlaySound?.('click'); setSelectedLang(lang); }} className={`py-3 rounded-xl text-[9px] font-black border transition-all uppercase tracking-widest ${selectedLang === lang ? 'bg-blue-600 text-white border-blue-500' : 'bg-transparent text-gray-600 border-white/5 hover:border-white/20'}`}>{lang}</button>
                    ))}
                    <select value={selectedLang} onChange={(e) => { onPlaySound?.('click'); setSelectedLang(e.target.value); }} className="col-span-2 bg-white/[0.04] border border-white/5 rounded-xl p-3 text-[10px] font-black text-gray-500 focus:outline-none uppercase tracking-widest">
                      {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>

                <button onClick={handleGenerate} disabled={loading || !prompt.trim()} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-5 rounded-2xl transition-all shadow-xl shadow-blue-900/40 uppercase tracking-[0.2em] text-[10px] flex items-center justify-center space-x-3 active:scale-95">
                  {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-terminal"></i>}
                  <span>{loading ? 'Compiling...' : 'Generate Code'}</span>
                </button>
              </div>

              {history.length > 0 && (
                <div className="space-y-4">
                   <h3 className="text-[10px] font-black text-gray-600 uppercase tracking-widest px-4">Local Repository</h3>
                   <div className="space-y-3 max-h-64 overflow-y-auto custom-scrollbar pr-2">
                     {history.map((entry) => (
                       <button key={entry.id} onClick={() => { setCode(entry.code); setPrompt(entry.prompt); setSelectedLang(entry.lang); setShowPreview(false); onPlaySound?.('click'); }} className="w-full text-left p-4 bg-white/5 border border-white/10 rounded-2xl hover:border-blue-500 transition-all group backdrop-blur-lg">
                         <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1">{entry.lang}</p>
                         <p className="text-[11px] text-gray-400 truncate group-hover:text-white font-bold">{entry.prompt}</p>
                       </button>
                     ))}
                   </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 flex flex-col space-y-4">
              <div className="bg-[#0f0f0f]/90 backdrop-blur-3xl border border-white/10 rounded-[3rem] min-h-[550px] flex flex-col relative overflow-hidden shadow-2xl">
                <div className="flex items-center justify-between px-8 py-5 border-b border-white/5 bg-black/40">
                   <div className="flex space-x-6">
                      <button onClick={() => { onPlaySound?.('click'); setShowPreview(false); }} className={`text-[10px] font-black uppercase tracking-widest transition-colors ${!showPreview ? 'text-blue-500' : 'text-gray-600 hover:text-white'}`}>Source Code</button>
                      <button onClick={() => { onPlaySound?.('click'); setShowPreview(true); }} className={`text-[10px] font-black uppercase tracking-widest transition-colors ${showPreview ? 'text-green-500' : 'text-gray-600 hover:text-white'}`}>Live Output</button>
                   </div>
                   
                   {code && (
                      <div className="flex items-center space-x-6">
                        <button onClick={() => { onPlaySound?.('click'); setShowPreview(true); }} className="text-[10px] font-black text-green-500 hover:text-green-400 transition-colors flex items-center space-x-2">
                          <i className="fas fa-play"></i><span>Run</span>
                        </button>
                        <button onClick={handleDownloadOriginal} className="text-[10px] font-black text-gray-400 hover:text-white transition-colors flex items-center space-x-2">
                          <i className="fas fa-download"></i><span>Download</span>
                        </button>
                        <button onClick={handleCopy} className="text-[10px] font-black text-blue-500 hover:text-blue-400 transition-colors flex items-center space-x-2">
                          <i className={`fas ${copied ? 'fa-check' : 'fa-copy'}`}></i><span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                   )}
                </div>

                <div className="flex-1 overflow-auto relative">
                  {loading ? (
                    <div className="h-full flex flex-col items-center justify-center space-y-6">
                      <div className="w-14 h-14 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-[10px] font-black text-gray-600 uppercase tracking-[0.4em]">Little Ai Extraction Active...</p>
                    </div>
                  ) : code ? (
                    showPreview ? (
                      <div className="h-full w-full bg-white text-black animate-in fade-in zoom-in duration-500">
                        {(selectedLang === 'HTML/JS/CSS' || selectedLang === 'Auto-Detect') ? (
                          <iframe 
                            srcDoc={code} 
                            title="Preview" 
                            className="w-full h-full border-none"
                            sandbox="allow-scripts"
                          />
                        ) : (
                          <div className="p-12 bg-black/20 h-full flex flex-col">
                             <div className="flex items-center space-x-3 mb-6 text-green-500">
                                <i className="fas fa-terminal"></i>
                                <span className="text-[10px] font-black uppercase tracking-widest">Little Ai Console Simulation</span>
                             </div>
                             <pre className="text-sm font-mono text-gray-400 italic">
                               {"// Execution trace initialized...\n// " + selectedLang + " runtime simulation active\n\nOutput:\n> Little Ai compilation successful.\n> " + code.slice(0, 300) + "..."}
                             </pre>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <pre className="text-sm font-mono text-blue-100/90 leading-relaxed whitespace-pre-wrap selection:bg-blue-500/30">
                          {code}
                        </pre>
                      </div>
                    )
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-10 space-y-6">
                       <i className="fas fa-code text-[8rem]"></i>
                       <p className="text-xs uppercase tracking-[0.4em] font-black">Awaiting Synthesis Command</p>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-center text-[9px] text-gray-800 font-black uppercase tracking-[0.4em] mt-4">Transparent Little Ai Logic • Verified by Little.AI</p>
            </div>
          </div>
        )}

      </div>

      <DeployModal
        isOpen={showDeployModal}
        onClose={() => setShowDeployModal(false)}
        appName="VCode Web Application"
        code={getCompiledSrcDoc()}
        onPlaySound={onPlaySound}
      />
    </div>
  );
};

export default CodeView;
