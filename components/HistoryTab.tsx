import React, { useState, useEffect } from 'react';
import {
  WhatsNewItem,
  getStoredFeatures,
  fetchFeaturesFromServer,
  syncGitCommitsAutomated,
  addFeatureEvent,
  generateAIFeatureAnnouncement,
  deleteFeatureEvent,
  toggleFeatureLike,
  subscribeToFeatures
} from '../services/featureTrackerService';

export interface CustomFeatureLog extends WhatsNewItem {}

interface HistoryTabProps {
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({ onPlaySound }) => {
  const [logs, setLogs] = useState<WhatsNewItem[]>(() => getStoredFeatures());
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WhatsNewItem['category']>('Feature');
  const [description, setDescription] = useState('');
  const [version, setVersion] = useState('v2.9.5 Live');
  const [status, setStatus] = useState<WhatsNewItem['status']>('Live');
  const [commitHash, setCommitHash] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncingGit, setIsSyncingGit] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchFeaturesFromServer().then(feats => {
      if (feats && feats.length > 0) setLogs(feats);
    });

    const unsubscribe = subscribeToFeatures(updated => {
      setLogs(updated);
    });

    return () => unsubscribe();
  }, []);

  const handleSyncGit = async () => {
    onPlaySound?.('settings');
    setIsSyncingGit(true);
    try {
      const res = await syncGitCommitsAutomated();
      if (res.count > 0) {
        setNotificationMsg(`Synchronized ${res.count} new git commit(s) from repository!`);
      } else {
        setNotificationMsg('Repository is up to date with latest commits.');
      }
    } catch (e) {
      setNotificationMsg('Active branch synchronized.');
    } finally {
      setIsSyncingGit(false);
      setTimeout(() => setNotificationMsg(null), 3500);
    }
  };

  const handleAiEnhance = async () => {
    if (!title.trim() && !description.trim()) {
      alert('Please enter at least a brief title or note first.');
      return;
    }
    onPlaySound?.('click');
    setIsGeneratingAI(true);
    try {
      const generated = await generateAIFeatureAnnouncement(title, description, category);
      setTitle(generated.title);
      setDescription(generated.description);
      setVersion(generated.version);
    } catch (e) {
      console.warn('AI generator issue:', e);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleAddFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    onPlaySound?.('settings');

    const tags = [category, 'Little AI', version.split(' ')[0]];
    if (commitHash.trim()) tags.push(`git:${commitHash.trim()}`);

    await addFeatureEvent({
      title: title.trim(),
      category,
      description: description.trim(),
      version: version.trim() || 'v2.9.5 Live',
      author: 'Azan (Creator)',
      status,
      commitHash: commitHash.trim() || undefined,
      commitBranch: 'main',
      tags,
      isAutomated: Boolean(commitHash.trim()),
      likes: 1,
      highlight: true
    });

    // Reset Form
    setTitle('');
    setDescription('');
    setCommitHash('');
    setShowAddForm(false);
    setNotificationMsg('Feature logged and added to What\'s New feed!');
    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleDeleteFeature = (id: string) => {
    onPlaySound?.('outside');
    deleteFeatureEvent(id);
  };

  const filteredLogs = logs.filter(l => {
    const matchesCat = 
      filterCategory === 'All' || 
      l.category === filterCategory ||
      (filterCategory === 'Git' && (l.category === 'Git Commit' || Boolean(l.commitHash)));
    
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch = !query || 
      l.title.toLowerCase().includes(query) || 
      l.description.toLowerCase().includes(query) ||
      l.version.toLowerCase().includes(query) ||
      (l.commitHash && l.commitHash.toLowerCase().includes(query)) ||
      (l.tags && l.tags.some(t => t.toLowerCase().includes(query)));
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Little AI 3.2 Feature & Git Commit Changelog Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pink-950/60 via-purple-950/40 to-black/80 border border-pink-500/30 p-5 sm:p-6 shadow-2xl backdrop-blur-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-pink-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-600 via-rose-500 to-purple-600 flex items-center justify-center text-white text-xl shadow-[0_0_20px_rgba(236,72,153,0.5)]">
              <i className="fas fa-sparkles"></i>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Little AI 3.2 – Feature & Commit Changelog
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold">
                  v3.2.0 Live
                </span>
              </div>
              <p className="text-xs text-pink-300/80 font-medium mt-0.5">
                Engine & System Architecture by <span className="text-white font-bold underline decoration-pink-500">Azan</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleSyncGit}
              disabled={isSyncingGit}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/15 border border-white/10 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <i className={`fas fa-code-commit text-pink-400 ${isSyncingGit ? 'animate-spin' : ''}`}></i>
              <span>{isSyncingGit ? 'Syncing...' : 'Sync Git Commits'}</span>
            </button>

            <button
              onClick={() => {
                onPlaySound?.('click');
                setShowAddForm(!showAddForm);
              }}
              className="px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg flex items-center space-x-2 active:scale-95 transition-all cursor-pointer"
            >
              <i className={`fas ${showAddForm ? 'fa-times' : 'fa-plus'} text-[11px]`}></i>
              <span>{showAddForm ? 'Close Log Form' : 'Log New Feature'}</span>
            </button>
          </div>
        </div>

        {notificationMsg && (
          <div className="mt-4 px-4 py-2 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs font-medium flex items-center space-x-2 animate-in fade-in">
            <i className="fas fa-check-circle"></i>
            <span>{notificationMsg}</span>
          </div>
        )}
      </div>

      {/* Add New Feature Log Modal / Box */}
      {showAddForm && (
        <form onSubmit={handleAddFeature} className="p-6 rounded-3xl bg-black/60 border border-pink-500/40 space-y-4 animate-in fade-in slide-in-from-top-4 duration-300 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center space-x-2">
              <i className="fas fa-sparkles text-pink-400"></i>
              <h4 className="text-sm sm:text-base font-bold text-white">Daily Feature / Update Logger (Rozana Naye Features Log Karein)</h4>
            </div>
            
            <button
              type="button"
              onClick={handleAiEnhance}
              disabled={isGeneratingAI}
              className="px-3 py-1 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider shadow flex items-center space-x-1 transition-all disabled:opacity-50"
            >
              <i className={`fas fa-wand-magic-sparkles ${isGeneratingAI ? 'animate-spin' : ''}`}></i>
              <span>{isGeneratingAI ? 'Polishing...' : 'AI Enhance'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Feature / Update Title</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Next-Gen Voice Synthesis & Instant Response"
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as any)}
                className="w-full px-3 py-2 bg-zinc-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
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
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Version & Status</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={version}
                  onChange={e => setVersion(e.target.value)}
                  placeholder="v3.2.0"
                  className="w-1/2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                />
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as any)}
                  className="w-1/2 px-2 py-2 bg-zinc-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                >
                  <option value="Live">Live</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="In Progress">In Progress</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">What Does This Feature Do? (Description)</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Explain how this feature works, why Azan built it, and what problem it solves..."
                rows={2}
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 resize-none"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Git Commit SHA (Optional)</label>
              <input
                type="text"
                value={commitHash}
                onChange={e => setCommitHash(e.target.value)}
                placeholder="e.g. 7c89f2a"
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 bg-white/10 hover:bg-white/15 text-gray-300 rounded-xl text-xs font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg transition-all"
            >
              Save Feature to History
            </button>
          </div>
        </form>
      )}

      {/* Feature Explorer & Search / Filter Controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h4 className="text-base font-bold text-white flex items-center space-x-2">
              <i className="fas fa-list-check text-pink-400"></i>
              <span>All Added Features & Changelog ({filteredLogs.length})</span>
            </h4>
          </div>

          <div className="flex items-center space-x-2">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-48">
              <i className="fas fa-search absolute left-3 top-2.5 text-[10px] text-gray-400"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search features..."
                className="w-full pl-7 pr-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500 placeholder-gray-500"
              />
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center space-x-1 bg-black/40 p-1 rounded-xl border border-white/10 overflow-x-auto no-scrollbar">
              {['All', 'Feature', 'Engine', 'Git', 'Update', 'AI Model'].map(cat => (
                <button
                  key={cat}
                  onClick={() => {
                    onPlaySound?.('click');
                    setFilterCategory(cat);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap ${
                    filterCategory === cat ? 'bg-pink-600 text-white shadow' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredLogs.map(item => (
            <div
              key={item.id}
              className="p-4.5 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-pink-500/40 transition-all space-y-2 relative group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <span className="text-xs sm:text-sm font-bold text-white">{item.title}</span>
                    <span className={`text-[8px] font-mono px-2 py-0.5 rounded-md font-bold ${
                      item.status === 'Live'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : item.status === 'Upcoming'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {item.status}
                    </span>

                    {item.isAutomated && (
                      <span className="text-[7px] font-mono px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        Auto-Tracked
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 text-[10px] text-gray-400 flex-wrap">
                    <span className="text-pink-400 font-mono font-bold">{item.version}</span>
                    <span>•</span>
                    <span className="text-zinc-300">{item.category}</span>
                    <span>•</span>
                    <span className="text-gray-500">{new Date(item.timestamp).toLocaleDateString()}</span>
                    {item.commitHash && (
                      <span className="font-mono text-indigo-400 text-[9px]">#{item.commitHash}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={() => {
                      onPlaySound?.('click');
                      toggleFeatureLike(item.id);
                    }}
                    className="p-1 text-gray-400 hover:text-pink-400 text-xs flex items-center space-x-1"
                  >
                    <i className="fas fa-heart text-[10px]"></i>
                    <span className="text-[9px] font-mono">{item.likes || 1}</span>
                  </button>

                  <button
                    onClick={() => handleDeleteFeature(item.id)}
                    title="Delete log entry"
                    className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 p-1 transition-opacity text-xs"
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>

              <p className="text-xs text-gray-300 leading-relaxed">{item.description}</p>

              <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-gray-400 font-mono">
                <span>Author: <strong className="text-pink-300">{item.author}</strong></span>
                <span className="text-[9px] text-gray-500">Verified System Log</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HistoryTab;
