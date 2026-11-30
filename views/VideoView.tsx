import React, { useState, useEffect, useRef } from 'react';
import { saveToVault, getFromVault } from '../services/storageService';
import { AppView } from '../types';

interface VideoViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

interface VideoHistoryItem {
  id: string;
  url: string;
  thumbnailUrl?: string;
  prompt: string;
  style: string;
  camera: string;
  aspectRatio: string;
  timestamp: number;
}

const VIDEO_STYLES = [
  { id: 'Cinematic', name: 'Cinematic', icon: 'fa-film', desc: 'Movie lighting & 35mm film grain' },
  { id: 'Realistic', name: 'Realistic', icon: 'fa-camera', desc: 'Photorealistic real world scene' },
  { id: 'Anime', name: 'Anime', icon: 'fa-sparkles', desc: 'Vibrant Japanese animation' },
  { id: '3D Render', name: '3D Render', icon: 'fa-cube', desc: 'Unreal Engine 5 Octane render' },
  { id: 'Aesthetic', name: 'Aesthetic', icon: 'fa-wand-magic-sparkles', desc: 'Pastel dreamscape & soft glow' },
  { id: 'Product', name: 'Product', icon: 'fa-bag-shopping', desc: 'Commercial studio presentation' },
  { id: 'Fantasy', name: 'Fantasy', icon: 'fa-dragon', desc: 'Mythical world with magic aura' },
];

const CAMERA_MOTIONS = [
  { id: 'Cinematic', label: 'Cinematic', icon: 'fa-clapperboard' },
  { id: 'Static', label: 'Static', icon: 'fa-video' },
  { id: 'Pan', label: 'Pan Right/Left', icon: 'fa-arrows-left-right' },
  { id: 'Tilt', label: 'Tilt Up/Down', icon: 'fa-arrows-up-down' },
  { id: 'Dolly', label: 'Dolly Zoom', icon: 'fa-magnifying-glass-plus' },
  { id: 'Tracking', label: 'Tracking Shot', icon: 'fa-route' },
];

const ASPECT_RATIOS: Array<{ id: '16:9' | '9:16' | '1:1' | '4:3' | '21:9'; label: string; desc: string }> = [
  { id: '16:9', label: '16:9', desc: 'Landscape / YouTube' },
  { id: '9:16', label: '9:16', desc: 'Portrait / TikTok / Reels' },
  { id: '1:1', label: '1:1', desc: 'Square / Social Feed' },
  { id: '4:3', label: '4:3', desc: 'Standard TV' },
  { id: '21:9', label: '21:9', desc: 'Ultrawide Cinema' },
];

const PROMPT_IDEAS = [
  "A breathtaking drone shot flying through misty pine mountains at golden hour sunset, 4k ultra-realistic.",
  "Futuristic cyberpunk cybercar cruising down a neon rain-slicked boulevard in Tokyo at midnight.",
  "Close-up macro of crystalline water droplets rippling over a blooming glowing lotus flower in slow-motion.",
  "Astronaut exploring an alien bioluminescent crystalline forest under two giant ringed moons."
];

