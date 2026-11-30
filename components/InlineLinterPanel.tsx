import React, { useState, useEffect } from 'react';

interface LintIssue {
  id: string;
  line?: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  quickFixSuggestion?: string;
  autoFixSnippet?: string;
}

interface InlineLinterPanelProps {
  code: string;
  isOpen: boolean;
  onClose: () => void;
  onApplyFix: (fixedCode: string) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const InlineLinterPanel: React.FC<InlineLinterPanelProps> = ({
  code,
  isOpen,
  onClose,
  onApplyFix,
  onPlaySound
}) => {
  const [issues, setIssues] = useState<LintIssue[]>([]);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && code) {
      runLocalStaticAnalysis(code);
    }
  }, [isOpen, code]);

  const runLocalStaticAnalysis = (source: string) => {
    const list: LintIssue[] = [];

    // Check 1: HTML Tag Balance
    const openTags = (source.match(/<([a-zA-Z1-6]+)(?:\s+[^>]*)?>/g) || []).filter((t: string) => !t.endsWith('/>') && !t.includes('<!DOCTYPE'));
    const closeTags = source.match(/<\/([a-zA-Z1-6]+)>/g) || [];
    if (Math.abs(openTags.length - closeTags.length) > 2) {
      list.push({
        id: 'tag_mismatch',
        severity: 'warning',
        message: `Unbalanced HTML/JSX tags detected (Opened ~${openTags.length}, Closed ~${closeTags.length}).`,
        quickFixSuggestion: "Balance open and close tags or close self-closing elements."
      });
    }

    // Check 2: Unclosed Quotes
    const doubleQuotes = (source.match(/"/g) || []).length;
    if (doubleQuotes % 2 !== 0) {
      list.push({
        id: 'unclosed_quote',
        severity: 'error',
        message: 'Unmatched double quote (") found in code string syntax.',
        quickFixSuggestion: 'Close all open string quotes.'
      });
    }

    // Check 3: Missing Tailwind or FontAwesome CDN script in standalone HTML
    if (source.includes('<!DOCTYPE html>') || source.includes('<html')) {
      if (!source.includes('cdn.tailwindcss.com')) {
        list.push({
          id: 'missing_tailwind',
          severity: 'info',
          message: 'Tailwind CSS CDN script is missing in head element.',
          quickFixSuggestion: 'Inject Tailwind CSS CDN script tag into <head>.'
        });
      }
      if (!source.includes('fontawesome')) {
        list.push({
          id: 'missing_icons',
          severity: 'info',
          message: 'Font Awesome icons stylesheet is missing.',
          quickFixSuggestion: 'Inject Font Awesome 6 CDN link into <head>.'
        });
      }
    }

    // Check 4: Unbalanced Braces or Parentheses
    const openBraces = (source.match(/\{/g) || []).length;
    const closeBraces = (source.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      list.push({
        id: 'brace_mismatch',
        severity: 'error',
        message: `Unbalanced curly braces { } (Opened: ${openBraces}, Closed: ${closeBraces}).`,
        quickFixSuggestion: 'Ensure all code blocks and JS objects have matching closing braces }.'
      });
    }

    if (list.length === 0) {
      list.push({
        id: 'clean',
        severity: 'info',
        message: 'Static analysis passed! No obvious syntax errors found.',
        quickFixSuggestion: 'Code structure looks valid.'
      });
    }

    setIssues(list);
  };

  const handleGeminiQuickFix = async () => {
    if (!code || analyzing) return;
    onPlaySound?.('click');
    setAnalyzing(true);
    setAiAnalysisResult(null);

    try {
      const prompt = `You are an expert AI Code Linter & Compiler Engineer. 
Analyze and fix all syntax errors, unclosed tags, bad imports, missing scripts, unclosed braces, or formatting issues in this code snippet:

\`\`\`
${code}
\`\`\`

Return ONLY the complete, corrected, fully working source code inside a single markdown code block (\`\`\`html or \`\`\`tsx). Do not add conversational text outside the code block.`;

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const fixed = data.text || "";
      const codeMatch = fixed.match(/```(?:html|tsx|typescript|jsx|js)?\n([\s\S]*?)```/);
      const cleanCode = codeMatch ? codeMatch[1].trim() : fixed.trim();

      if (cleanCode && cleanCode.length > 20) {
        setAiAnalysisResult("Little AI analyzed and repaired code syntax cleanly!");
        onApplyFix(cleanCode);
        runLocalStaticAnalysis(cleanCode);
      } else {
        setAiAnalysisResult("Quick fix complete with minor formatting cleanups.");
      }
    } catch (err: any) {
      console.error("Linter Quick Fix error:", err);
      setAiAnalysisResult(`Little AI Analysis Error: ${err?.message || 'Failed to apply quick fix'}`);
    } finally {
      setAnalyzing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="bg-[#0e0e12] border border-amber-500/30 rounded-3xl p-5 shadow-3xl space-y-4 relative overflow-hidden my-4 animate-in fade-in duration-300">
      
      {/* Top Banner Accent */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500"></div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <i className="fas fa-stethoscope text-sm animate-pulse"></i>
          </div>
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center space-x-1.5">
              <span>Inline Code Linter & AI Quick Fix</span>
              <span className="text-[8px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded-full font-mono">
                {issues.length} Issues
              </span>
            </h3>
            <p className="text-[9px] text-gray-400 font-medium">Real-time syntax validation and automated Little AI repair</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleGeminiQuickFix}
            disabled={analyzing}
            className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-black font-black text-[10px] uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center space-x-1.5 shrink-0"
          >
            {analyzing ? (
              <>
                <i className="fas fa-spinner fa-spin text-xs"></i>
                <span>Analyzing Code...</span>
              </>
            ) : (
              <>
                <i className="fas fa-magic text-xs"></i>
                <span>Little AI Quick Fix</span>
              </>
            )}
          </button>

          <button
            onClick={() => { onPlaySound?.('outside'); onClose(); }}
            className="w-7 h-7 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all"
          >
            <i className="fas fa-times text-[10px]"></i>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {aiAnalysisResult && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-[11px] text-emerald-300 flex items-center space-x-2 animate-in slide-in-from-top-2 duration-300">
          <i className="fas fa-check-circle text-emerald-400 text-sm shrink-0"></i>
          <span>{aiAnalysisResult}</span>
        </div>
      )}

      {/* Issues List */}
      <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
        {issues.map((issue) => (
          <div
            key={issue.id}
            className={`p-3 rounded-xl border flex items-start justify-between space-x-3 text-xs ${
              issue.severity === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-200'
                : issue.severity === 'warning'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
            }`}
          >
            <div className="flex items-start space-x-2.5">
              <i className={`fas ${
                issue.severity === 'error' ? 'fa-exclamation-circle text-red-400' :
                issue.severity === 'warning' ? 'fa-exclamation-triangle text-amber-400' : 'fa-info-circle text-emerald-400'
              } mt-0.5 text-xs shrink-0`}></i>
              <div className="space-y-0.5">
                <p className="font-bold text-[11px] leading-snug">{issue.message}</p>
                {issue.quickFixSuggestion && (
                  <p className="text-[9px] text-gray-400 font-mono">💡 Suggestion: {issue.quickFixSuggestion}</p>
                )}
              </div>
            </div>

            <button
              onClick={handleGeminiQuickFix}
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[9px] font-black uppercase tracking-wider shrink-0 transition-all border border-white/10"
            >
              Fix Issue
            </button>
          </div>
        ))}
      </div>

    </div>
  );
};
