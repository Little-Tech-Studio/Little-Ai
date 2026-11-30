import React, { useState, useEffect, useRef } from 'react';
import { DeployModal } from '../components/DeployModal';

interface ReplitCreatorProps {
  onClose: () => void;
  onAttachApp: (appName: string, code: string, language: string) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

interface ReplitFile {
  name: string;
  content: string;
  language: string;
}

const TEMPLATES = [
  {
    id: 'react-dashboard',
    name: '📊 React Analytics Dashboard',
    desc: 'Dynamic responsive state dashboard using modern grid layout and fontawesome icons',
    language: 'javascript',
    files: [
      {
        name: 'App.jsx',
        language: 'javascript',
        content: `// React Dashboard Template\nimport React, { useState } from 'react';\n\nexport default function App() {\n  const [metrics, setMetrics] = useState({\n    visitors: 12450,\n    sales: 450,\n    conversion: '3.6%'\n  });\n\n  return (\n    <div className="p-6 max-w-4xl mx-auto space-y-6 text-slate-800">\n      <header className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-100">\n        <div>\n          <h1 className="text-2xl font-black text-slate-900">SYSTEM COGNITIVE DASHBOARD</h1>\n          <p className="text-xs text-slate-400 mt-1">Live telemetry monitoring matrix</p>\n        </div>\n        <button \n          onClick={() => setMetrics(prev => ({ ...prev, visitors: prev.visitors + 1 }))}\n          className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all"\n        >\n          Simulate Traffic\n        </button>\n      </header>\n\n      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">\n        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center space-x-4">\n          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">\n            <i className="fas fa-users"></i>\n          </div>\n          <div>\n            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Visitors</p>\n            <h3 className="text-xl font-black text-slate-800 mt-1">{metrics.visitors}</h3>\n          </div>\n        </div>\n\n        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center space-x-4">\n          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">\n            <i className="fas fa-dollar-sign"></i>\n          </div>\n          <div>\n            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Today\\'s Sales</p>\n            <h3 className="text-xl font-black text-slate-800 mt-1">{metrics.sales} units</h3>\n          </div>\n        </div>\n\n        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center space-x-4">\n          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl">\n            <i className="fas fa-chart-line"></i>\n          </div>\n          <div>\n            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Conversion Rate</p>\n            <h3 className="text-xl font-black text-slate-800 mt-1">{metrics.conversion}</h3>\n          </div>\n        </div>\n      </div>\n    </div>\n  );\n}`
      },
      { name: 'index.html', language: 'html', content: `<!DOCTYPE html>\n<html>\n<head>\n  <script src="https://cdn.tailwindcss.com"></script>\n  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">\n</head>\n<body class="bg-slate-50 min-h-screen">\n  <div id="root"></div>\n</body>\n</html>` }
    ]
  },
  {
    id: 'express-api',
    name: '⚡ Express Micro-Server API',
    desc: 'Simulated lightweight Node.js endpoints with database logs mapping',
    language: 'javascript',
    files: [
      {
        name: 'server.js',
        language: 'javascript',
        content: `// Express server Mock\nconst express = require('express');\nconst app = express();\nconst PORT = 3000;\n\napp.get('/api/telemetry', (req, res) => {\n  res.json({\n    status: 'online',\n    uptime: '144 hours',\n    connections: 45,\n    diagnostics: 'OK'\n  });\n});\n\napp.listen(PORT, () => {\n  console.log(\`Server listening on port \${PORT}\`);\n});`
      },
      { name: 'package.json', language: 'json', content: `{\n  "name": "express-telemetry",\n  "version": "1.0.0",\n  "dependencies": {\n    "express": "^4.18.2"\n  }\n}` }
    ]
  },
  {
    id: 'python-bot',
    name: '🤖 Python Little AI Agent Bot',
    desc: 'Lightweight AI text synthesizer routine built on high-speed API mockups',
    language: 'python',
    files: [
      {
        name: 'main.py',
        language: 'python',
        content: `# Python AI text generator\nimport random\n\ndef synthesize_thought(prompt):\n  greetings = ["Oh! Beautiful!", "Fascinating perspective!", "Charming!"]\n  thoughts = ["Let me deep-dive into your database.", "I am configuring neural modules.", "I can render a 4K output of that!"]\n  return f"{random.choice(greetings)} {random.choice(thoughts)}"\n\nprint("🤖 Little AI Agent Initialized.")\nprint("Prompt: Let\\'s design a logo")\nprint("Response:", synthesize_thought("Let\\'s design a logo"))`
      }
    ]
  }
];

export const ReplitCreator: React.FC<ReplitCreatorProps> = ({ onClose, onAttachApp, onPlaySound }) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('react-dashboard');
  const [files, setFiles] = useState<ReplitFile[]>([]);
  const [activeFileName, setActiveFileName] = useState<string>('');
  const [activeFileContent, setActiveFileContent] = useState<string>('');
  const [logs, setLogs] = useState<string[]>([]);
  const [compiling, setCompiling] = useState(false);
  const [appRunning, setAppRunning] = useState(false);
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const [showDeployModal, setShowDeployModal] = useState(false);