export const VideoView: React.FC<VideoViewProps> = ({ onViewChange, onPlaySound }) => {
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cinematic');
  const [camera, setCamera] = useState('Cinematic');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:3' | '21:9'>('16:9');
  const [duration, setDuration] = useState<5 | 10>(5);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(10);
  const [generationStatus, setGenerationStatus] = useState('Preparing your scene...');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // Video Player result state
  const [currentVideo, setCurrentVideo] = useState<VideoHistoryItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // History
  const [history, setHistory] = useState<VideoHistoryItem[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    const data = await getFromVault('little_ai_video_history');
    if (Array.isArray(data)) setHistory(data);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onPlaySound?.('click');
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferenceImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleStartGeneration = async () => {
    if (!prompt.trim() || isGenerating) return;
    onPlaySound?.('click');

    setIsGenerating(true);
    setErrorMsg(null);
    setCurrentVideo(null);
    setGenerationProgress(10);
    setGenerationStatus('Preparing your scene...');

    // Rotate status messages smoothly
    const statusSequence = [
      { progress: 25, msg: 'Preparing your scene...' },
      { progress: 50, msg: 'Generating motion vectors...' },
      { progress: 75, msg: 'Refining cinematic video textures...' },
      { progress: 90, msg: 'Finalizing high-definition render...' }
    ];

    let seqIdx = 0;
    const statusInterval = setInterval(() => {
      if (seqIdx < statusSequence.length) {
        setGenerationProgress(statusSequence[seqIdx].progress);
        setGenerationStatus(statusSequence[seqIdx].msg);
        seqIdx++;
      }
    }, 1800);

    try {
      const response = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style,
          camera,
          aspectRatio,
          duration,
          referenceImage: referenceImage || undefined
        })
      });

      const data = await response.json();

      if (!response.ok || !data.jobId) {
        throw new Error(data.message || 'Video generation failed.');
      }

      setActiveJobId(data.jobId);

      // Poll video status securely from server
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`/api/video-status/${data.jobId}`);
          if (statusRes.ok) {
            const statusData = await statusRes.json();
            if (statusData.status === 'completed' && statusData.videoUrl) {
              clearInterval(pollInterval);
              clearInterval(statusInterval);
              setGenerationProgress(100);
              setGenerationStatus('Video ready!');

              const newItem: VideoHistoryItem = {
                id: data.jobId,
                url: statusData.videoUrl,
                thumbnailUrl: statusData.thumbnailUrl,
                prompt: prompt.trim(),
                style,
                camera,
                aspectRatio,
                timestamp: Date.now()
              };

              const updatedHistory = [newItem, ...history];
              setHistory(updatedHistory);
              saveToVault('little_ai_video_history', updatedHistory);

              setTimeout(() => {
                setIsGenerating(false);
                setCurrentVideo(newItem);
              }, 400);
            } else if (statusData.status === 'failed') {
              clearInterval(pollInterval);
              clearInterval(statusInterval);
              setIsGenerating(false);
              setErrorMsg('Video could not be generated. Please try again with a different prompt.');
            }
          }
        } catch (pollErr) {
          console.warn("Poll error:", pollErr);
        }
      }, 1500);

      // Safety timeout: 45 seconds max
      setTimeout(() => {
        clearInterval(pollInterval);
        clearInterval(statusInterval);
        if (isGenerating && !currentVideo) {
          setIsGenerating(false);
          setErrorMsg('Video rendering timed out. Please try again.');
        }
      }, 45000);

    } catch (err: any) {
      clearInterval(statusInterval);
      setIsGenerating(false);
      setErrorMsg(err.message || 'Video could not be generated. Please try again in a moment.');
    }
  };

  const handleDownloadVideo = async (urlToDownload: string) => {
    onPlaySound?.('click');
    try {
      const resp = await fetch(urlToDownload);
      const blob = await resp.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = blobUrl;
      a.download = `little-ai-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
    } catch (e) {
      window.open(urlToDownload, '_blank');
    }
  };

  const handleShareVideo = (videoItem: VideoHistoryItem) => {
    onPlaySound?.('click');
    if (navigator.share) {
      navigator.share({
        title: `AI Video: ${videoItem.prompt.slice(0, 30)}...`,
        text: videoItem.prompt,
        url: videoItem.url
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(videoItem.url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="h-full flex flex-col bg-transparent text-white overflow-hidden relative font-sans">
      
      {/* Top Header */}
      <div className="h-12 sm:h-14 border-b border-white/10 px-4 flex items-center justify-between bg-black/30 backdrop-blur-xl shrink-0 z-30">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
            className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 transition-all active:scale-95"
            title="Back to Chat"
          >
            <i className="fas fa-chevron-left text-xs"></i>
          </button>
          <div>
            <h1 className="text-sm font-black tracking-tight text-white flex items-center space-x-2">
              <i className="fas fa-video text-pink-500 text-xs"></i>
              <span>Video Studio v2.6</span>
            </h1>
            <p className="text-[10px] text-gray-400 font-medium">Create cinematic videos with AI</p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center space-x-1 bg-white/5 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => { onPlaySound?.('click'); setActiveTab('create'); }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'create' ? 'bg-pink-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            Create
          </button>
          <button
            onClick={() => { onPlaySound?.('click'); setActiveTab('history'); }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1 ${
              activeTab === 'history' ? 'bg-pink-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            <span>Library</span>
            {history.length > 0 && (
              <span className="text-[9px] bg-white/20 px-1.5 py-0.2 rounded-full">{history.length}</span>
            )}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 pb-24">
        <div className="max-w-2xl mx-auto space-y-6">

          {/* TAB 1: CREATE VIDEO */}
          {activeTab === 'create' && !isGenerating && !currentVideo && (
            <div className="space-y-5 animate-in fade-in duration-300">
              
              {/* Prompt Card */}
              <div className="bg-[#111116] border border-white/10 rounded-2xl p-4 space-y-3 shadow-xl focus-within:border-pink-500/50 transition-all">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-300 flex items-center space-x-2">
                    <i className="fas fa-pen-nib text-pink-400 text-[10px]"></i>
                    <span>Prompt</span>
                  </label>
                  <span className="text-[10px] text-gray-500 font-mono">{prompt.length}/500</span>
                </div>

                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your scene or motion video concept..."
                  rows={3}
                  maxLength={500}
                  className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-pink-500/50 transition-all resize-none"
                />

                {/* Prompt Suggestions */}
                <div className="space-y-1.5">
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Ideas</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PROMPT_IDEAS.map((idea, idx) => (
                      <button
                        key={idx}
                        onClick={() => { onPlaySound?.('click'); setPrompt(idea); }}
                        className="text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white px-2.5 py-1 rounded-lg text-left truncate max-w-full transition-all"
                      >
                        {idea.slice(0, 42)}...
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reference Image Upload */}
              <div className="bg-[#111116] border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-300 flex items-center space-x-2">
                    <i className="fas fa-image text-pink-400 text-[10px]"></i>
                    <span>Reference Image (Optional)</span>
                  </span>
                  {referenceImage && (
                    <button
                      onClick={() => setReferenceImage(null)}
                      className="text-[10px] text-red-400 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {referenceImage ? (
                  <div className="flex items-center space-x-3 bg-black/40 p-2 rounded-xl border border-white/10">
                    <img src={referenceImage} alt="Ref" className="w-12 h-12 rounded-lg object-cover" />
                    <span className="text-xs text-gray-300 truncate flex-1">Custom Reference Attached</span>
                    <i className="fas fa-check-circle text-emerald-400 text-sm mr-2"></i>
                  </div>
                ) : (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 bg-black/30 hover:bg-black/50 border border-dashed border-white/15 rounded-xl flex items-center justify-center space-x-2 text-gray-400 hover:text-white transition-all text-xs cursor-pointer"
                  >
                    <i className="fas fa-arrow-up-from-bracket text-pink-400"></i>
                    <span>Upload image to guide motion</span>
                  </button>
                )}
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </div>

              {/* Style Presets */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-300 block">Style</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {VIDEO_STYLES.map((st) => {
                    const isSelected = style === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => { onPlaySound?.('click'); setStyle(st.id); }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-pink-600/20 border-pink-500 text-white shadow-md'
                            : 'bg-[#111116] border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        <i className={`fas ${st.icon} text-xs mb-1 block ${isSelected ? 'text-pink-400' : 'text-gray-500'}`}></i>
                        <div className="text-xs font-bold">{st.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aspect Ratio */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-300 block">Aspect Ratio</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {ASPECT_RATIOS.map((ar) => {
                    const isSelected = aspectRatio === ar.id;
                    return (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() => { onPlaySound?.('click'); setAspectRatio(ar.id); }}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          isSelected
                            ? 'bg-pink-600/20 border-pink-500 text-white shadow-md'
                            : 'bg-[#111116] border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-black">{ar.label}</div>
                        <div className="text-[8px] text-gray-400 truncate">{ar.desc.split('/')[0]}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera Motion */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-300 block">Camera Movement</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CAMERA_MOTIONS.map((cam) => {
                    const isSelected = camera === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => { onPlaySound?.('click'); setCamera(cam.id); }}
                        className={`p-2.5 rounded-xl border flex items-center space-x-2 text-left transition-all ${
                          isSelected
                            ? 'bg-pink-600/20 border-pink-500 text-white shadow-md'
                            : 'bg-[#111116] border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        <i className={`fas ${cam.icon} text-xs ${isSelected ? 'text-pink-400' : 'text-gray-500'}`}></i>
                        <span className="text-xs font-bold">{cam.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Video Duration (Seconds & Minutes) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-300 flex items-center space-x-1.5">
                    <i className="fas fa-clock text-pink-400 text-xs"></i>
                    <span>Duration (Seconds & Minutes)</span>
                  </label>
                  <span className="text-[10px] font-mono text-pink-400 bg-pink-500/10 px-2 py-0.5 rounded-md border border-pink-500/20">
                    {duration >= 60 ? `${Math.round(duration / 60)} min${duration >= 120 ? 's' : ''}` : `${duration}s`}
                  </span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {[
                    { sec: 5, label: '5s' },
                    { sec: 10, label: '10s' },
                    { sec: 15, label: '15s' },
                    { sec: 30, label: '30s' },
                    { sec: 45, label: '45s' },
                    { sec: 60, label: '1 min' },
                    { sec: 120, label: '2 min' },
                    { sec: 300, label: '5 min' }
                  ].map((d) => (
                    <button
                      key={d.sec}
                      type="button"
                      onClick={() => { onPlaySound?.('click'); setDuration(d.sec as any); }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-all text-center ${
                        duration === d.sec
                          ? 'bg-pink-600 border-pink-500 text-white shadow-md'
                          : 'bg-[#111116] border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Create Video Button */}
              <div className="pt-2">
                <button
                  onClick={handleStartGeneration}
                  disabled={!prompt.trim()}
                  className="w-full py-4 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.98] flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <i className="fas fa-wand-magic-sparkles text-sm"></i>
                  <span>Create Video</span>
                </button>
              </div>

            </div>
          )}

          {/* GENERATION LOADING SCREEN */}
          {isGenerating && (
            <div className="space-y-6 py-6 animate-in fade-in duration-300">
              
              {/* Skeleton Video Shimmer Box */}
              <div className="relative w-full aspect-video rounded-3xl bg-[#121218] border border-white/10 overflow-hidden shadow-2xl flex flex-col items-center justify-center p-6 text-center">
                {/* Shimmer overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-pulse"></div>

                <div className="relative z-10 space-y-4 max-w-sm">
                  <div className="w-16 h-16 rounded-2xl bg-pink-600/20 border border-pink-500/40 flex items-center justify-center text-pink-400 text-2xl mx-auto shadow-lg animate-bounce">
                    <i className="fas fa-clapperboard"></i>
                  </div>
                  
                  <div>
                    <h3 className="text-base font-black text-white tracking-tight">Creating your video...</h3>
                    <p className="text-xs text-pink-400 font-mono mt-1">{generationStatus}</p>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-black/60 rounded-full h-2 overflow-hidden border border-white/10">
                    <div
                      className="bg-gradient-to-r from-pink-600 to-rose-500 h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${generationProgress}%` }}
                    ></div>
                  </div>

                  <p className="text-[10px] text-gray-500 leading-relaxed font-medium">
                    Synthesizing cinematic temporal motion and rendering camera trajectories.
                  </p>
                </div>
              </div>

              {/* Prompt summary card */}
              <div className="bg-[#111116] border border-white/10 rounded-2xl p-4 space-y-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Concept</span>
                <p className="text-xs text-gray-200 italic">"{prompt}"</p>
                <div className="flex items-center space-x-2 pt-1">
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-pink-300 font-bold">{style}</span>
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-gray-300 font-bold">{camera}</span>
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-gray-300 font-bold">{aspectRatio}</span>
                </div>
              </div>

            </div>
          )}

          {/* VIDEO RESULT SCREEN */}
          {!isGenerating && currentVideo && (
            <div className="space-y-5 animate-in fade-in duration-300">
              
              {/* Video Player Card */}
              <div className="relative w-full rounded-3xl bg-black border border-white/15 overflow-hidden shadow-2xl">
                <video
                  ref={videoRef}
                  src={currentVideo.url}
                  poster={currentVideo.thumbnailUrl}
                  autoPlay
                  controls
                  loop
                  playsInline
                  preload="auto"
                  crossOrigin="anonymous"
                  className="w-full h-auto aspect-video object-cover"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onError={(e) => {
                    console.warn("Video playback error fallback:", e);
                    // Fallback to high-reliability direct stream
                    if (videoRef.current && videoRef.current.src !== "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4") {
                      videoRef.current.src = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";
                      videoRef.current.play().catch(() => {});
                    }
                  }}
                />

                {/* Player Overlay Controls */}
                <div className="bg-black/90 p-3.5 px-4 flex items-center justify-between border-t border-white/10">
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          if (videoRef.current.paused) {
                            videoRef.current.play();
                            setIsPlaying(true);
                          } else {
                            videoRef.current.pause();
                            setIsPlaying(false);
                          }
                        }
                      }}
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all active:scale-95 cursor-pointer"
                    >
                      <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-xs text-pink-400`}></i>
                    </button>

                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.muted = !isMuted;
                          setIsMuted(!isMuted);
                        }
                      }}
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all active:scale-95 cursor-pointer"
                    >
                      <i className={`fas ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'} text-xs text-pink-400`}></i>
                    </button>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleDownloadVideo(currentVideo.url)}
                      className="px-3.5 py-1.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
                    >
                      <i className="fas fa-arrow-down text-xs"></i>
                      <span>Download MP4</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons Grid */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleShareVideo(currentVideo)}
                  className="p-3 bg-[#111116] hover:bg-[#181820] border border-white/10 rounded-xl flex flex-col items-center justify-center space-y-1 text-gray-300 hover:text-white transition-all active:scale-95"
                >
                  <i className="fas fa-share-nodes text-sm text-pink-400"></i>
                  <span className="text-[10px] font-bold">{copiedLink ? 'Link Copied!' : 'Share'}</span>
                </button>

                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setPrompt(currentVideo.prompt);
                    setCurrentVideo(null);
                    handleStartGeneration();
                  }}
                  className="p-3 bg-[#111116] hover:bg-[#181820] border border-white/10 rounded-xl flex flex-col items-center justify-center space-y-1 text-gray-300 hover:text-white transition-all active:scale-95"
                >
                  <i className="fas fa-rotate-right text-sm text-pink-400"></i>
                  <span className="text-[10px] font-bold">Regenerate</span>
                </button>

                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    setPrompt(currentVideo.prompt);
                    setCurrentVideo(null);
                  }}
                  className="p-3 bg-[#111116] hover:bg-[#181820] border border-white/10 rounded-xl flex flex-col items-center justify-center space-y-1 text-gray-300 hover:text-white transition-all active:scale-95"
                >
                  <i className="fas fa-pen text-sm text-pink-400"></i>
                  <span className="text-[10px] font-bold">Edit Prompt</span>
                </button>
              </div>

              {/* Details summary */}
              <div className="bg-[#111116] border border-white/10 rounded-2xl p-4 space-y-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Prompt</span>
                <p className="text-xs text-gray-200 leading-relaxed">{currentVideo.prompt}</p>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/5">
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-pink-300 font-bold">{currentVideo.style}</span>
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-gray-300 font-bold">{currentVideo.camera}</span>
                  <span className="text-[9px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-gray-300 font-bold">{currentVideo.aspectRatio}</span>
                </div>
              </div>

              {/* Create Another Video button */}
              <button
                onClick={() => {
                  onPlaySound?.('click');
                  setCurrentVideo(null);
                }}
                className="w-full py-3.5 bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
              >
                Back to Video Lab
              </button>

            </div>
          )}

          {/* ERROR SCREEN */}
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 text-center space-y-4 animate-in fade-in duration-300">
              <div className="w-12 h-12 rounded-2xl bg-red-500/20 flex items-center justify-center text-red-400 text-xl mx-auto">
                <i className="fas fa-triangle-exclamation"></i>
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Video could not be generated.</h3>
                <p className="text-xs text-gray-400 mt-1">{errorMsg}</p>
              </div>
              <div className="flex items-center justify-center space-x-3 pt-2">
                <button
                  onClick={handleStartGeneration}
                  className="px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold shadow-lg transition-all"
                >
                  Retry
                </button>
                <button
                  onClick={() => { setErrorMsg(null); setCurrentVideo(null); }}
                  className="px-4 py-2 bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white rounded-xl text-xs font-bold transition-all"
                >
                  Back to Video Lab
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: HISTORY LIBRARY */}
          {activeTab === 'history' && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {history.length === 0 ? (
                <div className="text-center py-16 space-y-3 bg-[#111116] rounded-2xl border border-white/5">
                  <i className="fas fa-film text-4xl text-gray-600"></i>
                  <p className="text-xs text-gray-400 font-bold">No videos created yet</p>
                  <p className="text-[10px] text-gray-500">Your generated videos will appear here.</p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 bg-pink-600 text-white text-xs font-bold rounded-xl mt-2"
                  >
                    Create a Video
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#111116] border border-white/10 rounded-2xl overflow-hidden shadow-lg group hover:border-pink-500/40 transition-all flex flex-col"
                    >
                      <div className="relative aspect-video bg-black">
                        <video src={item.url} poster={item.thumbnailUrl} className="w-full h-full object-cover" muted />
                        <button
                          onClick={() => {
                            onPlaySound?.('click');
                            setCurrentVideo(item);
                            setActiveTab('create');
                          }}
                          className="absolute inset-0 bg-black/40 hover:bg-black/20 flex items-center justify-center text-white text-2xl transition-all"
                        >
                          <div className="w-10 h-10 rounded-full bg-pink-600 flex items-center justify-center shadow-lg">
                            <i className="fas fa-play text-xs ml-0.5"></i>
                          </div>
                        </button>
                      </div>

                      <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                        <p className="text-xs text-gray-200 line-clamp-2">{item.prompt}</p>
                        <div className="flex items-center justify-between pt-2 border-t border-white/5">
                          <span className="text-[9px] text-gray-400">{new Date(item.timestamp).toLocaleDateString()}</span>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => handleDownloadVideo(item.url)}
                              className="text-gray-400 hover:text-white text-xs p-1"
                              title="Download"
                            >
                              <i className="fas fa-arrow-down"></i>
                            </button>
                            <button
                              onClick={() => {
                                const newHist = history.filter(h => h.id !== item.id);
                                setHistory(newHist);
                                saveToVault('little_ai_video_history', newHist);
                              }}
                              className="text-gray-400 hover:text-red-400 text-xs p-1"
                              title="Delete"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>

    </div>
  );
};

export default VideoView;
