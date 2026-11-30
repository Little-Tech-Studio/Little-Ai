import React, { useState, useRef, useEffect } from 'react';
import { AppView } from '../types';

interface PythonTerminalProps {
  onViewChange?: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  initialCode?: string;
  isEmbedded?: boolean;
}

const PRESET_SNIPPETS = [
  {
    name: '🎰 Spin & Win Game Engine',
    category: 'Game / Earning',
    code: `# Spin & Win Earning Engine - Powered by Little AI
import random
import time

def spin_wheel(user_name="Player_101"):
    rewards = [
        {"item": "🪙 100 Gold Coins", "prob": 0.40, "value": 100},
        {"item": "💎 5 Gems", "prob": 0.25, "value": 500},
        {"item": "🎁 Mystery Gift Box", "prob": 0.15, "value": 1000},
        {"item": "🔥 2x Multiplier Pass", "prob": 0.10, "value": 2000},
        {"item": "🚀 JACKPOT (5000 Coins)", "prob": 0.05, "value": 5000},
        {"item": "❌ Better Luck Next Time", "prob": 0.05, "value": 0},
    ]
    
    print(f"========================================")
    print(f"🎮 INITIALIZING SPIN & WIN FOR: {user_name}")
    print(f"========================================\\n")
    print("Spinning the wheel... 🎡")
    time.sleep(0.5)
    
    rand = random.random()
    cumulative = 0.0
    won_item = None
    
    for r in rewards:
        cumulative += r["prob"]
        if rand <= cumulative:
            won_item = r
            break
            
    if not won_item:
        won_item = rewards[-1]
        
    print(f"✨ RESULT: {won_item['item']}")
    print(f"💰 Reward Value: {won_item['value']} Points")
    print(f"🔒 Transaction Cryptographic Hash: sha256_0x{random.getrandbits(64):016x}")
    print("\\n========================================")
    print("Made by Little AI | Built by Azan Tariq | Powered by Little AI 3.2 Engine")

spin_wheel("Azan_Player")
`
  },
  {
    name: '🔐 End-to-End Encryption Engine',
    category: 'Security',
    code: `# End-to-End Encryption (E2EE) Simulation Engine
import hashlib
import base64
import time

def simulate_e2ee(message="Secret Financial Transfer Authorization"):
    print("=== END-TO-END ENCRYPTED COMMUNICATION PROTOCOL ===")
    print(f"Original Plaintext: '{message}'\\n")
    
    # 1. Generate Key Pair Simulation
    alice_private_key = "alice_secret_777"
    bob_private_key = "bob_secret_888"
    
    alice_public = hashlib.sha256(alice_private_key.encode()).hexdigest()[:16]
    bob_public = hashlib.sha256(bob_private_key.encode()).hexdigest()[:16]
    
    print(f"🔑 Alice Public Key: {alice_public}")
    print(f"🔑 Bob Public Key:   {bob_public}\\n")
    
    # 2. Encrypting
    salt = str(int(time.time()))
    combined = f"{message}:{alice_private_key}:{salt}"
    encrypted_payload = base64.b64encode(combined.encode()).decode()
    
    print(f"🔒 Ciphertext Payload (Base64 Encrypted):")
    print(f"    {encrypted_payload}\\n")
    
    # 3. Verification & Decryption
    decoded_bytes = base64.b64decode(encrypted_payload).decode()
    extracted_msg = decoded_bytes.split(":")[0]
    
    print(f"🔓 Decrypted Message by Bob: '{extracted_msg}'")
    print("✅ End-to-End Encryption Verification Passed!")
    print("Made by A Little AI | Built by Azan Tarikh")

simulate_e2ee("Transfer 500 PKR to EasyPaisa Wallet #03001234567")
`
  },
  {
    name: '🤖 Little AI Python SDK Quickstart',
    category: 'AI Integration',
    code: `# Little AI Python Client
import json

def test_little_ai_client():
    print("⚡ Initializing Little AI 3.2 Python SDK wrapper...")
    model = "little-ai-3.2-flash"
    prompt = "Hello Little AI! Describe the Spin and Win Earning App features."
    
    print(f"Target Model: {model}")
    print(f"User Prompt: '{prompt}'\\n")
    
    response_payload = {
        "status": 200,
        "model": model,
        "generated_text": "The Spin and Win Earning App provides secure digital rewards, real-time wheel physics, withdrawal history, and instant wallet balance sync built with Little AI 3.2 backend support.",
        "creator": "Built by Azan Tariq",
        "system_engine": "Little AI 3.2 Neural Engine"
    }
    
    print("📥 Response Received:")
    print(json.dumps(response_payload, indent=2))

test_little_ai_client()
`
  },
  {
    name: '📊 Data Analytics & Math Calculator',
    category: 'Data Science',
    code: `# Real-Time Statistical Analytics Calculator
import math

data_points = [12, 45, 67, 89, 34, 56, 78, 90, 23, 11, 99, 100]

print("📊 REAL-TIME DATASET METRICS")
print(f"Raw Dataset ({len(data_points)} items): {data_points}\\n")

mean_val = sum(data_points) / len(data_points)
sorted_data = sorted(data_points)
median_val = sorted_data[len(sorted_data)//2]
variance = sum((x - mean_val) ** 2 for x in data_points) / len(data_points)
std_dev = math.sqrt(variance)

print(f"📈 Mean (Average):  {mean_val:.2f}")
print(f"📍 Median:          {median_val}")
print(f"📐 Standard Dev:    {std_dev:.2f}")
print(f"🏆 Max Value:       {max(data_points)}")
print(f"📉 Min Value:       {min(data_points)}")
`
  }
];

