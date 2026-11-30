import React, { useState, useEffect } from 'react';
import { AppView, ScheduledSocialPost, SocialAccountLink } from '../types';
import { 
  getSocialAccounts, 
  subscribeToSocialAccounts, 
  toggleAccountLink, 
  updateSocialAccount,
  getScheduledPosts, 
  subscribeToScheduledPosts, 
  scheduleNewSocialPost, 
  publishPostImmediately, 
  deleteScheduledPost 
} from '../services/agentService';

interface SocialLinkViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const SocialLinkView: React.FC<SocialLinkViewProps> = ({
  onViewChange,
  onPlaySound
}) => {
  const [accounts, setAccounts] = useState<SocialAccountLink[]>([]);
  const [posts, setPosts] = useState<ScheduledSocialPost[]>([]);
  const [activeTab, setActiveTab] = useState<'scheduler' | 'scheduled' | 'published' | 'accounts'>('scheduler');

  // Form State
  const [caption, setCaption] = useState('');
  const [platform, setPlatform] = useState<ScheduledSocialPost['platform']>('both');
  const [mediaType, setMediaType] = useState<'text' | 'image' | 'video'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [scheduleDateTime, setScheduleDateTime] = useState(() => {
    const d = new Date(Date.now() + 3600000 * 2);
    return d.toISOString().slice(0, 16);
  });
  const [isEnhancingAI, setIsEnhancingAI] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  // Edit Account Modal
  const [editingPlatform, setEditingPlatform] = useState<'whatsapp' | 'instagram' | null>(null);
  const [inputHandle, setInputHandle] = useState('');

  useEffect(() => {
    const unsubAccounts = subscribeToSocialAccounts(setAccounts);
    const unsubPosts = subscribeToScheduledPosts(setPosts);
    return () => {
      unsubAccounts();
      unsubPosts();
    };
  }, []);

  const showNotification = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleAiEnhanceCaption = () => {
    if (!caption.trim()) {
      setCaption('✨ Check out our latest project powered by My AI v3.2! High-performance AI scheduling, media organization, and zero-latency execution. 🚀💻 #MyAI #TechInnovation #Autonomous');
      return;
    }
    onPlaySound?.('click');
    setIsEnhancingAI(true);
    setTimeout(() => {
      setCaption(prev => `${prev.trim()}\n\n🌟 Optimized & Scheduled via My AI v3.2 Engine. #FutureTech #MyAI #Automation`);
      setIsEnhancingAI(false);
      showNotification('Caption enhanced with engaging hooks and hashtags!');
    }, 800);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;

    onPlaySound?.('click');
    scheduleNewSocialPost({
      platform,
      caption: caption.trim(),
      mediaType,
      mediaUrl: mediaUrl.trim() || undefined,
      scheduledTime: new Date(scheduleDateTime).toISOString(),
      status: 'scheduled',
      autoAiEnhanced: true
    });

    setCaption('');
    setMediaUrl('');
    setActiveTab('scheduled');
    showNotification(`Post scheduled for ${new Date(scheduleDateTime).toLocaleString()}!`);
  };

  const handlePublishNow = (id: string) => {
    onPlaySound?.('click');
    publishPostImmediately(id);
    showNotification('Post broadcasted immediately to connected platforms!');
  };

  const handleDelete = (id: string) => {
    onPlaySound?.('outside');
    deleteScheduledPost(id);
    showNotification('Scheduled post removed.');
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlatform || !inputHandle.trim()) return;
    onPlaySound?.('click');
    updateSocialAccount(editingPlatform, {
      accountHandle: inputHandle.trim(),
      phoneNumber: editingPlatform === 'whatsapp' ? inputHandle.trim() : undefined,
      isLinked: true,
      status: 'active'
    });
    setEditingPlatform(null);
    setInputHandle('');
    showNotification(`${editingPlatform === 'whatsapp' ? 'WhatsApp' : 'Instagram'} account updated!`);
  };

  const whatsappAccount = accounts.find(a => a.platform === 'whatsapp') || {
    platform: 'whatsapp',
    isLinked: true,
    accountHandle: '+92 328 9049000',
    status: 'active',
    lastSync: 'Just now',
    permissions: ['Send Reminders', 'Post Status', 'Access Media']
  };

  const instagramAccount = accounts.find(a => a.platform === 'instagram') || {
    platform: 'instagram',
    isLinked: true,
    accountHandle: '@my_ai_official_pk',
    status: 'active',
    lastSync: '5 mins ago',
    permissions: ['Post Photos', 'Publish Reels', 'Auto-Reply']
  };

  const scheduledPosts = posts.filter(p => p.status === 'scheduled');
  const publishedPosts = posts.filter(p => p.status === 'published');

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-8 text-white relative custom-scrollbar pb-24">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b border-white/10 pb-5">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]">
            <i className="fas fa-share-nodes"></i>
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Social Link & Auto-Post Hub
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap">
                My AI v3.2 Engine
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Link WhatsApp & Instagram, schedule automated posts & let My AI manage content and reminders
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.AGENTIC_DASHBOARD); }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center space-x-2 transition-all cursor-pointer"
          >
            <i className="fas fa-robot text-pink-400"></i>
            <span>Agent Dashboard</span>
          </button>

          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CALENDAR_SYNC); }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center space-x-2 transition-all cursor-pointer"
          >
            <i className="fas fa-calendar-alt text-sky-400"></i>
            <span>Calendar Sync</span>
          </button>
        </div>
      </div>

      {notificationMsg && (
        <div className="mb-6 px-4 py-2.5 rounded-2xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center space-x-2 shadow-xl animate-in fade-in">
          <i className="fas fa-check-circle"></i>
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* Linked Accounts Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {/* WhatsApp Card */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-950/40 via-black/50 to-black/80 border border-emerald-500/30 backdrop-blur-xl relative overflow-hidden space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-lg">
                <i className="fab fa-whatsapp"></i>
              </div>
              <div>
                <h3 className="text-sm font-black text-white">WhatsApp Integration</h3>
                <p className="text-[11px] text-gray-300 font-mono">{whatsappAccount.accountHandle}</p>
              </div>
            </div>

            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              whatsappAccount.isLinked 
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                : 'bg-zinc-800 text-gray-400 border border-white/10'
            }`}>
              {whatsappAccount.isLinked ? '● CONNECTED' : 'DISCONNECTED'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {whatsappAccount.permissions.map((perm, pi) => (
              <span key={pi} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[9px] text-gray-300 font-mono">
                ✓ {perm}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
            <span className="text-gray-400 text-[10px]">Last synced: {whatsappAccount.lastSync}</span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  setEditingPlatform('whatsapp');
                  setInputHandle(whatsappAccount.accountHandle || '');
                }}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-200 cursor-pointer"
              >
                Edit Number
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); toggleAccountLink('whatsapp'); }}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                  whatsappAccount.isLinked ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30' : 'bg-emerald-600 text-white'
                }`}
              >
                {whatsappAccount.isLinked ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        </div>

        {/* Instagram Card */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-purple-950/40 via-pink-950/30 to-black/80 border border-pink-500/30 backdrop-blur-xl relative overflow-hidden space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-500/20 to-purple-500/20 text-pink-400 border border-pink-500/40 flex items-center justify-center text-lg">
                <i className="fab fa-instagram"></i>
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Instagram Creator Hub</h3>
                <p className="text-[11px] text-gray-300 font-mono">{instagramAccount.accountHandle}</p>
              </div>
            </div>

            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              instagramAccount.isLinked 
                ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40' 
                : 'bg-zinc-800 text-gray-400 border border-white/10'
            }`}>
              {instagramAccount.isLinked ? '● CONNECTED' : 'DISCONNECTED'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {instagramAccount.permissions.map((perm, pi) => (
              <span key={pi} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[9px] text-gray-300 font-mono">
                ✓ {perm}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
            <span className="text-gray-400 text-[10px]">Last synced: {instagramAccount.lastSync}</span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  setEditingPlatform('instagram');
                  setInputHandle(instagramAccount.accountHandle || '');
                }}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-200 cursor-pointer"
              >
                Edit Handle
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); toggleAccountLink('instagram'); }}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                  instagramAccount.isLinked ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30' : 'bg-pink-600 text-white'
                }`}
              >
                {instagramAccount.isLinked ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 border-b border-white/10 pb-3 mb-6">
        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('scheduler'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'scheduler' ? 'bg-pink-600 text-white shadow-lg' : 'text-gray-400 hover:bg-white/5'
          }`}
        >
          <i className="fas fa-pen-to-square"></i>
          <span>Schedule Automated Post</span>
        </button>

        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('scheduled'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'scheduled' ? 'bg-pink-600 text-white shadow-lg' : 'text-gray-400 hover:bg-white/5'
          }`}
        >
          <i className="fas fa-clock"></i>
          <span>Upcoming Queue ({scheduledPosts.length})</span>
        </button>

        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('published'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'published' ? 'bg-pink-600 text-white shadow-lg' : 'text-gray-400 hover:bg-white/5'
          }`}
        >
          <i className="fas fa-check-circle"></i>
          <span>Published ({publishedPosts.length})</span>
        </button>
      </div>

      {/* Tab 1: New Post Scheduler */}
      {activeTab === 'scheduler' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleScheduleSubmit} className="lg:col-span-8 p-6 rounded-3xl bg-[#0e0e14] border border-white/10 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <i className="fas fa-calendar-plus text-pink-400"></i>
                <span>Automated Post Composer</span>
              </h3>

              <button
                type="button"
                onClick={handleAiEnhanceCaption}
                disabled={isEnhancingAI}
                className="px-3 py-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-[10px] font-bold uppercase tracking-wider rounded-lg shadow flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <i className={`fas fa-wand-magic-sparkles ${isEnhancingAI ? 'animate-spin' : ''}`}></i>
                <span>{isEnhancingAI ? 'Enhancing...' : 'Draft with My AI'}</span>
              </button>
            </div>

            {/* Target Platform Selector */}
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-2">
                Target Platform(s)
              </label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPlatform('both')}
                  className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    platform === 'both' ? 'bg-pink-600 text-white border-pink-500 shadow-md' : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <i className="fas fa-arrows-split-up-and-left text-sm"></i>
                  <span>Both (WA + IG)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPlatform('whatsapp')}
                  className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    platform === 'whatsapp' ? 'bg-emerald-600 text-white border-emerald-500 shadow-md' : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <i className="fab fa-whatsapp text-sm"></i>
                  <span>WhatsApp Only</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPlatform('instagram')}
                  className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    platform === 'instagram' ? 'bg-purple-600 text-white border-purple-500 shadow-md' : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <i className="fab fa-instagram text-sm"></i>
                  <span>Instagram Only</span>
                </button>
              </div>
            </div>

            {/* Caption Textarea */}
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">
                Post Message & Caption
              </label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write your post caption, update, announcement, or ask My AI to draft it step by step..."
                rows={4}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-xs text-white focus:outline-none focus:border-pink-500 resize-none leading-relaxed"
                required
              />
            </div>

            {/* Media Attachment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">Media Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMediaType('text')}
                    className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      mediaType === 'text' ? 'bg-white/20 text-white border-white/30' : 'bg-white/5 text-gray-400 border-white/10'
                    }`}
                  >
                    Text Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaType('image')}
                    className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      mediaType === 'image' ? 'bg-pink-600 text-white border-pink-500' : 'bg-white/5 text-gray-400 border-white/10'
                    }`}
                  >
                    Image Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaType('video')}
                    className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      mediaType === 'video' ? 'bg-purple-600 text-white border-purple-500' : 'bg-white/5 text-gray-400 border-white/10'
                    }`}
                  >
                    Video Reel
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">
                  Schedule Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduleDateTime}
                  onChange={(e) => setScheduleDateTime(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  required
                />
              </div>
            </div>

            {mediaType !== 'text' && (
              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">
                  {mediaType === 'video' ? 'Video Media URL (from 100GB Vault or Web)' : 'Image Media URL'}
                </label>
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/... or vault storage link"
                  className="w-full px-3.5 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                />
              </div>
            )}

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-white/10">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 via-rose-500 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg flex items-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <i className="fas fa-clock text-xs"></i>
                <span>Schedule Automated Post</span>
              </button>
            </div>
          </form>

          {/* Right Preview Card */}
          <div className="lg:col-span-4 space-y-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Live Feed Preview
            </span>

            <div className="p-4 rounded-3xl bg-black/60 border border-white/10 space-y-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 to-purple-500 flex items-center justify-center text-xs font-bold">
                  AI
                </div>
                <div>
                  <div className="text-xs font-bold text-white">My AI Official</div>
                  <div className="text-[9px] text-gray-400 font-mono">
                    Target: {platform === 'both' ? 'WhatsApp & Instagram' : platform.toUpperCase()}
                  </div>
                </div>
              </div>

              {mediaUrl && (
                <div className="w-full h-44 rounded-2xl overflow-hidden bg-black/40 border border-white/10 relative">
                  {mediaType === 'video' ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-purple-400 text-xs">
                      <i className="fas fa-film text-2xl mb-1"></i>
                      <span>Video Reel Attachment</span>
                    </div>
                  ) : (
                    <img src={mediaUrl} alt="Preview" className="w-full h-full object-cover" />
                  )}
                </div>
              )}

              <p className="text-xs text-gray-200 whitespace-pre-wrap leading-relaxed line-clamp-4">
                {caption || 'Your message preview will appear here in real-time...'}
              </p>

              <div className="text-[10px] text-pink-300 font-mono pt-2 border-t border-white/10 flex items-center justify-between">
                <span>Auto-Scheduler: Active</span>
                <span>{new Date(scheduleDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Scheduled Posts Queue */}
      {activeTab === 'scheduled' && (
        <div className="space-y-4">
          {scheduledPosts.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white/[0.02] border border-white/10 text-gray-400 text-xs space-y-2">
              <i className="fas fa-calendar-check text-2xl text-pink-400/50"></i>
              <div>No automated posts currently in queue.</div>
              <button
                onClick={() => setActiveTab('scheduler')}
                className="px-4 py-1.5 rounded-xl bg-pink-600 text-white text-xs font-bold mt-2 cursor-pointer"
              >
                Schedule New Post
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scheduledPosts.map((post) => (
                <div key={post.id} className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-3 relative group">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {post.platform === 'whatsapp' || post.platform === 'both' ? (
                        <i className="fab fa-whatsapp text-emerald-400 text-sm"></i>
                      ) : null}
                      {post.platform === 'instagram' || post.platform === 'both' ? (
                        <i className="fab fa-instagram text-pink-400 text-sm"></i>
                      ) : null}
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-300 font-mono">
                        {post.platform.toUpperCase()}
                      </span>
                    </div>

                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-mono font-bold">
                      SCHEDULED
                    </span>
                  </div>

                  {post.mediaUrl && (
                    <div className="w-full h-36 rounded-xl overflow-hidden bg-black/40 border border-white/10">
                      <img src={post.mediaUrl} alt="Media" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <p className="text-xs text-gray-200 line-clamp-3 leading-relaxed">
                    {post.caption}
                  </p>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-gray-400">
                    <span className="flex items-center space-x-1">
                      <i className="fas fa-clock text-pink-400 text-[10px]"></i>
                      <span>{new Date(post.scheduledTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                    </span>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handlePublishNow(post.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-200 hover:text-white text-[10px] font-bold transition-all cursor-pointer"
                      >
                        Publish Now
                      </button>
                      <button
                        onClick={() => handleDelete(post.id)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-gray-400 hover:text-rose-300 text-xs transition-all cursor-pointer"
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Published Posts History */}
      {activeTab === 'published' && (
        <div className="space-y-4">
          {publishedPosts.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white/[0.02] border border-white/10 text-gray-400 text-xs">
              No posts published through automated scheduler yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {publishedPosts.map((post) => (
                <div key={post.id} className="p-5 rounded-3xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <i className="fas fa-check-circle text-emerald-400"></i>
                      <span className="text-[10px] font-mono font-bold text-gray-300">
                        {post.platform.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-emerald-400 font-bold">
                      PUBLISHED
                    </span>
                  </div>

                  <p className="text-xs text-gray-300 leading-relaxed">
                    {post.caption}
                  </p>

                  <div className="text-[10px] font-mono text-gray-500 pt-2 border-t border-white/10">
                    Dispatched on: {new Date(post.scheduledTime).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Account Modal */}
      {editingPlatform && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-[#0e0e14] border border-pink-500/40 shadow-2xl space-y-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              Configure {editingPlatform === 'whatsapp' ? 'WhatsApp Number' : 'Instagram Handle'}
            </h3>

            <form onSubmit={handleSaveAccount} className="space-y-4">
              <input
                type="text"
                value={inputHandle}
                onChange={(e) => setInputHandle(e.target.value)}
                placeholder={editingPlatform === 'whatsapp' ? '+92 300 1234567' : '@your_brand'}
                className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                required
              />

              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditingPlatform(null)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 text-xs font-bold text-white shadow cursor-pointer"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialLinkView;
