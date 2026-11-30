import React, { useState } from 'react';

interface ComponentLibrarySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertComponent: (codeSnippet: string, componentName: string) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export interface UIBlock {
  id: string;
  name: string;
  category: 'layout' | 'cards' | 'forms' | 'firebase' | 'media';
  icon: string;
  description: string;
  codeSnippet: string;
}

export const UI_BLOCKS: UIBlock[] = [
  {
    id: 'header_nav',
    name: 'Header & Navigation Bar',
    category: 'layout',
    icon: 'fa-compass',
    description: 'Responsive navbar with logo, search input, and profile avatar',
    codeSnippet: `<!-- Responsive App Header -->
<nav className="flex items-center justify-between px-6 py-4 bg-slate-900 border-b border-slate-800 rounded-2xl mb-6 shadow-lg">
  <div className="flex items-center space-x-3">
    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black text-lg">
      <i className="fas fa-cube"></i>
    </div>
    <span className="text-base font-black tracking-tight text-white uppercase">App Studio</span>
  </div>
  <div className="flex items-center space-x-3">
    <button className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase rounded-xl transition-all shadow-md">
      Action
    </button>
  </div>
</nav>`
  },
  {
    id: 'hero_card',
    name: 'Hero Welcome Banner',
    category: 'cards',
    icon: 'fa-crown',
    description: 'High-impact gradient hero banner with action buttons',
    codeSnippet: `<!-- Hero Banner Card -->
<div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-900/40 via-teal-900/30 to-slate-900 p-8 border border-emerald-500/20 shadow-2xl mb-6">
  <div className="relative z-10 max-w-xl space-y-3">
    <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
      Little Nova Studio Production Ready
    </span>
    <h2 className="text-2xl font-black text-white tracking-tight">Build Smarter Apps In Record Time</h2>
    <p className="text-xs text-slate-300 leading-relaxed">
      Empower your workflow with live compiled views, Firebase synchronization, and modern mobile app UI components.
    </p>
    <div className="flex items-center space-x-3 pt-2">
      <button className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg hover:bg-emerald-400 transition-all">
        Get Started
      </button>
      <button className="px-5 py-2.5 bg-slate-800 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-700 border border-slate-700 transition-all">
        Documentation
      </button>
    </div>
  </div>
</div>`
  },
  {
    id: 'form_input',
    name: 'Interactive Form Input',
    category: 'forms',
    icon: 'fa-paper-plane',
    description: 'Clean text input with icon, submit button, and status indicator',
    codeSnippet: `<!-- Form Input Section -->
<div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl mb-6 space-y-3 shadow-xl">
  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
    Submit Data Request
  </label>
  <div className="flex items-center space-x-2">
    <input 
      type="text" 
      placeholder="Enter your task or prompt..." 
      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500/50 transition-all"
    />
    <button className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl transition-all shadow-md shrink-0">
      Submit
    </button>
  </div>
</div>`
  },
  {
    id: 'stat_grid',
    name: 'Metrics & Analytics Grid',
    category: 'cards',
    icon: 'fa-chart-pie',
    description: '3-card metric dashboard row with live numbers and trends',
    codeSnippet: `<!-- Metric Stat Cards -->
<div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
  <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-1">
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Active Users</p>
    <div className="flex items-baseline justify-between">
      <span className="text-2xl font-black text-white">12,480</span>
      <span className="text-xs font-bold text-emerald-400">+14.2%</span>
    </div>
  </div>
  <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-1">
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Firebase Syncs</p>
    <div className="flex items-baseline justify-between">
      <span className="text-2xl font-black text-emerald-400">99.98%</span>
      <span className="text-xs font-bold text-emerald-400">Stable</span>
    </div>
  </div>
  <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-1">
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Storage Usage</p>
    <div className="flex items-baseline justify-between">
      <span className="text-2xl font-black text-amber-400">1.2 GB</span>
      <span className="text-xs font-bold text-slate-400">of 100 GB</span>
    </div>
  </div>
</div>`
  },
  {
    id: 'firebase_card',
    name: 'Firebase Firestore Data Sync Box',
    category: 'firebase',
    icon: 'fa-fire',
    description: 'Live Firestore database connection card with read/write status',
    codeSnippet: `<!-- Firebase Firestore Backend Controller -->
<div className="bg-slate-900/90 border border-amber-500/30 p-5 rounded-2xl mb-6 space-y-3 shadow-xl">
  <div className="flex items-center justify-between">
    <div className="flex items-center space-x-2">
      <i className="fas fa-fire text-amber-500 text-lg"></i>
      <span className="text-xs font-black text-white uppercase tracking-wider">Firestore DB Sync</span>
    </div>
    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-mono">
      Connected
    </span>
  </div>
  <p className="text-xs text-slate-400">
    Automatically reads and persists real-time document snapshots across user sessions.
  </p>
  <div className="flex items-center space-x-2 pt-1">
    <button 
      onClick={() => { if(window.db) window.db.collection('user_items').add({ timestamp: Date.now() }); }} 
      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase rounded-xl transition-all shadow-md"
    >
      Save Document
    </button>
  </div>
</div>`
  },
  {
    id: 'spotify_embed',
    name: 'Embedded Audio Player',
    category: 'media',
    icon: 'fa-music',
    description: 'Embedded audio player card for background focus music',
    codeSnippet: `<!-- Embedded Focus Music Player Card -->
<div className="bg-slate-900 border border-emerald-500/20 p-4 rounded-2xl mb-6 space-y-2 shadow-xl">
  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
    <span className="flex items-center space-x-2">
      <i className="fab fa-spotify text-emerald-400 text-base"></i>
      <span>Focus & Coding Audio</span>
    </span>
    <span className="text-[9px] text-emerald-400 uppercase font-mono">128 kbps</span>
  </div>
  <div className="rounded-xl overflow-hidden">
    <iframe src="https://open.spotify.com/embed/playlist/37i9dQZF1DX8U2C1feE8L4?utm_source=generator&theme=0" width="100%" height="80" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
  </div>
</div>`
  }
];