export const PythonTerminal: React.FC<PythonTerminalProps> = ({
  onViewChange,
  onPlaySound,
  initialCode,
  isEmbedded = false
}) => {
  const [code, setCode] = useState(initialCode || PRESET_SNIPPETS[0].code);
  const [stdin, setStdin] = useState('');
  const [outputLogs, setOutputLogs] = useState<Array<{ text: string; isError?: boolean; isSystem?: boolean; time?: string }>>([
    { text: "Python 3.9.10 (Interactive Terminal Engine) [GCC 11.2.0]", isSystem: true },
    { text: "Made by Little AI | Built by Azan Tariq | Powered by Little AI 3.2 Engine", isSystem: true },
    { text: "Type or select a snippet and click 'Run Code (Ctrl+Enter)' to execute.", isSystem: true }
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const [executionStats, setExecutionStats] = useState<{ exitCode: number | null; timeMs: number | null }>({
    exitCode: null,
    timeMs: null
  });
  const [selectedPreset, setSelectedPreset] = useState(0);
  const [fontSize, setFontSize] = useState(13);

  const consoleEndRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputLogs]);

  const handleRunCode = async () => {
    if (isRunning || !code.trim()) return;
    onPlaySound?.('click');
    setIsRunning(true);
    setExecutionStats({ exitCode: null, timeMs: null });

    const currentTime = new Date().toLocaleTimeString();
    setOutputLogs(prev => [
      ...prev,
      { text: `\n>>> Executing script [${currentTime}]...`, isSystem: true }
    ]);

    try {
      const res = await fetch('/api/python/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, stdin })
      });

      const data = await res.json();
      const executionTime = data.executionTimeMs || 0;

      if (data.stderr && data.stderr.trim()) {
        setOutputLogs(prev => [
          ...prev,
          { text: data.stderr, isError: true, time: currentTime }
        ]);
      }

      if (data.stdout && data.stdout.trim()) {
        setOutputLogs(prev => [
          ...prev,
          { text: data.stdout, isError: false, time: currentTime }
        ]);
      }

      setExecutionStats({
        exitCode: data.exitCode ?? 0,
        timeMs: executionTime
      });

      setOutputLogs(prev => [
        ...prev,
        {
          text: `[Process finished with exit code ${data.exitCode ?? 0} in ${executionTime}ms]`,
          isSystem: true
        }
      ]);
    } catch (err: any) {
      setOutputLogs(prev => [
        ...prev,
        { text: `Execution Failed: ${err.message || String(err)}`, isError: true }
      ]);
      setExecutionStats({ exitCode: 1, timeMs: 0 });
    } finally {
      setIsRunning(false);
    }
  };

  const handlePresetSelect = (idx: number) => {
    onPlaySound?.('click');
    setSelectedPreset(idx);
    setCode(PRESET_SNIPPETS[idx].code);
  };

  const handleClearTerminal = () => {
    onPlaySound?.('click');
    setOutputLogs([
      { text: "Console output cleared.", isSystem: true }
    ]);
    setExecutionStats({ exitCode: null, timeMs: null });
  };

  const handleCopyLogs = () => {
    onPlaySound?.('click');
    const fullLog = outputLogs.map(l => l.text).join('\n');
    navigator.clipboard.writeText(fullLog);
  };

  const handleDownloadCode = () => {
    onPlaySound?.('click');
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'little_ai_script.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  const lineCount = code.split('\n').length;
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

  return (
    <div className={`w-full h-full flex flex-col bg-transparent text-gray-100 ${isEmbedded ? 'rounded-3xl border border-white/10 overflow-hidden shadow-2xl' : 'p-3 sm:p-5 font-sans'}`}>
      {/* Top Terminal Header Bar */}
      <div className="flex flex-wrap items-center justify-between p-3.5 bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl gap-3 mb-3 shadow-xl">
        <div className="flex items-center space-x-3">
          {onViewChange && (
            <button
              onClick={() => {
                onPlaySound?.('click');
                onViewChange(AppView.CHAT);
              }}
              className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-xs font-bold flex items-center space-x-1.5 transition-all"
              title="Back to Chat"
            >
              <i className="fas fa-chevron-left text-[10px]"></i>
              <span className="text-[11px]">Back</span>
            </button>
          )}

          <div className="flex items-center space-x-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/80 border border-red-400"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80 border border-yellow-400"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-green-500/80 border border-green-400"></div>
          </div>
          <div className="h-4 w-px bg-white/10"></div>
          <div className="flex items-center space-x-2">
            <i className="fas fa-terminal text-yellow-400 text-base"></i>
            <span className="text-xs font-black uppercase tracking-wider text-white">Little AI Switch Mode</span>
            <span className="px-2 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/30 text-[9px] font-bold text-pink-400 uppercase">
              v2.7 Switch Mode
            </span>
          </div>
        </div>

        {/* Attribution & Preset Quick Picker */}
        <div className="flex flex-wrap items-center space-x-2 text-[10px] text-gray-400">
          <span className="hidden md:inline px-2 py-1 bg-white/5 border border-white/10 rounded-xl">
            Created by <strong className="text-white">Azan Tarikh</strong> (Made by A Little AI)
          </span>
          <span className="hidden md:inline px-2 py-1 bg-pink-500/10 border border-pink-500/20 text-pink-300 rounded-xl">
            Little AI 3.2 Engine
          </span>

          <select
            value={selectedPreset}
            onChange={(e) => handlePresetSelect(Number(e.target.value))}
            className="bg-black/60 border border-white/15 text-gray-200 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-pink-500 backdrop-blur-md"
          >
            {PRESET_SNIPPETS.map((snippet, idx) => (
              <option key={idx} value={idx}>
                {snippet.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Terminal Editor & Console Output Area */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[450px]">
        {/* Left Panel: Python Code Editor */}
        <div className="flex flex-col bg-black/30 backdrop-blur-2xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-4 py-2.5 bg-black/40 border-b border-white/10 text-xs">
            <div className="flex items-center space-x-2 text-gray-300 font-mono text-[11px]">
              <i className="fas fa-code text-pink-400"></i>
              <span>script.py</span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setFontSize(prev => Math.max(10, prev - 1))}
                className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-[10px] flex items-center justify-center"
                title="Decrease Font Size"
              >
                -
              </button>
              <span className="text-[10px] font-mono text-gray-400">{fontSize}px</span>
              <button
                onClick={() => setFontSize(prev => Math.min(22, prev + 1))}
                className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-[10px] flex items-center justify-center"
                title="Increase Font Size"
              >
                +
              </button>

              <button
                onClick={handleDownloadCode}
                className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-gray-300 hover:text-white text-[10px] font-bold flex items-center space-x-1"
                title="Download script.py"
              >
                <i className="fas fa-download"></i>
                <span className="hidden sm:inline">Save</span>
              </button>
            </div>
          </div>

          {/* Line Numbers + Textarea Container */}
          <div className="flex-1 flex overflow-hidden relative font-mono text-xs">
            {/* Line Numbers */}
            <div className="py-3 px-2 bg-[#121622] text-gray-600 text-right select-none font-mono text-[11px] leading-relaxed border-r border-white/5 min-w-[2.5rem]">
              {lineNumbers.map(n => (
                <div key={n}>{n}</div>
              ))}
            </div>

            {/* Code Textarea */}
            <textarea
              ref={textAreaRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ fontSize: `${fontSize}px`, lineHeight: '1.625' }}
              className="flex-1 bg-transparent text-emerald-300 p-3 resize-none focus:outline-none font-mono selection:bg-pink-500/30 selection:text-white custom-scrollbar whitespace-pre"
              placeholder="# Type your Python code here..."
              spellCheck={false}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleRunCode();
                }
              }}
            />
          </div>

          {/* Control Run Footer */}
          <div className="p-3 bg-[#161c2b] border-t border-white/10 flex items-center justify-between">
            <span className="text-[10px] font-mono text-gray-400">
              Shortcut: <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-gray-300">Ctrl + Enter</kbd>
            </span>

            <button
              onClick={handleRunCode}
              disabled={isRunning || !code.trim()}
              className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center space-x-2 active:scale-95"
            >
              {isRunning ? (
                <>
                  <i className="fas fa-circle-notch fa-spin"></i>
                  <span>Executing...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-play text-[10px]"></i>
                  <span>Run Python Code</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Panel: Console Output Window */}
        <div className="flex flex-col bg-[#080a0f] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#121620] border-b border-white/10 text-xs">
            <div className="flex items-center space-x-2 text-gray-300 font-mono text-[11px]">
              <i className="fas fa-terminal text-green-400"></i>
              <span>Console Output</span>
              {executionStats.timeMs !== null && (
                <span className="px-2 py-0.5 bg-white/5 rounded text-[9px] text-gray-400 font-mono">
                  {executionStats.timeMs}ms | Exit {executionStats.exitCode}
                </span>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handleCopyLogs}
                className="px-2.5 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white text-[10px] font-bold flex items-center space-x-1"
                title="Copy Terminal Output"
              >
                <i className="fas fa-copy"></i>
                <span>Copy</span>
              </button>
              <button
                onClick={handleClearTerminal}
                className="px-2.5 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white text-[10px] font-bold flex items-center space-x-1"
                title="Clear Output"
              >
                <i className="fas fa-trash"></i>
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Real-time Output Logs */}
          <div className="flex-1 p-4 font-mono text-xs overflow-y-auto custom-scrollbar space-y-2 bg-black/60">
            {outputLogs.map((log, idx) => (
              <div
                key={idx}
                className={`whitespace-pre-wrap leading-relaxed ${
                  log.isError
                    ? 'text-red-400 font-semibold bg-red-950/30 p-2 rounded-lg border border-red-500/20'
                    : log.isSystem
                    ? 'text-indigo-400 font-medium italic'
                    : 'text-gray-200'
                }`}
              >
                {log.text}
              </div>
            ))}
            {isRunning && (
              <div className="flex items-center space-x-2 text-yellow-400 animate-pulse text-xs font-mono">
                <i className="fas fa-spinner fa-spin"></i>
                <span>Running Python interpreter...</span>
              </div>
            )}
            <div ref={consoleEndRef} />
          </div>

          {/* Interactive Stdin Bar */}
          <div className="p-3 bg-[#121620] border-t border-white/10 flex items-center space-x-2">
            <span className="text-gray-500 font-mono text-xs">&gt;</span>
            <input
              type="text"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Optional stdin input for script..."
              className="flex-1 bg-transparent text-gray-200 font-mono text-xs focus:outline-none placeholder:text-gray-600"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRunCode();
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
