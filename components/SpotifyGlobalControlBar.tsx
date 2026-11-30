import React, { useState } from 'react';
import { AppSettings } from '../App';
import { SPOTIFY_CATALOG } from '../utils/spotifyUtils';

interface SpotifyGlobalControlBarProps {
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onToggleOverlay: () => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  isOverlayOpen: boolean;
}

export const SpotifyGlobalControlBar: React.FC<SpotifyGlobalControlBarProps> = ({
  settings,
  onUpdateSettings,
  onToggleOverlay,
  onPlaySound,
  isOverlayOpen
}) => {
  const [trackIndex, setTrackIndex] = useState<number>(0);
  const playlistTracks = SPOTIFY_CATALOG;
  const currentTrack = playlistTracks[trackIndex % playlistTracks.length];

  if (settings.showSpotifyWidget === false) return null;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    onPlaySound?.('click');
    setTrackIndex((prev) => (prev - 1 + playlistTracks.length) % playlistTracks.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    onPlaySound?.('click');
    setTrackIndex((prev) => (prev + 1) % playlistTracks.length);
  };

  return (
    <div className="fixed bottom-0 left-0 md:left-20 right-0 z-[1100] bg-[#0c0c10]/95 backdrop-blur-2xl border-t border-emerald-500/30 px-3 py-1.5 sm:px-4 sm:py-2 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] transition-all duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Track info / Spotify branding */}
        <div 
          onClick={() => { onPlaySound?.('click'); onToggleOverlay(); }}
          className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1 max-w-xs sm:max-w-sm cursor-pointer group"
          title="Click to open Spotify Player"
        >
          <div className="relative group shrink-0">
            <img 
              src={currentTrack.art || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80'} 
              alt="Track Art" 
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-emerald-500/40 shadow-md group-hover:scale-105 transition-all"
            />
            <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full flex items-center justify-center text-[7px] text-black font-black shadow">
              <i className="fab fa-spotify"></i>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] sm:text-[11px] font-black text-white truncate group-hover:text-emerald-400 transition-colors">
                {currentTrack.title}
              </span>
              <span className="text-[7px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.2 rounded-full font-mono font-black shrink-0 tracking-wider">
                SPOTIFY
              </span>
            </div>
            <p className="text-[8px] sm:text-[9px] text-gray-400 font-medium truncate">{currentTrack.subtitle}</p>
          </div>
        </div>

        {/* Quick track browsing buttons */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <button 
            onClick={handlePrev}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition-all active:scale-95 text-[10px]"
            title="Previous Spotify Track"
          >
            <i className="fas fa-backward-step"></i>
          </button>

          <button 
            onClick={() => { onPlaySound?.('click'); onToggleOverlay(); }}
            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 flex items-center space-x-1.5"
            title="Open Full Spotify Player"
          >
            <i className="fab fa-spotify text-xs"></i>
            <span>{isOverlayOpen ? 'Close Player' : 'Open Spotify Player'}</span>
          </button>

          <button 
            onClick={handleNext}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition-all active:scale-95 text-[10px]"
            title="Next Spotify Track"
          >
            <i className="fas fa-forward-step"></i>
          </button>
        </div>

        {/* Hide bar button */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => {
              onPlaySound?.('outside');
              onUpdateSettings({ ...settings, showSpotifyWidget: false });
            }}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 text-gray-400 hover:text-red-400 transition-all flex items-center justify-center cursor-pointer"
            title="Hide Music Bar (Can re-enable in Settings)"
          >
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>

      </div>
    </div>
  );
};
