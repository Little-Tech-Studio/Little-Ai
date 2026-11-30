
import React, { useState, useEffect, useMemo } from 'react';
import { getFromVault } from '../services/storageService';
import { AppView } from '../types';

interface VaultItem {
  id: string;
  title?: string;
  prompt?: string;
  content?: string; 
  code?: string;
  lang?: string;
  timestamp: number;
  type: 'image' | 'doc' | 'code' | 'video' | 'app' | 'analysis';
  folderId: string;
  subCategory?: string;
}

interface VaultExplorerViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const VaultExplorerView: React.FC<VaultExplorerViewProps> = ({ onViewChange, onPlaySound }) => {
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [allData, setAllData] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewItem, setPreviewItem] = useState<VaultItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const folderConfigs = [
    { id: 'app_builds', name: 'App Build', icon: 'fa-cube', color: 'text-emerald-400', bg: 'bg-emerald-400/5', vaultKeys: ['little_ai_app_vault'] },
    { id: 'app_analysis', name: 'App Analysis', icon: 'fa-microchip', color: 'text-blue-400', bg: 'bg-blue-400/5', vaultKeys: ['little_ai_apk_analysis_history'] },
    { id: 'images', name: 'Visual Assets', icon: 'fa-images', color: 'text-rose-500', bg: 'bg-rose-500/5', vaultKeys: ['little_ai_image_gallery', 'little_ai_drawing_gallery'] },
    { id: 'docs', name: 'File Analysis', icon: 'fa-file-signature', color: 'text-blue-500', bg: 'bg-blue-500/5', vaultKeys: ['little_ai_analysis_history'] },
    { id: 'code', name: 'Source Repositories', icon: 'fa-code-branch', color: 'text-emerald-500', bg: 'bg-emerald-500/5', vaultKeys: ['little_ai_code_repo', 'little_ai_api_vault'] },
    { id: 'video', name: 'Motion Media', icon: 'fa-film', color: 'text-amber-500', bg: 'bg-amber-500/5', vaultKeys: ['little_ai_video_history'] },
  ];

  useEffect(() => {
    fetchAllVaultData();
  }, []);

  const fetchAllVaultData = async () => {
    setLoading(true);
    const aggregated: VaultItem[] = [];
    
    const promises = folderConfigs.flatMap(config => 
      config.vaultKeys.map(async key => {
        try {
          const data = await getFromVault(key);
          if (Array.isArray(data)) {
            return data.map((item: any) => ({
              id: item.id || Math.random().toString(),
              timestamp: item.timestamp || Date.now(),
              folderId: config.id,
              type: config.id as any,
              content: item.content || item.uri || item.code,
              prompt: item.prompt,
              title: item.title,
              code: item.code,
              lang: item.lang || item.stack,
              subCategory: item.subCategory || (key === 'little_ai_api_vault' ? 'API' : undefined)
            }));
          }
        } catch (e) { return []; }
        return [];
      })
    );

    const results = await Promise.all(promises);
    results.forEach(res => { if(res) aggregated.push(...res); });
    
    setAllData(aggregated.sort((a, b) => b.timestamp - a.timestamp));
    setLoading(false);
  };

  const filteredItems = useMemo(() => {
    let base = activeFolderId ? allData.filter(i => i.folderId === activeFolderId) : allData;
    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(item => 
      (item.prompt?.toLowerCase().includes(q)) || 
      (item.title?.toLowerCase().includes(q)) || 
      (item.lang?.toLowerCase().includes(q))
    );
  }, [allData, activeFolderId, searchQuery]);

  const activeConfig = folderConfigs.find(c => c.id === activeFolderId);

  const handleBack = () => {
    onPlaySound?.('click');
    if (activeFolderId) setActiveFolderId(null);
    else onViewChange(AppView.CHAT);
  };

  return (
    <div className="h-full w-full bg-transparent p-4 sm:p-6 lg:p-8 overflow-y-auto flex flex-col relative">
      <div className="mb-4 space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <button 
              onClick={handleBack}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white transition-all backdrop-blur-xl group shrink-0"
              title="Back"
            >
              <i className="fas fa-chevron-left text-[10px] group-hover:-translate-x-0.5 transition-transform"></i>
              <span className="text-xs font-bold">
                {activeFolderId ? 'Folders' : 'Back'}
              </span>
            </button>
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]"><i className="fas fa-vault"></i></div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {activeConfig ? activeConfig.name : 'Little Ai Vault v2.6'}
              </h2>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                 {allData.length} Indexed Records
              </p>
            </div>
            </div>
          </div>

          <div className="relative group w-full sm:w-64">
            <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs"></i>
            <input 
              type="text" 
              placeholder="Search assets..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:border-pink-500/50 transition-all"
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {!activeFolderId && !searchQuery ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {folderConfigs.map((folder) => {
              const itemCount = allData.filter(i => i.folderId === folder.id).length;
              return (
                <button 
                  key={folder.id} 
                  onClick={() => { onPlaySound?.('click'); setActiveFolderId(folder.id); }}
                  className="group relative bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 text-left hover:bg-white/[0.06] hover:border-white/20 transition-all duration-300 flex flex-col shadow-xl overflow-hidden"
                >
                  <div className={`w-10 h-10 rounded-xl ${folder.bg} border border-white/10 flex items-center justify-center ${folder.color} mb-3 shadow-inner group-hover:scale-105 transition-transform`}>
                    <i className={`fas ${folder.icon} text-base`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white tracking-tight mb-1">{folder.name}</h3>
                    <div className="flex items-center space-x-2">
                       <span className={`text-[10px] font-bold uppercase tracking-wider ${folder.color}`}>{itemCount} Assets</span>
                       <div className="w-1 h-1 rounded-full bg-white/20"></div>
                       <span className="text-[9px] font-medium text-gray-400 uppercase tracking-wider">Vault</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {filteredItems.map((item) => (
              <div 
                key={item.id} 
                onClick={() => { onPlaySound?.('click'); setPreviewItem(item); }}
                className="group bg-white/[0.03] border border-white/10 rounded-xl p-2.5 cursor-pointer hover:border-pink-500/40 hover:bg-white/[0.06] transition-all flex flex-col shadow-lg"
              >
                <div className="aspect-square rounded-lg bg-black/60 overflow-hidden mb-2 border border-white/5 relative">
                  {item.folderId === 'images' ? <img src={item.content} className="w-full h-full object-cover" alt="thumb" /> :
                   <div className="w-full h-full flex flex-col items-center justify-center text-gray-500">
                     <i className={`fas ${item.folderId === 'code' ? 'fa-code' : item.folderId === 'video' ? 'fa-film' : item.folderId === 'app_builds' ? 'fa-cube' : item.folderId === 'app_analysis' ? 'fa-microchip' : 'fa-file-lines'} text-xl`}></i>
                   </div>}
                </div>
                <p className="text-[10px] font-bold text-white truncate mb-0.5">{item.prompt || item.title || 'Little Ai Node'}</p>
                <p className="text-[8px] font-bold text-pink-400 uppercase tracking-wider mb-1">{item.subCategory || item.lang || 'Archive'}</p>
                <div className="flex items-center justify-between text-gray-500 text-[8px]">
                  <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                  <span>#{item.id.slice(-4)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewItem && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/95 backdrop-blur-3xl p-10 animate-in fade-in duration-300">
           <div className="w-full max-w-5xl bg-[#080808] rounded-[4rem] border border-white/10 shadow-4xl flex flex-col max-h-[90vh] overflow-hidden relative">
              <button onClick={() => { onPlaySound?.('outside'); setPreviewItem(null); }} className="absolute top-10 right-10 w-16 h-16 rounded-[1.8rem] bg-white/5 hover:bg-white/10 text-white transition-all flex items-center justify-center z-10">
                <i className="fas fa-times text-xl"></i>
              </button>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-16 md:p-24">
                 <div className="max-w-3xl mx-auto space-y-12">
                    <div>
                       <span className="text-[10px] font-black text-pink-500 uppercase tracking-[0.5em] mb-4 block">Archive Record</span>
                       <h2 className="text-4xl font-black text-white tracking-tighter leading-tight mb-4">
                         {previewItem.prompt || previewItem.title || 'Little Ai Asset'}
                       </h2>
                       <div className="flex items-center space-x-6">
                         <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{previewItem.subCategory}</p>
                         <div className="w-1.5 h-1.5 rounded-full bg-white/10"></div>
                         <p className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Logged: {new Date(previewItem.timestamp).toLocaleString()}</p>
                       </div>
                    </div>
                    <div className="bg-black/40 rounded-[3rem] border border-white/5 overflow-hidden shadow-inner">
                       {previewItem.folderId === 'images' ? <img src={previewItem.content} className="w-full h-auto" alt="p" /> :
                        previewItem.folderId === 'code' || previewItem.folderId === 'app_builds' ? <pre className="p-12 text-emerald-400 font-mono text-sm leading-relaxed whitespace-pre-wrap">{previewItem.code || previewItem.content}</pre> :
                        previewItem.folderId === 'video' ? <video src={previewItem.content} controls autoPlay className="w-full" /> :
                        <div className="p-12 text-gray-200 text-lg leading-loose whitespace-pre-wrap">{previewItem.content}</div>}
                    </div>
                    <button onClick={() => { onPlaySound?.('outside'); setPreviewItem(null); }} className="w-full bg-white text-black font-black py-6 rounded-[2rem] uppercase tracking-[0.3em] text-[11px] hover:scale-[1.02] transition-all">Close Record</button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default VaultExplorerView;
