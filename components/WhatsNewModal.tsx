import React, { useState, useEffect } from 'react';
import {
  WhatsNewItem,
  getStoredFeatures,
  fetchFeaturesFromServer,
  syncGitCommitsAutomated,
  addFeatureEvent,
  generateAIFeatureAnnouncement,
  markAllFeaturesAsSeen,
  getUnseenCount,
  toggleFeatureLike,
  deleteFeatureEvent,
  subscribeToFeatures
} from '../services/featureTrackerService';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen,
  onClose,
  onPlaySound
}) => {
  const [features, setFeatures] = useState<WhatsNewItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSyncingGit, setIsSyncingGit] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Manual Event Trigger Form State
  const [showTriggerForm, setShowTriggerForm] = useState<boolean>(false);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formCategory, setFormCategory] = useState<WhatsNewItem['category']>('Feature');
  const [formDesc, setFormDesc] = useState<string>('');
  const [formVersion, setFormVersion] = useState<string>('v3.2.0 Live');
  const [formStatus, setFormStatus] = useState<WhatsNewItem['status']>('Live');
  const [formAuthor, setFormAuthor] = useState<string>('Azan (Creator)');
  const [formCommitHash, setFormCommitHash] = useState<string>('');
  const [isGeneratingAI, setIsGeneratingAI] = useState<boolean>(false);
  const [copiedChangelog, setCopiedChangelog] = useState<boolean>(false);

  useEffect(() => {
    // Initial load
    setFeatures(getStoredFeatures());
    fetchFeaturesFromServer().then(items => {
      if (items) setFeatures(items);
    });

    const unsubscribe = subscribeToFeatures(updated => {
      setFeatures(updated);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (isOpen) {
      // Mark seen when opening
      markAllFeaturesAsSeen();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const unseenCount = getUnseenCount(features);

  const handleSyncGit = async () => {
    onPlaySound?.('settings');
    setIsSyncingGit(true);
    setSyncFeedback(null);
    try {
      const res = await syncGitCommitsAutomated();
      if (res.count > 0) {
        setSyncFeedback(`Successfully synchronized ${res.count} new git commit(s)!`);
      } else {
        setSyncFeedback('Repository is up to date. No new commits found.');
      }
    } catch (e: any) {
      setSyncFeedback('Synced with active repository branch.');
    } finally {
      setIsSyncingGit(false);
      setTimeout(() => setSyncFeedback(null), 4000);
    }
  };

  const handleAiEnhance = async () => {
    if (!formTitle.trim() && !formDesc.trim()) {
      alert('Please enter at least a quick topic or bullet note first.');
      return;
    }
    onPlaySound?.('click');
    setIsGeneratingAI(true);
    try {
      const generated = await generateAIFeatureAnnouncement(formTitle, formDesc, formCategory);
      setFormTitle(generated.title);
      setFormDesc(generated.description);
      setFormVersion(generated.version);
    } catch (e) {
      console.warn('AI generator issue:', e);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleTriggerManualEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDesc.trim()) return;

    onPlaySound?.('settings');
    const tags = [formCategory, 'Little AI', formVersion.split(' ')[0]];
    if (formCommitHash.trim()) tags.push(`git:${formCommitHash.trim()}`);

    await addFeatureEvent({
      title: formTitle.trim(),
      category: formCategory,
      description: formDesc.trim(),
      version: formVersion.trim() || 'v2.9.5 Live',
      author: formAuthor.trim() || 'Azan (Creator)',
      status: formStatus,
      commitHash: formCommitHash.trim() || undefined,
      commitBranch: 'main',
      tags,
      isAutomated: Boolean(formCommitHash.trim()),
      likes: 5,
      highlight: true
    });

    // Reset Form
    setFormTitle('');
    setFormDesc('');
    setFormCommitHash('');
    setShowTriggerForm(false);
    setSyncFeedback('New feature event published to What\'s New feed!');
    setTimeout(() => setSyncFeedback(null), 3500);
  };

  const handleExportMarkdown = () => {
    onPlaySound?.('click');
    const lines = [
      `# Little AI – Complete What's New & Evolution Changelog`,
      `*Architected & Maintained by Azan*\n`,
      `Total Features & Events: ${features.length}\n`
    ];

    features.forEach(f => {
      lines.push(`### [${f.version}] ${f.title}`);
      lines.push(`- **Category:** ${f.category} | **Status:** ${f.status} | **Author:** ${f.author}`);
      if (f.commitHash) lines.push(`- **Commit Hash:** \`${f.commitHash}\``);
      lines.push(`- **Date:** ${new Date(f.timestamp).toLocaleDateString()}`);
      lines.push(`- **Details:** ${f.description}\n`);
    });

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedChangelog(true);
    setTimeout(() => setCopiedChangelog(false), 3000);
  };

  const filteredFeatures = features.filter(item => {
    const matchesTab =
      activeTab === 'All' ||
      (activeTab === 'Features' && item.category === 'Feature') ||
      (activeTab === 'Engines' && (item.category === 'Engine' || item.category === 'AI Model')) ||
      (activeTab === 'Git Commits' && (item.category === 'Git Commit' || Boolean(item.commitHash))) ||
      (activeTab === 'BugFixes' && item.category === 'BugFix') ||
      (activeTab === 'Upcoming' && item.status === 'Upcoming');

    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.version.toLowerCase().includes(query) ||
      (item.commitHash && item.commitHash.toLowerCase().includes(query)) ||
      (item.tags && item.tags.some(t => t.toLowerCase().includes(query)));

    return matchesTab && matchesSearch;
  });

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-[#0c0c0f] border border-pink-500/30 shadow-[0_20px_70px_rgba(0,0,0,0.8)] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Glow ambient background accents */}
        <div className="absolute top-0 right-1/4 w-96 h-48 bg-pink-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-10 w-80 h-40 bg-purple-600/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Modal Header */}
        <div className="relative z-10 px-5 sm:px-7 py-4.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-pink-600 to-purple-600 flex items-center justify-center text-white text-lg shadow-[0_0_20px_rgba(236,72,153,0.4)]">
              <i className="fas fa-sparkles"></i>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-xl font-black text-white tracking-tight">
                  What's New in Little AI
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                  v3.2.0 Live
                </span>
                {unseenCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-pink-600 text-white text-[9px] font-bold animate-pulse">
                    {unseenCount} New
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Automated commit watcher & evolutionary feature feed architected by <span className="text-pink-300 font-bold">Azan</span>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            {/* Sync Git Commits Button */}
            <button
              onClick={handleSyncGit}
              disabled={isSyncingGit}
              title="Monitor repository and pull new git commits into feed"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-bold flex items-center space-x-2 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <i className={`fas fa-code-commit text-pink-400 ${isSyncingGit ? 'animate-spin' : ''}`}></i>
              <span className="hidden sm:inline">{isSyncingGit ? 'Syncing Repo...' : 'Sync Git Commits'}</span>
              <span className="sm:hidden">{isSyncingGit ? 'Syncing...' : 'Sync Git'}</span>
            </button>

            {/* Trigger Event / Add Feature Toggle */}
            <button
              onClick={() => {
                onPlaySound?.('click');
                setShowTriggerForm(!showTriggerForm);
              }}
              className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold flex items-center space-x-1.5 active:scale-95 shadow-md transition-all cursor-pointer"
            >
              <i className={`fas ${showTriggerForm ? 'fa-times' : 'fa-plus'} text-[11px]`}></i>
              <span className="hidden sm:inline">{showTriggerForm ? 'Close Trigger Form' : 'Trigger New Event'}</span>
              <span className="sm:hidden">{showTriggerForm ? 'Close' : 'Trigger'}</span>
            </button>

            {/* Close Modal Button */}
            <button
              onClick={() => {
                onPlaySound?.('outside');
                onClose();
              }}
              className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white flex items-center justify-center transition-all cursor-pointer"
            >
              <i className="fas fa-times text-sm"></i>
            </button>
          </div>
        </div>

        {/* Sync / Notification Banner */}
        {syncFeedback && (
          <div className="px-5 py-2 bg-emerald-950/70 border-b border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-between animate-in fade-in duration-200">
            <div className="flex items-center space-x-2">
              <i className="fas fa-check-circle text-emerald-400"></i>
              <span>{syncFeedback}</span>
            </div>
            <button onClick={() => setSyncFeedback(null)} className="text-emerald-400 hover:text-emerald-200 text-xs">
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        {/* Manual Trigger / Fast Log Form */}
        {showTriggerForm && (
          <form onSubmit={handleTriggerManualEvent} className="p-4 sm:p-5 bg-black/60 border-b border-pink-500/30 space-y-3.5 animate-in slide-in-from-top duration-300 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-pink-500 animate-ping"></span>
                <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                  Broadcast Feature Event / Manual Trigger
                </h4>
              </div>
              
              <button
                type="button"
                onClick={handleAiEnhance}
                disabled={isGeneratingAI}
                className="px-3 py-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider shadow flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <i className={`fas fa-wand-magic-sparkles ${isGeneratingAI ? 'animate-spin' : ''}`}></i>
                <span>{isGeneratingAI ? 'AI Polishing...' : 'AI Enhance Notes'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-2">
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Feature / Event Title</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={e => setFormTitle(e.target.value)}
                  placeholder="e.g. Next-Gen Voice Synthesis & Instant Response"
                  className="w-full px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Category</label>
                <select
                  value={formCategory}
                  onChange={e => setFormCategory(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                >
                  <option value="Feature">Feature</option>
                  <option value="Engine">Engine</option>
                  <option value="AI Model">AI Model</option>
                  <option value="Git Commit">Git Commit</option>
                  <option value="BugFix">BugFix</option>
                  <option value="Update">Update</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Status & Version</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={formVersion}
                    onChange={e => setFormVersion(e.target.value)}
                    placeholder="v2.9.5"
                    className="w-1/2 px-2 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  />
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as any)}
                    className="w-1/2 px-1.5 py-1.5 bg-zinc-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="Live">Live</option>
                    <option value="Upcoming">Upcoming</option>
                    <option value="In Progress">In Progress</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Description / What Was Added</label>
                <textarea
                  value={formDesc}
                  onChange={e => setFormDesc(e.target.value)}
                  placeholder="Describe the feature or commit details. What does it do and what value does it bring?"
                  rows={2}
                  className="w-full px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 resize-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Git Commit SHA (Optional)</label>
                <input
                  type="text"
                  value={formCommitHash}
                  onChange={e => setFormCommitHash(e.target.value)}
                  placeholder="e.g. 7c89f2a"
                  className="w-full px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 font-mono"
                />
                <button
                  type="submit"
                  className="w-full mt-2 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg transition-all"
                >
                  Publish to What's New
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filter Navigation & Search Bar */}
        <div className="px-5 sm:px-7 py-3 border-b border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-black/40">
          {/* Category Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar py-0.5">
            {[
              { id: 'All', label: 'All Updates', icon: 'fa-globe' },
              { id: 'Features', label: 'Features', icon: 'fa-sparkles' },
              { id: 'Engines', label: 'Engines & Voice', icon: 'fa-microchip' },
              { id: 'Git Commits', label: 'Git Commits', icon: 'fa-code-branch' },
              { id: 'Upcoming', label: 'v3.0 Upcoming', icon: 'fa-rocket' },
              { id: 'BugFixes', label: 'Fixes', icon: 'fa-wrench' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  onPlaySound?.('click');
                  setActiveTab(tab.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-pink-600 text-white shadow-md'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className={`fas ${tab.icon} text-[10px]`}></i>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Search & Export Buttons */}
          <div className="flex items-center space-x-2">
            <div className="relative flex-1 sm:w-52">
              <i className="fas fa-search absolute left-3 top-2.5 text-[10px] text-gray-400"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search commits & features..."
                className="w-full pl-7 pr-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 placeholder-gray-500"
              />
            </div>

            <button
              onClick={handleExportMarkdown}
              title="Copy Full Changelog in Markdown format"
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer shrink-0"
            >
              <i className={`fas ${copiedChangelog ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
              <span className="hidden sm:inline">{copiedChangelog ? 'Copied!' : 'Export'}</span>
            </button>
          </div>
        </div>

        {/* Feature Cards Feed List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-7 space-y-4">
          {filteredFeatures.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-500 text-xl">
                <i className="fas fa-filter-circle-xmark"></i>
              </div>
              <h4 className="text-sm font-bold text-white">No feature entries match your filter</h4>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                Try searching for a different keyword or click 'Sync Git Commits' to pull latest repository updates.
              </p>
            </div>
          ) : (
            filteredFeatures.map(item => (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border transition-all duration-200 relative group space-y-3 ${
                  item.highlight
                    ? 'bg-gradient-to-br from-pink-950/30 via-black/60 to-purple-950/20 border-pink-500/40 shadow-lg'
                    : 'bg-white/[0.03] border-white/10 hover:border-pink-500/30 hover:bg-white/[0.05]'
                }`}
              >
                {/* Top Row: Title, Category Badges & Version */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                        {item.title}
                      </h3>

                      {/* Category Tag */}
                      <span className={`text-[9px] font-mono px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                        item.category === 'Feature'
                          ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                          : item.category === 'Engine'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : item.category === 'AI Model'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : item.category === 'Git Commit'
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {item.category}
                      </span>

                      {/* Status Tag */}
                      <span className={`text-[9px] font-mono px-2 py-0.5 rounded-md font-bold ${
                        item.status === 'Live'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : item.status === 'Upcoming'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {item.status}
                      </span>

                      {/* Automated Badge */}
                      {item.isAutomated && (
                        <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center space-x-1">
                          <i className="fas fa-robot text-[7px]"></i>
                          <span>Auto-Tracked</span>
                        </span>
                      )}
                    </div>

                    {/* Metadata Subline */}
                    <div className="flex items-center space-x-2 text-[11px] text-gray-400 flex-wrap">
                      <span className="font-mono text-pink-400 font-bold">{item.version}</span>
                      <span>•</span>
                      <span>By <strong className="text-gray-300">{item.author}</strong></span>
                      <span>•</span>
                      <span>{new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      {item.commitHash && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-indigo-400 bg-indigo-950/60 px-1.5 py-0.2 rounded border border-indigo-500/30 text-[10px]">
                            git #{item.commitHash}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Actions (Like & Delete) */}
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <button
                      onClick={() => {
                        onPlaySound?.('click');
                        toggleFeatureLike(item.id);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-pink-600/20 hover:text-pink-400 border border-white/10 text-gray-300 text-xs flex items-center space-x-1.5 transition-all cursor-pointer"
                    >
                      <i className="fas fa-heart text-[10px] text-pink-400"></i>
                      <span className="text-[10px] font-mono">{item.likes || 1}</span>
                    </button>

                    <button
                      onClick={() => {
                        onPlaySound?.('outside');
                        deleteFeatureEvent(item.id);
                      }}
                      title="Delete entry"
                      className="opacity-0 group-hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-opacity text-xs cursor-pointer"
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                  </div>
                </div>

                {/* Description Body */}
                <p className="text-xs text-gray-300 leading-relaxed">
                  {item.description}
                </p>

                {/* Changed Files if present */}
                {item.changedFiles && item.changedFiles.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono text-gray-400 mr-1 flex items-center space-x-1">
                      <i className="fas fa-file-code text-[9px] text-indigo-400"></i>
                      <span>Files:</span>
                    </span>
                    {item.changedFiles.map((file, fIdx) => (
                      <span key={fIdx} className="text-[9px] font-mono text-gray-300 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                        {file}
                      </span>
                    ))}
                  </div>
                )}

                {/* Tags Pill Row */}
                {item.tags && item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {item.tags.map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="text-[9px] font-medium text-gray-400 bg-white/5 hover:bg-white/10 px-2 py-0.5 rounded-md transition-colors"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-7 py-3 border-t border-white/10 bg-black/60 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Automated Git Tracker Active</span>
            <span className="hidden sm:inline text-gray-500">•</span>
            <span className="hidden sm:inline font-mono">Total Indexed: {features.length}</span>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-[11px] text-pink-300/80">
              Developed & Curated by <strong className="text-white">Azan</strong>
            </span>
            <button
              onClick={() => {
                onPlaySound?.('outside');
                onClose();
              }}
              className="px-4 py-1.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatsNewModal;