  useEffect(() => {
    // Load default template files
    const template = TEMPLATES.find(t => t.id === selectedTemplateId);
    if (template) {
      setFiles(template.files);
      if (template.files.length > 0) {
        setActiveFileName(template.files[0].name);
        setActiveFileContent(template.files[0].content);
      }
      setLogs([`🚀 [Replit] Loaded template: ${template.name}`, `● Click [Compile & Run] to execute client sandbox.`]);
      setIframeSrc(null);
      setAppRunning(false);
    }
  }, [selectedTemplateId]);

  const handleFileClick = (file: ReplitFile) => {
    onPlaySound?.('click');
    // Save current active file first
    setFiles(prev => prev.map(f => f.name === activeFileName ? { ...f, content: activeFileContent } : f));
    setActiveFileName(file.name);
    setActiveFileContent(file.content);
  };

  const handleContentChange = (val: string) => {
    setActiveFileContent(val);
    setFiles(prev => prev.map(f => f.name === activeFileName ? { ...f, content: val } : f));
  };

  const handleRun = () => {
    onPlaySound?.('click');
    setCompiling(true);
    setLogs(prev => [
      ...prev,
      '⚡ [Replit] Initializing workspace node runtime environment...',
      '📦 [Replit] Syncing dependencies from package.json...',
      '⚙️ [Replit] Hot reloader binding to port 3000...',
      '✔ [Replit] Build compiled successfully!'
    ]);

    setTimeout(() => {
      setCompiling(false);
      setAppRunning(true);
      
      // Build index.html for React template
      const indexFile = files.find(f => f.name === 'index.html')?.content || '';
      const jsFile = files.find(f => f.name === 'App.jsx')?.content || activeFileContent;

      // Extract raw body from JS and inject simple compilation logic
      let compiledBody = `
        <div id="root"></div>
        <script type="module">
          import React, { useState } from 'https://esm.sh/react@18';
          import ReactDOM from 'https://esm.sh/react-dom@18/client';

          // Inject custom JSX or transpiled ES modules code
          ${jsFile.replace('export default', '').replace(/import\s+.*\s+from\s+['"].*['"];?/g, '')}

          const root = ReactDOM.createRoot(document.getElementById('root'));
          root.render(React.createElement(App));
        </script>
      `;

      if (selectedTemplateId === 'express-api') {
        compiledBody = `
          <div class="p-8 max-w-md mx-auto bg-slate-900 border border-white/10 rounded-2xl shadow-xl mt-12 text-slate-100">
            <h1 class="text-xl font-black text-amber-500 uppercase tracking-widest flex items-center space-x-2">
              <i class="fas fa-server animate-pulse mr-2"></i> Express Micro-Server
            </h1>
            <p class="text-xs text-slate-400 mt-2 font-mono">Running live at port 3000</p>
            <div class="mt-6 p-4 bg-black/60 rounded-xl font-mono text-xs text-emerald-400">
              GET /api/telemetry<br/>
              Status: 200 OK<br/>
              Response: { "status": "online", "uptime": "144h" }
            </div>
            <button onclick="alert('GET request logged in active container terminal!')" class="w-full mt-6 py-2.5 bg-amber-600 hover:bg-amber-500 rounded-xl text-xs font-black uppercase tracking-wider transition-all">
              Ping API Endpoint
            </button>
          </div>
        `;
      } else if (selectedTemplateId === 'python-bot') {
        compiledBody = `
          <div class="p-8 max-w-md mx-auto bg-slate-900 border border-white/10 rounded-2xl shadow-xl mt-12 text-slate-100">
            <h1 class="text-xl font-black text-cyan-400 uppercase tracking-widest flex items-center space-x-2">
              <i class="fab fa-python mr-2"></i> Python Engine Bot
            </h1>
            <p class="text-xs text-slate-400 mt-2 font-mono">Execution completed with exit code 0</p>
            <div class="mt-6 p-4 bg-black/60 rounded-xl font-mono text-xs text-slate-300">
              $ python main.py<br/>
              🤖 Little AI Agent Initialized.<br/>
              Prompt: Let\\'s design a logo<br/>
              <span class="text-cyan-400">Response: Oh! Beautiful! I am configuring neural modules.</span>
            </div>
          </div>
        `;
      }

      const rawHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <script src="https://cdn.tailwindcss.com"></script>
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
        </head>
        <body class="bg-slate-950 text-white font-sans">
          ${compiledBody}
        </body>
        </html>
      `;

      setIframeSrc(rawHtml);
      setLogs(prev => [...prev, '🟢 [Replit] Live Container server is online at: http://localhost:3000/']);
    }, 2000);
  };

  const handleSyncApp = () => {
    onPlaySound?.('click');
    onAttachApp(
      TEMPLATES.find(t => t.id === selectedTemplateId)?.name || 'Custom app',
      activeFileContent,
      files.find(f => f.name === activeFileName)?.language || 'javascript'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-6xl bg-[#09090b] border border-white/10 rounded-[2.5rem] shadow-5xl overflow-hidden flex flex-col h-[90vh]">
        
        {/* Header */}
        <header className="px-8 py-5 border-b border-white/5 flex items-center justify-between bg-black/50">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 bg-gradient-to-tr from-rose-500 via-orange-500 to-amber-500 rounded-xl flex items-center justify-center text-white shadow-lg">
              <i className="fas fa-terminal text-sm"></i>
            </span>
            <div>
              <h2 className="text-sm font-black text-primary tracking-[0.2em] uppercase leading-none">Replit Application Sandbox</h2>
              <p className="text-[10px] text-secondary opacity-60 tracking-wider uppercase mt-1">Develop web apps, design Express backends, run Python bots or import custom code</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 border border-white/10 hover:border-white/20 hover:bg-white/5 rounded-full flex items-center justify-center text-secondary hover:text-primary transition-all">
            <i className="fas fa-times text-xs"></i>
          </button>
        </header>

        {/* Workspace Body */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* File Explorer and Templates */}
          <aside className="w-64 border-r border-white/5 bg-[#070709] p-5 flex flex-col space-y-6 flex-shrink-0">
            
            {/* Project templates */}
            <div className="space-y-3">
              <label className="text-[9px] font-black uppercase text-gray-500 tracking-widest">Select Template</label>
              <div className="space-y-1.5">
                {TEMPLATES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { onPlaySound?.('click'); setSelectedTemplateId(t.id); }}
                    className={`w-full text-left p-2.5 rounded-xl border text-[11px] font-black transition-all ${
                      selectedTemplateId === t.id
                        ? 'bg-white/10 border-white/20 text-white'
                        : 'bg-transparent border-transparent text-secondary hover:text-primary hover:bg-white/5'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Simulated File List */}
            <div className="space-y-3 flex-1">
              <label className="text-[9px] font-black uppercase text-gray-500 tracking-widest">Workspace Files</label>
              <div className="space-y-1">
                {files.map(file => (
                  <button
                    key={file.name}
                    onClick={() => handleFileClick(file)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-[11px] font-bold flex items-center space-x-2.5 ${
                      activeFileName === file.name
                        ? 'bg-white/5 text-pink-500'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <i className={`fas ${file.name.includes('.') ? 'fa-file-code' : 'fa-folder'} text-xs opacity-75`}></i>
                    <span>{file.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Run Button */}
            <button
              onClick={handleRun}
              disabled={compiling}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-95"
            >
              {compiling ? (
                <span className="flex items-center justify-center space-x-2">
                  <i className="fas fa-spinner fa-spin"></i>
                  <span>Compiling...</span>
                </span>
              ) : (
                <span className="flex items-center justify-center space-x-2">
                  <i className="fas fa-play text-[10px]"></i>
                  <span>Compile & Run</span>
                </span>
              )}
            </button>
          </aside>

          {/* Code Editor */}
          <main className="flex-1 flex flex-col min-w-0 bg-[#050507]">
            <div className="bg-[#0b0b0d] px-6 py-2.5 border-b border-white/5 flex items-center justify-between text-[10px] font-mono font-bold text-gray-400 flex-shrink-0">
              <span className="uppercase text-pink-500">{activeFileName}</span>
              <span>UTF-8 Encoding</span>
            </div>

            {/* Textarea Code Space */}
            <div className="flex-1 relative p-4 flex">
              <textarea
                value={activeFileContent}
                onChange={e => handleContentChange(e.target.value)}
                className="w-full h-full bg-transparent p-4 text-primary font-mono text-[13px] leading-[22px] resize-none focus:outline-none select-text overflow-y-auto"
                spellCheck="false"
              />
            </div>

            {/* Console Log Screen */}
            <div className="h-44 border-t border-white/5 bg-black/95 p-4 font-mono text-[11px] text-left overflow-y-auto custom-scrollbar">
              <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 mb-2 flex items-center justify-between">
                <span>Active Container Terminal</span>
                <i className="fas fa-terminal"></i>
              </div>
              <div className="space-y-1">
                {logs.map((log, index) => (
                  <div key={index} className="text-gray-300 font-bold">{log}</div>
                ))}
              </div>
            </div>
          </main>

          {/* Iframe View panel */}
          <aside className="w-96 border-l border-white/5 bg-[#070709] p-6 flex flex-col space-y-4 flex-shrink-0">
            <label className="text-[10px] font-black uppercase text-secondary tracking-widest">Client Web Preview</label>
            
            <div className="flex-1 bg-white border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
              <div className="bg-gray-100 px-4 py-1.5 border-b border-gray-200 text-[9px] font-mono text-gray-400 flex items-center space-x-1.5 flex-shrink-0">
                <span className="w-1.5 h-1.5 bg-rose-400 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span>
                <span className="bg-white px-2 py-0.5 rounded flex-1 truncate text-left text-[8px]">http://localhost:3000/replit_runtime</span>
              </div>

              {appRunning && iframeSrc ? (
                <iframe
                  srcDoc={iframeSrc}
                  className="flex-1 bg-white border-none w-full h-full"
                  title="Replit Running App"
                  sandbox="allow-scripts"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-gray-400 p-6 text-center space-y-3">
                  <i className="fas fa-server text-3xl opacity-30 animate-pulse"></i>
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">Awaiting compilation thread run</p>
                </div>
              )}
            </div>

            {/* Sync & Deploy control */}
            <div className="space-y-2">
              <button
                onClick={() => { onPlaySound?.('click'); setShowDeployModal(true); }}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg transition-all hover:scale-105 active:scale-95 flex items-center justify-center space-x-2"
              >
                <i className="fas fa-globe text-xs"></i>
                <span>Deploy Website Live</span>
              </button>

              {appRunning && (
                <button
                  onClick={handleSyncApp}
                  className="w-full py-3 bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg transition-all"
                >
                  Sync App to Conversation
                </button>
              )}
            </div>
          </aside>

        </div>

      </div>

      <DeployModal
        isOpen={showDeployModal}
        onClose={() => setShowDeployModal(false)}
        appName={TEMPLATES.find(t => t.id === selectedTemplateId)?.name || 'Replit Project'}
        code={iframeSrc || files.find(f => f.name.endsWith('.html'))?.content || files[0]?.content || ''}
        onPlaySound={onPlaySound}
      />
    </div>
  );
};
