import React, { useState, useEffect, useRef } from 'react';
import { 
  parseSpotifyInput, 
  sanitizeWebUrl, 
  searchSpotifyCatalog, 
  searchRealSpotifyTracks, 
  SPOTIFY_CATALOG, 
  SpotifySearchResultItem,
  detectSpotifyAdInterruption,
  SpotifyOfficialPlaybackState,
  SpotifyAdDetectionResult
} from '../utils/spotifyUtils';

export interface SpotifyTrackPlayed {
  id: string;
  title: string;
  subtitle: string;
  art?: string;
  spotifyId: string;
  playedAt: number;
}

export interface SavedSpotifyLink {
  id: string;
  url: string;
  title: string;
  type: 'playlist' | 'track' | 'artist' | 'album' | 'show' | 'episode' | 'embed' | 'search' | 'custom';
  createdAt: number;
}

interface SpotifyPlayerWidgetProps {
  isOpen: boolean;
  onClose: () => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  spotifyConnected?: boolean;
  spotifyUserDisplayName?: string;
  activeSession?: any;
  volume?: number;
  onVolumeChange?: (vol: number) => void;
  onToggleConnectAccount?: () => void;
}

export const SpotifyPlayerWidget: React.FC<SpotifyPlayerWidgetProps> = ({
  isOpen,
  onClose,
  onPlaySound,
  spotifyConnected = false,
  spotifyUserDisplayName = 'Spotify Guest',
  activeSession,
  volume = 0.5,
  onVolumeChange,
  onToggleConnectAccount
}) => {
  // Window state: 'closed' | 'open' | 'minimized' | 'fullscreen'
  const [windowState, setWindowState] = useState<'closed' | 'open' | 'minimized' | 'fullscreen'>('closed');
  
  // Current active Spotify input (ID, URL, URI, or Search term)
  const [activeInput, setActiveInput] = useState<string>('37i9dQZF1DX8U2C1feE8L4'); // Default: Lofi Beats
  const [activeTitle, setActiveTitle] = useState<string>('Lofi Beats & Relax');
  const [activeSubtitle, setActiveSubtitle] = useState<string>('Official Spotify Playlist');
  const [activeArt, setActiveArt] = useState<string>('https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80');

  // Ad Interruption Detection & Local UI State
  const [isAdInterrupted, setIsAdInterrupted] = useState<boolean>(false);
  const [adInfo, setAdInfo] = useState<SpotifyAdDetectionResult | null>(null);
  const [lastCleanMetadata, setLastCleanMetadata] = useState<{ title: string; subtitle: string; art?: string }>({
    title: 'Lofi Beats & Relax',
    subtitle: 'Official Spotify Playlist',
    art: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80'
  });
  const [adDismissed, setAdDismissed] = useState<boolean>(false);

  // Playback state: Shuffle, Repeat mode
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [prevVolume, setPrevVolume] = useState<number>(volume || 0.5);

  // Search and custom link inputs
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SpotifySearchResultItem[]>(SPOTIFY_CATALOG);
  const [isSearching, setIsSearching] = useState(false);
  const [customLinkInput, setCustomLinkInput] = useState('');
  const [customTitleInput, setCustomTitleInput] = useState('');
  const [showAddPlaylistForm, setShowAddPlaylistForm] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'playlists' | 'saved' | 'search'>('playlists');
  const [selectedMood, setSelectedMood] = useState<string>('chill');
  const [aiSuggestionReason, setAiSuggestionReason] = useState<string | null>(null);

  // Position for side tab attached button
  const [btnPos, setBtnPos] = useState({ y: 220 });
  const isDraggingBtn = useRef(false);
  const dragStartY = useRef(0);
  const initialBtnY = useRef(0);

  // Auto-reconnect and iframe reload key
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Saved playlists and custom links in localStorage
  const [savedLinks, setSavedLinks] = useState<SavedSpotifyLink[]>(() => {
    try {
      const saved = localStorage.getItem('little_ai_spotify_saved_links');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn("Could not load saved spotify links", e);
    }
    return [
      {
        id: 'saved_1',
        url: 'https://open.spotify.com/playlist/37i9dQZF1DX8U2C1feE8L4',
        title: 'Lofi Chill & Study',
        type: 'playlist',
        createdAt: Date.now()
      },
      {
        id: 'saved_2',
        url: 'https://open.spotify.com/playlist/37i9dQZF1DXaqA7fM2R1pC',
        title: 'Coke Studio & Urdu Classics',
        type: 'playlist',
        createdAt: Date.now()
      },
      {
        id: 'saved_3',
        url: 'https://open.spotify.com/playlist/37i9dQZF1DX50YOOfY6qP1',
        title: 'Deep Focus Coding',
        type: 'playlist',
        createdAt: Date.now()
      }
    ];
  });

  // Keep state open when parent opens
  useEffect(() => {
    if (isOpen && windowState === 'closed') {
      setWindowState('open');
    }
  }, [isOpen]);

  // Sync saved links to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('little_ai_spotify_saved_links', JSON.stringify(savedLinks));
    } catch (e) {
      console.warn("Could not save spotify saved links", e);
    }
  }, [savedLinks]);

  // Real-time debounced live search for exact tracks
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(SPOTIFY_CATALOG);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchRealSpotifyTracks(searchQuery.trim());
        setSearchResults(results);
      } catch (err) {
        setSearchResults(searchSpotifyCatalog(searchQuery.trim()));
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Spotify Official Playback Object & Iframe postMessage Monitor
  useEffect(() => {
    const handleSpotifyPlaybackMessage = (event: MessageEvent) => {
      try {
        let payload: any = event.data;
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload);
          } catch {
            return;
          }
        }

        if (!payload || typeof payload !== 'object') return;

        // Verify if message is a Spotify playback state payload or custom event
        const isSpotifyEvent = 
          payload.type === 'playback_update' ||
          payload.type === 'PLAYER_STATE_CHANGED' ||
          payload.event === 'ad_started' ||
          payload.event === 'ad_ended' ||
          payload.currently_playing_type !== undefined ||
          payload.track_window !== undefined ||
          payload.isAd !== undefined;

        if (isSpotifyEvent) {
          const result = detectSpotifyAdInterruption(payload);

          if (result.isAd) {
            // Ad interruption detected: Gracefully pause local UI state & preserve song metadata
            setIsAdInterrupted(true);
            setAdInfo(result);
            setAdDismissed(false);
            showToast("Spotify ad interruption detected — local UI paused");
          } else {
            // Regular playback resumed
            if (isAdInterrupted) {
              setIsAdInterrupted(false);
              setAdInfo(null);
              showToast("Ad ended — music playback resumed");
            }

            // Update clean song metadata if present and not an advertisement
            const current = payload.track_window?.current_track || payload.item;
            if (current && current.name && !result.isAd) {
              const cleanTitle = current.name || current.title;
              const artistStr = current.artist || (Array.isArray(current.artists) ? current.artists.map((a: any) => a.name).join(', ') : '');
              const cleanSub = artistStr ? `${artistStr} • ${current.album?.name || 'Spotify'}` : activeSubtitle;
              const cleanArt = current.album?.images?.[0]?.url || activeArt;

              setActiveTitle(cleanTitle);
              setActiveSubtitle(cleanSub);
              if (cleanArt) setActiveArt(cleanArt);
              setLastCleanMetadata({ title: cleanTitle, subtitle: cleanSub, art: cleanArt });
            }
          }
        }
      } catch (err) {
        // Non-playback iframe messages ignored
      }
    };

    window.addEventListener('message', handleSpotifyPlaybackMessage);
    return () => window.removeEventListener('message', handleSpotifyPlaybackMessage);
  }, [isAdInterrupted, activeSubtitle, activeArt]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Play a specific item directly in the Spotify Embed with exact track matching
  const handleSelectTrackOrPlaylist = (item: { title: string; subtitle?: string; art?: string; spotifyId: string; url?: string; embedUrl?: string }) => {
    onPlaySound?.('click');
    const inputKey = item.url || item.spotifyId;
    setActiveInput(inputKey);
    setActiveTitle(item.title);
    setActiveSubtitle(item.subtitle || 'Spotify Official Audio');
    if (item.art) setActiveArt(item.art);
    
    // Save as last clean metadata (so if an ad plays next, we know what song was active)
    setLastCleanMetadata({
      title: item.title,
      subtitle: item.subtitle || 'Spotify Official Audio',
      art: item.art
    });

    // Reset ad state on fresh track selection
    setIsAdInterrupted(false);
    setAdInfo(null);
    setAdDismissed(false);

    setIframeKey(prev => prev + 1);
    showToast(`Now Playing: ${item.title}`);
  };

  // Simulate an official Spotify playback ad interruption (for testing & verification)
  const handleSimulateAdInterruption = () => {
    onPlaySound?.('click');
    const mockAdPlaybackObject: SpotifyOfficialPlaybackState = {
      is_playing: true,
      currently_playing_type: 'ad',
      item: null,
      track_window: {
        current_track: {
          id: null,
          uri: 'spotify:ad:demo_sponsor_123',
          name: 'Advertisement',
          artist: 'Spotify Sponsor',
          is_playable: false,
          is_advertisement: true,
          type: 'ad'
        }
      }
    };

    // Dispatch message event to trigger official playback listener
    window.postMessage(mockAdPlaybackObject, '*');
  };

  // Simulate ending the ad interruption and resuming music
  const handleSimulateAdEnd = () => {
    onPlaySound?.('click');
    const mockCleanPlaybackObject: SpotifyOfficialPlaybackState = {
      is_playing: true,
      currently_playing_type: 'track',
      item: {
        id: 'clean_track_1',
        uri: 'spotify:track:5B3MInL39N6xWcO2l5U9pC',
        name: lastCleanMetadata.title || 'Night Changes',
        artist: 'One Direction',
        album: { name: 'Four (Deluxe)' },
        type: 'track',
        is_playable: true,
        is_advertisement: false
      }
    };

    window.postMessage(mockCleanPlaybackObject, '*');
  };

  // Shuffle controls: pick random track from catalog or saved list
  const handleToggleShuffle = () => {
    onPlaySound?.('click');
    const nextState = !isShuffle;
    setIsShuffle(nextState);
    if (nextState) {
      showToast("Shuffle Mode: ON");
      const randomIndex = Math.floor(Math.random() * searchResults.length);
      const randomItem = searchResults[randomIndex];
      if (randomItem) {
        handleSelectTrackOrPlaylist(randomItem);
      }
    } else {
      showToast("Shuffle Mode: OFF");
    }
  };

  // Repeat controls cycle: off -> all -> one
  const handleCycleRepeat = () => {
    onPlaySound?.('click');
    if (repeatMode === 'off') {
      setRepeatMode('all');
      showToast("Repeat All: ON");
    } else if (repeatMode === 'all') {
      setRepeatMode('one');
      showToast("Repeat One: ON");
    } else {
      setRepeatMode('off');
      showToast("Repeat Mode: OFF");
    }
  };

  // Next track in search results / catalog
  const handleNextTrack = () => {
    onPlaySound?.('click');
    const list = searchResults.length > 0 ? searchResults : SPOTIFY_CATALOG;
    if (isShuffle) {
      const randomIndex = Math.floor(Math.random() * list.length);
      handleSelectTrackOrPlaylist(list[randomIndex]);
      return;
    }
    const currentIndex = list.findIndex(item => activeInput.includes(item.spotifyId) || (item.url && activeInput.includes(item.url)));
    const nextIndex = (currentIndex + 1) % list.length;
    handleSelectTrackOrPlaylist(list[nextIndex]);
  };

  // Previous track in search results / catalog
  const handlePrevTrack = () => {
    onPlaySound?.('click');
    const list = searchResults.length > 0 ? searchResults : SPOTIFY_CATALOG;
    const currentIndex = list.findIndex(item => activeInput.includes(item.spotifyId) || (item.url && activeInput.includes(item.url)));
    const prevIndex = currentIndex <= 0 ? list.length - 1 : currentIndex - 1;
    handleSelectTrackOrPlaylist(list[prevIndex]);
  };

  // Handle Dragging side wall extension tab
  const handleDragStart = (clientY: number) => {
    isDraggingBtn.current = true;
    dragStartY.current = clientY;
    initialBtnY.current = btnPos.y;
    window.addEventListener('mousemove', handleDragMove);
    window.addEventListener('mouseup', handleDragEnd);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleDragEnd);
  };

  const handleDragMove = (e: MouseEvent) => {
    if (!isDraggingBtn.current) return;
    const deltaY = e.clientY - dragStartY.current;
    const newY = Math.max(50, Math.min(window.innerHeight - 80, initialBtnY.current + deltaY));
    setBtnPos({ y: newY });
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDraggingBtn.current || e.touches.length === 0) return;
    const deltaY = e.touches[0].clientY - dragStartY.current;
    const newY = Math.max(50, Math.min(window.innerHeight - 80, initialBtnY.current + deltaY));
    setBtnPos({ y: newY });
  };

  const handleDragEnd = () => {
    isDraggingBtn.current = false;
    window.removeEventListener('mousemove', handleDragMove);
    window.removeEventListener('mouseup', handleDragEnd);
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('touchend', handleDragEnd);
  };

  const handleCircleBtnClick = (e: React.MouseEvent) => {
    if (Math.abs(btnPos.y - initialBtnY.current) > 5) return;
    onPlaySound?.('click');
    if (windowState === 'closed' || windowState === 'minimized') {
      setWindowState('open');
    } else {
      setWindowState('minimized');
    }
  };

  const handleClose = () => {
    onPlaySound?.('click');
    setWindowState('closed');
    onClose();
  };

  const handleMinimize = () => {
    onPlaySound?.('click');
    setWindowState('minimized');
  };

  const handleToggleFullscreen = () => {
    onPlaySound?.('click');
    setWindowState(prev => prev === 'fullscreen' ? 'open' : 'fullscreen');
  };

  const handleReloadPlayer = () => {
    onPlaySound?.('click');
    setIsReconnecting(true);
    setIsAdInterrupted(false);
    setAdInfo(null);
    setTimeout(() => {
      setIframeKey(k => k + 1);
      setIsReconnecting(false);
      showToast("Player reloaded & synced");
    }, 500);
  };

  // Search submission
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    onPlaySound?.('click');
    const matched = searchSpotifyCatalog(searchQuery.trim());
    if (matched && matched.length > 0) {
      handleSelectTrackOrPlaylist(matched[0]);
    } else {
      const parsed = parseSpotifyInput(searchQuery.trim());
      handleSelectTrackOrPlaylist({
        title: searchQuery.trim(),
        subtitle: 'Spotify Search Match',
        spotifyId: parsed.id || '37i9dQZF1DXcBWIGoYBM5M',
        url: parsed.webUrl
      });
    }
  };

  // Add custom link to saved playlist
  const handleAddCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLinkInput.trim()) return;
    onPlaySound?.('click');

    const parsed = parseSpotifyInput(customLinkInput.trim());
    const title = customTitleInput.trim() || parsed.displayTitle || `Playlist #${savedLinks.length + 1}`;

    const newLink: SavedSpotifyLink = {
      id: `custom_${Date.now()}`,
      url: customLinkInput.trim(),
      title,
      type: parsed.type === 'custom' ? 'playlist' : parsed.type,
      createdAt: Date.now()
    };

    setSavedLinks(prev => [newLink, ...prev]);
    handleSelectTrackOrPlaylist({
      title: newLink.title,
      subtitle: `Saved ${newLink.type.toUpperCase()}`,
      spotifyId: parsed.id || newLink.url,
      url: newLink.url
    });

    setCustomLinkInput('');
    setCustomTitleInput('');
    setShowAddPlaylistForm(false);
    showToast(`Added "${title}" to Saved Playlists`);
  };

  const handleRemoveSavedLink = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onPlaySound?.('click');
    setSavedLinks(prev => prev.filter(l => l.id !== id));
    showToast("Playlist removed from saved list");
  };

  // Mood Quick Selection
  const handleSelectMood = (mood: string, spotifyId: string, title: string, subtitle: string) => {
    onPlaySound?.('click');
    setSelectedMood(mood);
    setAiSuggestionReason(null);
    handleSelectTrackOrPlaylist({
      title,
      subtitle,
      spotifyId
    });
  };

  // AI Context-Aware Topic Analyzer
  const handleAnalyzeChatTopic = () => {
    onPlaySound?.('click');
    if (!activeSession || !activeSession.messages || activeSession.messages.length === 0) {
      handleSelectMood('chill', '37i9dQZF1DX8U2C1feE8L4', 'Lofi Beats & Relax', 'Chill Beats for Study & Focus');
      setAiSuggestionReason('Vibe: Lofi Chill beats');
      return;
    }

    const recentText = (activeSession.title + ' ' + activeSession.messages.slice(-5).map((m: any) => m.content).join(' ')).toLowerCase();

    if (recentText.match(/code|build|bug|react|typescript|python|js|error|api|function|css|html|app|dev/)) {
      handleSelectMood('coding', '37i9dQZF1DX50YOOfY6qP1', 'Deep Focus & Ambient Coding', 'Calm Electronic for Intense Coding');
      setAiSuggestionReason(`Coding Session: Playing Deep Focus.`);
    } else if (recentText.match(/urdu|ghazal|pakistan|coke|pashto|atif/)) {
      handleSelectMood('urdu', '37i9dQZF1DXaqA7fM2R1pC', 'Urdu & Coke Studio Hits', 'Pasoori, Kahani Suno, Atif Aslam');
      setAiSuggestionReason(`Urdu Topic: Playing Coke Studio Hits.`);
    } else if (recentText.match(/hindi|bollywood|arijit|romantic/)) {
      handleSelectMood('bollywood', '37i9dQZF1DX0X3933Fu3R2', 'Bollywood Butter', 'Romantic Hindi Hits');
      setAiSuggestionReason(`Bollywood Topic: Playing Bollywood Butter.`);
    } else {
      handleSelectMood('chill', '37i9dQZF1DX8U2C1feE8L4', 'Lofi Beats & Relax', 'Chill Beats for Study & Focus');
      setAiSuggestionReason(`Active Topic: Playing Lofi Chill.`);
    }
  };

  const parsedActive = parseSpotifyInput(activeInput);
  const iframeSrc = parsedActive.embedUrl;
  const webLinkUrl = sanitizeWebUrl(parsedActive.webUrl);

  return (
    <>
      {/* 1. SIDE TAB ATTACHED DRAGGABLE BUTTON */}
      <div
        style={{ top: `${btnPos.y}px` }}
        onMouseDown={(e) => handleDragStart(e.clientY)}
        onTouchStart={(e) => {
          if (e.touches.length > 0) handleDragStart(e.touches[0].clientY);
        }}
        onClick={handleCircleBtnClick}
        className={`fixed right-0 z-[2500] select-none cursor-grab active:cursor-grabbing flex items-center bg-black/90 hover:bg-emerald-950/90 border-l border-y ${
          isAdInterrupted ? 'border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.5)] text-amber-400' : 'border-emerald-500/80 shadow-[0_0_12px_rgba(16,185,129,0.4)] text-emerald-400'
        } rounded-l-xl py-1 px-1.5 backdrop-blur-md group transition-all ${
          windowState === 'closed' ? 'opacity-90 hover:opacity-100 hover:-translate-x-0.5' : 'opacity-100'
        }`}
        title={isAdInterrupted ? "Spotify Ad In Progress (Local UI Paused)" : "Spotify Player"}
      >
        <div className="flex flex-col space-y-0.5 mr-1 opacity-60 group-hover:opacity-100">
          <div className={`w-0.5 h-0.5 rounded-full ${isAdInterrupted ? 'bg-amber-400' : 'bg-emerald-400'}`}></div>
          <div className={`w-0.5 h-0.5 rounded-full ${isAdInterrupted ? 'bg-amber-400' : 'bg-emerald-400'}`}></div>
        </div>

        <div className="relative flex items-center">
          <i className="fab fa-spotify text-sm sm:text-base transition-transform group-hover:scale-110"></i>
          {windowState === 'minimized' && (
            <span className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full animate-pulse ${isAdInterrupted ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
          )}
          {isAdInterrupted && (
            <span className="absolute -bottom-1 -left-1 text-[7px] text-amber-300 font-bold">AD</span>
          )}
        </div>
      </div>

      {/* 2. AUDIO HOST IFRAME */}
      {windowState !== 'closed' && (
        <div className={windowState === 'minimized' ? 'sr-only pointer-events-none opacity-0 fixed -top-[9999px]' : 'block'}>
          {/* 3. COMPACT FLOATING SPOTIFY PLAYER */}
          <div
            className={
              windowState === 'fullscreen'
                ? 'fixed inset-2 sm:inset-6 z-[3000] bg-[#0c0d12]/95 border border-emerald-500/40 rounded-2xl p-3 sm:p-4 shadow-2xl backdrop-blur-3xl overflow-y-auto custom-scrollbar flex flex-col justify-between space-y-2.5'
                : 'fixed z-[2400] w-[calc(100vw-16px)] max-w-[320px] sm:max-w-[340px] bg-[#0c0d12]/95 border border-emerald-500/40 rounded-2xl p-2.5 shadow-2xl backdrop-blur-3xl overflow-hidden space-y-2'
            }
            style={
              windowState === 'fullscreen'
                ? {}
                : {
                    right: '8px',
                    top: `${Math.min(window.innerHeight - 440, Math.max(10, btnPos.y - 80))}px`
                  }
            }
          >
            {/* Top Bar Accent Glow */}
            <div className={`absolute top-0 left-0 w-full h-0.5 ${
              isAdInterrupted 
                ? 'bg-gradient-to-r from-amber-500 via-orange-400 to-yellow-400 shadow-[0_0_12px_#f59e0b]' 
                : 'bg-gradient-to-r from-emerald-500 via-green-400 to-teal-400 shadow-[0_0_12px_#10b981]'
            }`}></div>

            {/* Window Header */}
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center space-x-1.5 min-w-0">
                <div className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md flex items-center justify-center shrink-0 border ${
                  isAdInterrupted 
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-400' 
                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                }`}>
                  <i className={`fab fa-spotify text-xs ${isAdInterrupted ? '' : 'animate-pulse'}`}></i>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1">
                    <h3 className="text-[11px] font-black text-white uppercase tracking-wider truncate">
                      Spotify Player
                    </h3>
                    {isAdInterrupted && (
                      <span className="px-1 py-0.2 bg-amber-500/20 border border-amber-500/40 rounded text-[7px] font-black text-amber-300 uppercase">
                        Ad Break
                      </span>
                    )}
                  </div>
                  <p className="text-[8px] text-gray-400 font-medium truncate max-w-[150px]">
                    {/* Display clean preserved song metadata rather than ad sponsor name */}
                    {activeTitle}
                  </p>
                </div>
              </div>

              {/* Window Controls */}
              <div className="flex items-center space-x-1 shrink-0">
                <button
                  type="button"
                  onClick={handleReloadPlayer}
                  className="w-5 h-5 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-emerald-400 hover:bg-white/10 transition-all text-[8px]"
                  title="Reload & Resync Player"
                >
                  <i className={`fas fa-sync-alt ${isReconnecting ? 'animate-spin text-emerald-400' : ''}`}></i>
                </button>
                <button
                  type="button"
                  onClick={handleMinimize}
                  className="w-5 h-5 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-all text-[8px]"
                  title="Minimize"
                >
                  <i className="fas fa-minus"></i>
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="w-5 h-5 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-all text-[8px]"
                  title={windowState === 'fullscreen' ? "Compact Window" : "Full Screen"}
                >
                  <i className={`fas ${windowState === 'fullscreen' ? 'fa-compress-alt' : 'fa-expand-alt'}`}></i>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-5 h-5 rounded-md bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 hover:text-white hover:bg-red-500 transition-all text-[8px]"
                  title="Close"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            {/* AD INTERRUPTION NOTICE BANNER (Gracefully pauses local UI state and informs the user) */}
            {isAdInterrupted && !adDismissed && (
              <div className="p-2 bg-amber-950/70 border border-amber-500/50 rounded-xl space-y-1.5 shadow-lg animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                    <span className="text-[8.5px] font-black text-amber-300 uppercase tracking-wide">
                      Spotify Ad Interruption Detected
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdDismissed(true)}
                    className="text-gray-400 hover:text-white text-[8px] p-0.5"
                    title="Dismiss notification"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>

                <p className="text-[7.5px] text-amber-200/90 leading-tight">
                  Official playback detected an advertisement. Local UI state & timers are gracefully paused to preserve your song info. Music will resume automatically once the ad finishes.
                </p>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[7px] text-gray-400 font-mono truncate max-w-[170px]">
                    Preserved: <span className="text-white font-bold">{lastCleanMetadata.title}</span>
                  </span>
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={handleNextTrack}
                      className="px-1.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-[7px] rounded flex items-center space-x-1 shadow-sm transition-all"
                      title="Skip to next track"
                    >
                      <i className="fas fa-forward-step text-[6px]"></i>
                      <span>Next Track</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Toast Notification */}
            {toastMessage && (
              <div className="py-0.5 px-2 bg-emerald-950/90 border border-emerald-500/50 rounded-lg text-emerald-300 text-[8px] font-mono flex items-center space-x-1 shadow-md animate-fade-in">
                <i className="fas fa-check-circle text-emerald-400 text-[9px]"></i>
                <span className="truncate">{toastMessage}</span>
              </div>
            )}

            {/* Embedded Spotify Player */}
            <div className="rounded-xl overflow-hidden border border-white/10 bg-black shadow-lg relative">
              {isReconnecting ? (
                <div className="p-4 bg-black flex flex-col items-center justify-center space-y-1.5 text-center">
                  <i className="fas fa-sync-alt animate-spin text-emerald-400 text-sm"></i>
                  <p className="text-[9px] font-bold text-white uppercase tracking-wider">Syncing Spotify Player...</p>
                </div>
              ) : (
                <iframe
                  key={iframeKey}
                  src={iframeSrc}
                  width="100%"
                  height={windowState === 'fullscreen' ? '280' : '80'}
                  frameBorder="0"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  title="Spotify Player"
                  className="rounded-xl w-full"
                ></iframe>
              )}
            </div>

            {/* Local Playback Status & Equalizer State */}
            <div className="flex items-center justify-between px-1 py-0.5 text-[7px]">
              <div className="flex items-center space-x-1.5">
                {/* Visualizer Equalizer bars */}
                <div className="flex items-end space-x-0.5 h-2.5">
                  <div className={`w-0.5 rounded-full transition-all ${isAdInterrupted ? 'h-1 bg-amber-500/40' : 'h-2 bg-emerald-400 animate-pulse'}`}></div>
                  <div className={`w-0.5 rounded-full transition-all ${isAdInterrupted ? 'h-1 bg-amber-500/40' : 'h-3 bg-emerald-400 animate-pulse delay-75'}`}></div>
                  <div className={`w-0.5 rounded-full transition-all ${isAdInterrupted ? 'h-1 bg-amber-500/40' : 'h-1.5 bg-emerald-400 animate-pulse delay-150'}`}></div>
                  <div className={`w-0.5 rounded-full transition-all ${isAdInterrupted ? 'h-1 bg-amber-500/40' : 'h-2.5 bg-emerald-400 animate-pulse delay-200'}`}></div>
                </div>
                <span className={`font-mono font-bold ${isAdInterrupted ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {isAdInterrupted ? 'AD PAUSE ACTIVE' : 'UI SYNCED'}
                </span>
              </div>

              {/* Quick Ad Simulation Tester for instant developer & QA verification */}
              <div className="flex items-center space-x-1">
                {!isAdInterrupted ? (
                  <button
                    type="button"
                    onClick={handleSimulateAdInterruption}
                    className="text-[6.5px] text-gray-500 hover:text-amber-300 font-mono transition-colors"
                    title="Simulate official Spotify playback ad detection"
                  >
                    [Test Ad Interruption]
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSimulateAdEnd}
                    className="text-[6.5px] text-amber-400 hover:text-emerald-300 font-mono font-bold transition-colors"
                    title="Simulate ad completed & music resumed"
                  >
                    [Test Ad Finished]
                  </button>
                )}
              </div>
            </div>

            {/* Intuitive Playback Controls (Shuffle, Prev, Next, Repeat, Volume) */}
            <div className="p-1.5 bg-white/5 border border-white/10 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                {/* Shuffle Button */}
                <button
                  type="button"
                  onClick={handleToggleShuffle}
                  className={`px-2 py-1 rounded-lg border text-[8px] font-bold transition-all flex items-center space-x-1 ${
                    isShuffle 
                      ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                  title="Shuffle playlist tracks"
                >
                  <i className="fas fa-shuffle text-[8px]"></i>
                  <span>Shuffle</span>
                </button>

                {/* Prev & Next Navigation */}
                <div className="flex items-center space-x-1">
                  <button
                    type="button"
                    onClick={handlePrevTrack}
                    className="w-6 h-6 rounded-lg bg-white/5 border border-white/10 hover:bg-emerald-500/20 hover:text-emerald-300 text-gray-300 flex items-center justify-center transition-all text-[8px]"
                    title="Previous Track"
                  >
                    <i className="fas fa-backward-step"></i>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextTrack}
                    className="w-6 h-6 rounded-lg bg-white/5 border border-white/10 hover:bg-emerald-500/20 hover:text-emerald-300 text-gray-300 flex items-center justify-center transition-all text-[8px]"
                    title="Next Track"
                  >
                    <i className="fas fa-forward-step"></i>
                  </button>
                </div>

                {/* Repeat Button */}
                <button
                  type="button"
                  onClick={handleCycleRepeat}
                  className={`px-2 py-1 rounded-lg border text-[8px] font-bold transition-all flex items-center space-x-1 ${
                    repeatMode !== 'off'
                      ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                  title={`Repeat Mode: ${repeatMode.toUpperCase()}`}
                >
                  <i className="fas fa-repeat text-[8px]"></i>
                  <span>{repeatMode === 'one' ? '1' : repeatMode === 'all' ? 'All' : 'Off'}</span>
                </button>
              </div>

              {/* Master Volume Slider (Synchronized) */}
              <div className="flex items-center space-x-1.5 px-0.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onPlaySound?.('click');
                    if (isMuted) {
                      setIsMuted(false);
                      onVolumeChange?.(prevVolume || 0.5);
                    } else {
                      setPrevVolume(volume || 0.5);
                      setIsMuted(true);
                      onVolumeChange?.(0);
                    }
                  }}
                  className="text-gray-400 hover:text-emerald-400 text-[9px] shrink-0"
                  title={isMuted ? "Unmute" : "Mute"}
                >
                  <i className={`fas ${isMuted || (volume || 0.5) === 0 ? 'fa-volume-xmark text-red-400' : 'fa-volume-high'}`}></i>
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={isMuted ? 0 : (volume || 0.5)}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (val > 0) setIsMuted(false);
                    onVolumeChange?.(val);
                  }}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
                <span className="text-[7.5px] font-mono text-emerald-400 font-bold w-6 text-right shrink-0">
                  {Math.round((isMuted ? 0 : (volume || 0.5)) * 100)}%
                </span>
              </div>
            </div>

            {/* Playlist Management Tabs: [Playlists] [Saved] [Search] */}
            <div className="flex bg-black/50 p-0.5 rounded-lg border border-white/10 space-x-0.5">
              <button
                type="button"
                onClick={() => { onPlaySound?.('click'); setActiveTab('playlists'); }}
                className={`flex-1 py-1 rounded-md text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center space-x-1 ${
                  activeTab === 'playlists' ? 'bg-emerald-500 text-black shadow-sm font-bold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fas fa-list-music text-[7.5px]"></i>
                <span>Playlists</span>
              </button>
              <button
                type="button"
                onClick={() => { onPlaySound?.('click'); setActiveTab('saved'); }}
                className={`flex-1 py-1 rounded-md text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center space-x-1 ${
                  activeTab === 'saved' ? 'bg-emerald-500 text-black shadow-sm font-bold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fas fa-bookmark text-[7.5px]"></i>
                <span>Saved ({savedLinks.length})</span>
              </button>
              <button
                type="button"
                onClick={() => { onPlaySound?.('click'); setActiveTab('search'); }}
                className={`flex-1 py-1 rounded-md text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center space-x-1 ${
                  activeTab === 'search' ? 'bg-emerald-500 text-black shadow-sm font-bold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fas fa-search text-[7.5px]"></i>
                <span>Search</span>
              </button>
            </div>

            {/* TAB 1: Featured & Quick Playlists */}
            {activeTab === 'playlists' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[7.5px] font-mono text-gray-400 px-0.5">
                  <span>Quick Atmosphere</span>
                  <button
                    type="button"
                    onClick={handleAnalyzeChatTopic}
                    className="text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 font-bold"
                    title="Auto-match Spotify playlist with active chat topic"
                  >
                    <i className="fas fa-sparkles text-[7px]"></i>
                    <span>AI Sync</span>
                  </button>
                </div>

                {aiSuggestionReason && (
                  <div className="p-1 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-[7.5px] text-emerald-300 flex items-center space-x-1">
                    <i className="fas fa-magic text-[7px] text-emerald-400 shrink-0"></i>
                    <span className="truncate">{aiSuggestionReason}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
                  {[
                    { id: 'chill', name: '☕ Lofi Beats', subtitle: 'Chill Relax & Focus', spotifyId: '37i9dQZF1DX8U2C1feE8L4' },
                    { id: 'urdu', name: '🌙 Urdu Classics', subtitle: 'Coke Studio Hits', spotifyId: '37i9dQZF1DXaqA7fM2R1pC' },
                    { id: 'coding', name: '💻 Deep Coding', subtitle: 'Ambient Electronic', spotifyId: '37i9dQZF1DX50YOOfY6qP1' },
                    { id: 'bollywood', name: '🎬 Bollywood', subtitle: 'Romantic Hits', spotifyId: '37i9dQZF1DX0X3933Fu3R2' },
                    { id: 'punjabi', name: '🔥 Punjabi 101', subtitle: 'Shubh, Sidhu Hits', spotifyId: '37i9dQZF1DX4sWSp22A2Bf' },
                    { id: 'top_hits', name: '⭐ Top Global', subtitle: 'Billboard Hot 100', spotifyId: '37i9dQZF1DXcBWIGoYBM5M' }
                  ].map((p) => {
                    const isSelected = activeInput.includes(p.spotifyId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectMood(p.id, p.spotifyId, p.name, p.subtitle)}
                        className={`p-1.5 rounded-lg border text-left transition-all ${
                          isSelected
                            ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                            : 'bg-white/5 border-white/5 hover:border-emerald-500/30 text-gray-300'
                        }`}
                      >
                        <div className="text-[8.5px] font-black truncate">{p.name}</div>
                        <div className="text-[7px] text-gray-400 truncate">{p.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: Saved Playlists & Add Custom Link */}
            {activeTab === 'saved' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[7.5px] font-bold text-gray-400 uppercase">Your Library</span>
                  <button
                    type="button"
                    onClick={() => setShowAddPlaylistForm(prev => !prev)}
                    className="text-emerald-400 hover:text-emerald-300 text-[8px] font-bold flex items-center space-x-1"
                  >
                    <i className={`fas ${showAddPlaylistForm ? 'fa-minus' : 'fa-plus'} text-[7px]`}></i>
                    <span>{showAddPlaylistForm ? 'Close' : 'Add Link'}</span>
                  </button>
                </div>

                {showAddPlaylistForm && (
                  <form onSubmit={handleAddCustomLink} className="p-2 bg-black/60 border border-emerald-500/30 rounded-lg space-y-1 animate-in fade-in duration-150">
                    <input
                      type="text"
                      value={customLinkInput}
                      onChange={(e) => setCustomLinkInput(e.target.value)}
                      placeholder="Paste Spotify playlist / song URL..."
                      className="w-full bg-white/5 border border-white/10 rounded-md px-2 py-1 text-[8px] text-white outline-none focus:border-emerald-500/50"
                    />
                    <div className="flex space-x-1">
                      <input
                        type="text"
                        value={customTitleInput}
                        onChange={(e) => setCustomTitleInput(e.target.value)}
                        placeholder="Custom title (optional)"
                        className="flex-1 bg-white/5 border border-white/10 rounded-md px-2 py-1 text-[8px] text-white outline-none focus:border-emerald-500/50"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 bg-emerald-500 text-black font-bold text-[8px] rounded-md shrink-0"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
                  {savedLinks.length === 0 ? (
                    <div className="p-3 text-center text-gray-500 text-[8px]">
                      No saved playlists yet. Click &quot;Add Link&quot; to save your favorite Spotify playlists.
                    </div>
                  ) : (
                    savedLinks.map((item) => {
                      const isSelected = activeInput.includes(item.url);
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            const parsed = parseSpotifyInput(item.url);
                            handleSelectTrackOrPlaylist({
                              title: item.title,
                              subtitle: `Saved ${item.type.toUpperCase()}`,
                              spotifyId: parsed.id || item.url,
                              url: item.url
                            });
                          }}
                          className={`p-1.5 rounded-lg border flex items-center justify-between cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-500 text-white'
                              : 'bg-white/5 border-white/5 hover:border-white/20 text-gray-300'
                          }`}
                        >
                          <div className="min-w-0 pr-1">
                            <h5 className="text-[8.5px] font-bold truncate">{item.title}</h5>
                            <p className="text-[7px] text-gray-400 truncate">{item.type.toUpperCase()}</p>
                          </div>
                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleRemoveSavedLink(item.id, e)}
                              className="text-gray-500 hover:text-red-400 p-1 text-[7px]"
                              title="Delete"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Instant Catalog Search */}
            {activeTab === 'search' && (
              <div className="space-y-1.5">
                <form onSubmit={handleSearchSubmit} className="flex space-x-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Night Changes, Coke Studio, Starboy..."
                    className="flex-1 bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-[8px] text-white placeholder:text-gray-600 outline-none focus:border-emerald-500/50"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-[8px] rounded-lg shrink-0"
                  >
                    Go
                  </button>
                </form>

                <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
                  {isSearching && (
                    <div className="p-2 text-center text-emerald-400 text-[8px] flex items-center justify-center space-x-1.5 animate-pulse">
                      <i className="fas fa-spinner fa-spin text-[8px]"></i>
                      <span>Searching real Spotify catalog...</span>
                    </div>
                  )}

                  {searchResults.length === 0 && !isSearching ? (
                    <div className="p-3 text-center text-gray-500 text-[8px]">
                      No tracks found. Try searching for song name or artist.
                    </div>
                  ) : (
                    searchResults.slice(0, 8).map((item) => {
                      const isSelected = activeInput.includes(item.spotifyId) || (item.url && activeInput.includes(item.url));
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectTrackOrPlaylist(item)}
                          className={`p-1.5 rounded-lg border transition-all flex items-center justify-between cursor-pointer group ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-sm'
                              : 'bg-white/5 border-white/5 hover:border-emerald-500/30 hover:bg-white/10 text-gray-300'
                          }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0 pr-1">
                            {item.art && (
                              <img 
                                src={item.art} 
                                alt="Art" 
                                className="w-6 h-6 rounded-md object-cover shrink-0 border border-white/10" 
                              />
                            )}
                            <div className="min-w-0">
                              <h5 className="text-[8.5px] font-bold truncate group-hover:text-emerald-400 transition-colors">{item.title}</h5>
                              <p className="text-[7px] text-gray-400 truncate">{item.subtitle}</p>
                            </div>
                          </div>
                          <span className={`text-[7px] font-bold px-1.5 py-0.5 rounded shrink-0 ${isSelected ? 'bg-emerald-400 text-black font-black' : 'bg-white/10 text-gray-300'}`}>
                            {isSelected ? 'Playing' : 'Play'}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Bottom Spotify Link Indicator */}
            <div className="flex items-center justify-between pt-0.5 text-[7px] text-gray-400 border-t border-white/5 px-0.5">
              <span className="flex items-center space-x-1">
                <span className={`w-1 h-1 rounded-full ${isAdInterrupted ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`}></span>
                <span className="font-mono">{isAdInterrupted ? 'Ad Interruption Monitored' : 'Ad Shield Active'}</span>
              </span>
              <a
                href={webLinkUrl}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:underline flex items-center space-x-0.5"
              >
                <span>Spotify Web</span>
                <i className="fas fa-external-link-alt text-[6px]"></i>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

