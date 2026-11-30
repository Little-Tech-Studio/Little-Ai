import React, { useState, useEffect } from 'react';
import { writeWithEdit } from '../services/geminiService';

export type WriteAction =
  | 'improve'
  | 'fix_grammar'
  | 'rewrite'
  | 'shorten'
  | 'longer'
  | 'clearer'
  | 'professional'
  | 'casual'
  | 'summarize'
  | 'translate'
  | 'continue'
  | 'custom';

interface WriteWithEditModalProps {
  isOpen: boolean;
  selectedText: string;
  surroundingContext?: string;
  onClose: () => void;
  onReplace: (newText: string) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const WRITE_ACTIONS: Array<{ id: WriteAction; label: string; icon: string; desc: string; category: string }> = [
  { id: 'improve', label: 'Improve writing', icon: 'fa-wand-magic-sparkles', desc: 'Clarity, flow & natural eloquence', category: 'Core' },
  { id: 'fix_grammar', label: 'Fix grammar', icon: 'fa-spell-check', desc: 'Fix typos, punctuation & awkward phrasing', category: 'Core' },
  { id: 'rewrite', label: 'Rewrite', icon: 'fa-rotate', desc: 'Fresh phrasing preserving exact meaning', category: 'Core' },
  { id: 'clearer', label: 'Make clearer', icon: 'fa-lightbulb', desc: 'Simplify complex sentences', category: 'Clarity' },
  { id: 'shorten', label: 'Make shorter', icon: 'fa-scissors', desc: 'Concise, punchy & remove fluff', category: 'Length' },
  { id: 'longer', label: 'Make longer', icon: 'fa-maximize', desc: 'Expand with helpful nuance & depth', category: 'Length' },
  { id: 'professional', label: 'Professional tone', icon: 'fa-briefcase', desc: 'Polished, confident & business-ready', category: 'Tone' },
  { id: 'casual', label: 'Casual tone', icon: 'fa-mug-hot', desc: 'Warm, conversational & friendly', category: 'Tone' },
  { id: 'continue', label: 'Continue writing', icon: 'fa-pen-fancy', desc: 'Intelligently continue the next thoughts', category: 'Generate' },
  { id: 'summarize', label: 'Summarize', icon: 'fa-list-check', desc: 'Concise summary & key takeaway', category: 'Summary' },
  { id: 'translate', label: 'Translate', icon: 'fa-language', desc: 'Translate into target language', category: 'Language' },
  { id: 'custom', label: 'Custom instruction', icon: 'fa-terminal', desc: 'Apply your own custom edit prompt', category: 'Custom' },
];

const LANGUAGES = [
  'English',
  'Urdu',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Arabic',
  'Japanese',
  'Chinese',
  'Portuguese'
];

export const WriteWithEditModal: React.FC<WriteWithEditModalProps> = ({
  isOpen,
  selectedText,
  surroundingContext = '',
  onClose,
  onReplace,
  onPlaySound
}) => {
  const [activeAction, setActiveAction] = useState<WriteAction>('improve');
  const [customInstruction, setCustomInstruction] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [isProcessing, setIsProcessing] = useState(false);
  const [editedResult, setEditedResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset state on open
  useEffect(() => {
    if (isOpen) {
      setEditedResult(null);
      setErrorMessage(null);
      setCopied(false);
    }
  }, [isOpen, selectedText]);

  if (!isOpen) return null;

  const handleExecuteAction = async (actionToRun: WriteAction = activeAction) => {
    if (!selectedText || !selectedText.trim()) return;

    if (onPlaySound) onPlaySound('click');
    setIsProcessing(true);
    setErrorMessage(null);
    setCopied(false);

    try {
      const response = await writeWithEdit(selectedText, {
        action: actionToRun,
        customInstruction: actionToRun === 'custom' ? customInstruction : undefined,
        surroundingContext,
        targetLanguage: actionToRun === 'translate' ? targetLanguage : undefined
      });

      setEditedResult(response.editedText);
      if (onPlaySound) onPlaySound('settings');
    } catch (err: any) {
      console.error('Write with Edit Error:', err);
      const msg = err?.message?.toLowerCase() || '';
      if (msg.includes('403') || msg.includes('permission')) {
        setErrorMessage('Permission denied. Please verify server API configuration.');
      } else if (msg.includes('rate') || msg.includes('429')) {
        setErrorMessage('Rate limit reached. Please try again in a moment.');
      } else {
        setErrorMessage('Could not process edit. Please try again.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!editedResult) return;
    try {
      await navigator.clipboard.writeText(editedResult);
      setCopied(true);
      if (onPlaySound) onPlaySound('click');
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // ignore
    }
  };

  const handleApplyReplacement = () => {
    if (!editedResult) return;
    if (onPlaySound) onPlaySound('click');
    onReplace(editedResult);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[400] bg-black/80 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 animate-fadeIn">
      {/* Container / Bottom Sheet on Mobile, Modal on Tablet/Desktop */}
      <div
        className="w-full sm:max-w-xl bg-[#0f172a] border border-white/10 sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Handle on Mobile */}
        <div className="sm:hidden w-full flex items-center justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20"></div>
        </div>

        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#131d38]/90">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-pink-500 to-indigo-600 flex items-center justify-center text-white text-xs shadow-md shadow-pink-500/20">
              <i className="fas fa-wand-magic-sparkles"></i>
            </div>
            <div>
              <h3 className="text-sm font-black text-white tracking-tight">Write with Edit</h3>
              <p className="text-[10px] text-pink-300 font-medium">Contextual AI Writing Assistant</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center text-xs transition-all"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-5 space-y-4">
          {/* Selected Text Preview Box */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <span>Selected Text</span>
              <span className="font-mono text-[10px] text-gray-500">
                {selectedText.length} chars
              </span>
            </div>
            <div className="p-3 bg-[#090d16] border border-white/10 rounded-xl text-xs text-gray-300 max-h-24 overflow-y-auto custom-scrollbar leading-relaxed font-sans select-text">
              "{selectedText}"
            </div>
          </div>

          {/* Action Selector Pills */}
          {!editedResult && !isProcessing && (
            <div className="space-y-3">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Choose Transformation
              </span>

              {/* Grid of Actions */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {WRITE_ACTIONS.map((act) => {
                  const isSelected = activeAction === act.id;
                  return (
                    <button
                      key={act.id}
                      onClick={() => {
                        setActiveAction(act.id);
                        if (act.id !== 'custom' && act.id !== 'translate') {
                          handleExecuteAction(act.id);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-pink-600/20 border-pink-500 text-white shadow-md'
                          : 'bg-[#090d16] border-white/10 text-gray-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-2 mb-1">
                        <i className={`fas ${act.icon} text-xs ${isSelected ? 'text-pink-400' : 'text-gray-400'}`}></i>
                        <span className="text-xs font-bold truncate">{act.label}</span>
                      </div>
                      <span className="text-[10px] text-gray-400 line-clamp-1">{act.desc}</span>
                    </button>
                  );
                })}
              </div>

              {/* Translation Language Selector */}
              {activeAction === 'translate' && (
                <div className="space-y-2 p-3 bg-[#090d16] border border-pink-500/30 rounded-xl animate-fadeIn">
                  <label className="text-xs font-bold text-gray-300">Target Language</label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full bg-[#111827] border border-white/10 focus:border-pink-500 rounded-lg p-2 text-xs text-white outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleExecuteAction('translate')}
                    className="w-full py-2 bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs rounded-lg transition-all"
                  >
                    Translate to {targetLanguage} →
                  </button>
                </div>
              )}

              {/* Custom Instruction Input */}
              {activeAction === 'custom' && (
                <div className="space-y-2 p-3 bg-[#090d16] border border-pink-500/30 rounded-xl animate-fadeIn">
                  <label className="text-xs font-bold text-gray-300">Custom Edit Instruction</label>
                  <input
                    type="text"
                    value={customInstruction}
                    onChange={(e) => setCustomInstruction(e.target.value)}
                    placeholder="e.g. Turn into bullet points, make it sound enthusiastic, add a call to action..."
                    className="w-full bg-[#111827] border border-white/10 focus:border-pink-500 rounded-lg p-2 text-xs text-white outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customInstruction.trim()) {
                        handleExecuteAction('custom');
                      }
                    }}
                  />
                  <button
                    onClick={() => handleExecuteAction('custom')}
                    disabled={!customInstruction.trim()}
                    className="w-full py-2 bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs rounded-lg transition-all disabled:opacity-40"
                  >
                    Apply Custom Edit →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Loading Processing State */}
          {isProcessing && (
            <div className="py-8 text-center space-y-3 animate-fadeIn">
              <div className="w-10 h-10 mx-auto rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center text-lg animate-spin">
                <i className="fas fa-wand-magic-sparkles"></i>
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-white">Refining your text with AI...</p>
                <p className="text-[10px] text-pink-300">Applying '{WRITE_ACTIONS.find(a => a.id === activeAction)?.label}' transformation</p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 bg-red-950/70 border border-red-500/40 rounded-xl text-xs text-red-200 space-y-2 animate-fadeIn">
              <div className="flex items-center space-x-2">
                <i className="fas fa-circle-exclamation text-red-400"></i>
                <span>{errorMessage}</span>
              </div>
              <div className="flex items-center space-x-2 pt-1">
                <button
                  onClick={() => handleExecuteAction()}
                  className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-all"
                >
                  Try Again
                </button>
                <button
                  onClick={() => setErrorMessage(null)}
                  className="px-3 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-xs font-bold transition-all"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Result Output Preview */}
          {editedResult && !isProcessing && (
            <div className="space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-pink-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <i className="fas fa-sparkles"></i>
                  <span>AI Result ({WRITE_ACTIONS.find(a => a.id === activeAction)?.label})</span>
                </span>
                <span className="text-[10px] text-gray-400 font-mono">
                  {editedResult.length} chars
                </span>
              </div>

              {/* Edited Text Display */}
              <div className="p-3.5 bg-[#090d16] border border-pink-500/40 rounded-xl text-xs sm:text-sm text-white max-h-48 overflow-y-auto custom-scrollbar leading-relaxed font-sans select-text shadow-inner">
                {editedResult}
              </div>

              {/* Action Buttons Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10">
                {/* 1. Replace Selection */}
                <button
                  onClick={handleApplyReplacement}
                  className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer col-span-2 sm:col-span-1"
                >
                  <i className="fas fa-check"></i>
                  <span>Replace</span>
                </button>

                {/* 2. Copy */}
                <button
                  onClick={handleCopy}
                  className="py-2.5 px-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
                >
                  <i className={`fas ${copied ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                {/* 3. Try Again / Re-run */}
                <button
                  onClick={() => handleExecuteAction()}
                  className="py-2.5 px-3 bg-white/10 hover:bg-pink-600/20 text-gray-300 hover:text-pink-300 font-bold text-xs rounded-xl transition-all flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
                >
                  <i className="fas fa-rotate"></i>
                  <span>Try Again</span>
                </button>

                {/* 4. Different Action */}
                <button
                  onClick={() => setEditedResult(null)}
                  className="py-2.5 px-3 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
                >
                  <i className="fas fa-list"></i>
                  <span>More Options</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WriteWithEditModal;