export const ComponentLibrarySidebar: React.FC<ComponentLibrarySidebarProps> = ({
  isOpen,
  onClose,
  onInsertComponent,
  onPlaySound
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'layout' | 'cards' | 'forms' | 'firebase' | 'media'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  if (!isOpen) return null;

  const filteredBlocks = UI_BLOCKS.filter(b => {
    const matchesCategory = selectedCategory === 'all' || b.category === selectedCategory;
    const matchesSearch = b.name.toLowerCase().includes(searchTerm.toLowerCase()) || b.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleDragStart = (e: React.DragEvent, block: UIBlock) => {
    e.dataTransfer.setData('text/plain', block.codeSnippet);
    e.dataTransfer.setData('application/json', JSON.stringify(block));
    onPlaySound?.('click');
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[2200] w-80 sm:w-96 bg-[#0a0a0d]/95 border-l border-white/10 shadow-4xl backdrop-blur-2xl flex flex-col animate-in slide-in-from-right duration-300">
      
      {/* Top Header */}
      <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <i className="fas fa-shapes text-lg"></i>
          </div>
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">UI Component Blocks</h3>
            <p className="text-[9px] text-gray-400">Drag or click to insert code snippets</p>
          </div>
        </div>
        <button
          onClick={() => { onPlaySound?.('outside'); onClose(); }}
          className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all"
        >
          <i className="fas fa-times text-xs"></i>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="p-4 space-y-3 border-b border-white/5 bg-black/20">
        <div className="relative">
          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-500"></i>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search UI components..."
            className="w-full bg-black/60 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-gray-600 outline-none focus:border-emerald-500/50"
          />
        </div>

        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-1">
          {(['all', 'layout', 'cards', 'forms', 'firebase', 'media'] as const).map(cat => (
            <button
              key={cat}
              onClick={() => { onPlaySound?.('click'); setSelectedCategory(cat); }}
              className={`px-3 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider shrink-0 transition-all border ${
                selectedCategory === cat
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm'
                  : 'bg-white/5 text-gray-400 border-white/5 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Component Cards List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
        {filteredBlocks.map((block) => (
          <div
            key={block.id}
            draggable
            onDragStart={(e) => handleDragStart(e, block)}
            className="p-4 bg-white/5 border border-white/10 hover:border-emerald-500/40 rounded-2xl transition-all cursor-grab active:cursor-grabbing group space-y-2 hover:bg-white/10 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <i className={`fas ${block.icon} text-xs`}></i>
                </div>
                <h4 className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">{block.name}</h4>
              </div>
              <span className="text-[8px] font-mono text-gray-500 uppercase bg-black/40 px-2 py-0.5 rounded-full border border-white/5">
                {block.category}
              </span>
            </div>

            <p className="text-[10px] text-gray-400 leading-relaxed">{block.description}</p>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[8px] text-emerald-400/80 font-mono flex items-center space-x-1">
                <i className="fas fa-hand-pointer text-[8px]"></i>
                <span>Drag to editor</span>
              </span>
              <button
                onClick={() => {
                  onPlaySound?.('click');
                  onInsertComponent(block.codeSnippet, block.name);
                }}
                className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[9px] uppercase tracking-wider rounded-lg transition-all shadow-md flex items-center space-x-1"
              >
                <i className="fas fa-plus text-[8px]"></i>
                <span>Insert</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Hint */}
      <div className="p-3 bg-black/60 border-t border-white/5 text-[9px] text-gray-500 text-center font-mono">
        💡 Drag component onto code area or click "Insert" to append code block
      </div>

    </div>
  );
};
