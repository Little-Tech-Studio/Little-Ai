import React, { useState, useRef, useEffect } from 'react';
import { generateImage, editImageWithPrompt } from '../services/geminiService';

interface CanvaStudioProps {
  onClose: () => void;
  onAttachImage: (base64Url: string) => void;
  initialImage?: string;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const CANVA_TEMPLATES = [
  { id: 'portrait', name: '✨ 4K Studio Portrait', prompt: '4K high-level professional studio portrait, perfect skin texture, cinematic lighting, sharp focus, highly detailed, masterfully shot', icon: 'fa-user-tie', color: 'from-purple-500 to-indigo-500' },
  { id: 'giggle', name: '🤪 Giggle Caricature', prompt: 'extreme funny face giggle caricature, goofy cartoon expression, highly amusing, hilarious, vibrant colors, 4k digital art', icon: 'fa-face-grin-squint', color: 'from-amber-400 to-orange-500' },
  { id: 'nobg', name: '✂️ Background Eraser', prompt: 'subject isolated on flat solid stark white transparent studio backdrop, high contrast edge detail, high-level studio render', icon: 'fa-scissors', color: 'from-teal-400 to-emerald-500' },
  { id: 'logo', name: '📐 Minimalist Logo', prompt: 'ultra minimalist geometric clean logo design, vector art, high level brand icon, white background, masterpiece of graphic design', icon: 'fa-compass-drafting', color: 'from-pink-500 to-rose-500' },
  { id: 'anime', name: '🌸 Anime Dreamscape', prompt: 'gorgeous aesthetic anime dreamscape style illustration, highly detailed, cherry blossom wind, magical lighting, 4k masterpiece', icon: 'fa-palette', color: 'from-fuchsia-400 to-purple-600' }
];

const FILTERS = [
  { id: 'none', name: 'Original', class: '' },
  { id: 'high-4k', name: '✨ 4K HDR Pro', style: { filter: 'contrast(1.15) saturate(1.1) brightness(1.02) sepia(0.05)' } },
  { id: 'retro', name: '📺 Retro Film', style: { filter: 'sepia(0.3) contrast(0.9) brightness(0.95)' } },
  { id: 'cyberpunk', name: '⚡ Cyber Neon', style: { filter: 'hue-rotate(30deg) saturate(1.8) contrast(1.1)' } },
  { id: 'warm', name: '🌅 Cozy Warmth', style: { filter: 'sepia(0.15) saturate(1.2) hue-rotate(-10deg)' } },
  { id: 'giggle-tint', name: '🤡 Comic Warp', style: { filter: 'saturate(2) contrast(1.3)' } }
];

export const CanvaStudio: React.FC<CanvaStudioProps> = ({ onClose, onAttachImage, initialImage, onPlaySound }) => {
  const [studioMode, setStudioMode] = useState<'ai' | 'canva_web'>('ai');
  const [prompt, setPrompt] = useState('');
  const [activeTemplate, setActiveTemplate] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<string>('none');
  const [imageUrl, setImageUrl] = useState<string | null>(initialImage || null);
  const [loading, setLoading] = useState(false);
  const [texts, setTexts] = useState<{ id: string; text: string; x: number; y: number; font: string; size: number }[]>([]);
  const [inputText, setInputText] = useState('');
  const [textFont, setTextFont] = useState('Inter');
  const [textSize, setTextSize] = useState(24);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const realCanvaUrl = "https://www.canva.com/?msockid=2c3b9bf10c0867de30e78c990d106603";

  useEffect(() => {
    if (initialImage) {
      setImageUrl(initialImage);
    }
  }, [initialImage]);

  const handleGenerate = async () => {
    if (!prompt.trim() && !activeTemplate) return;
    onPlaySound?.('click');
    setLoading(true);

    const targetPrompt = prompt || CANVA_TEMPLATES.find(t => t.id === activeTemplate)?.prompt || '';
    try {
      const result = initialImage 
        ? await editImageWithPrompt(initialImage, targetPrompt, true, aspectRatio)
        : await generateImage(targetPrompt, true, aspectRatio);
      if (result) {
        setImageUrl(result);
        onPlaySound?.('settings');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddText = () => {
    if (!inputText.trim()) return;
    onPlaySound?.('click');
    setTexts(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        text: inputText,
        x: 50,
        y: 50 + prev.length * 40,
        font: textFont,
        size: textSize
      }
    ]);
    setInputText('');
  };

  const handleClearTexts = () => {
    onPlaySound?.('outside');
    setTexts([]);
  };

  const applyAndSave = () => {
    if (!imageUrl) return;
    onPlaySound?.('click');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = img.naturalWidth || 800;
      canvas.height = img.naturalHeight || 800;

      // Apply Filter settings directly on the Canvas context if possible
      const selectedFilter = FILTERS.find(f => f.id === activeFilter);
      if (selectedFilter?.id === 'retro') {
        ctx.filter = 'sepia(0.3) contrast(0.9) brightness(0.95)';
      } else if (selectedFilter?.id === 'high-4k') {
        ctx.filter = 'contrast(1.15) saturate(1.15) brightness(1.02)';
      } else if (selectedFilter?.id === 'cyberpunk') {
        ctx.filter = 'hue-rotate(30deg) saturate(1.8) contrast(1.1)';
      } else if (selectedFilter?.id === 'warm') {
        ctx.filter = 'sepia(0.15) saturate(1.2) hue-rotate(-10deg)';
      } else if (selectedFilter?.id === 'giggle-tint') {
        ctx.filter = 'saturate(2) contrast(1.3)';
      } else {
        ctx.filter = 'none';
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none'; // reset

      // Render added text layers
      texts.forEach(t => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.ceil(t.size / 8);
        ctx.font = `bold ${t.size}px ${t.font === 'Mono' ? 'Courier New' : t.font === 'Serif' ? 'Georgia' : 'Arial'}`;
        ctx.textAlign = 'center';

        const pixelX = (t.x / 100) * canvas.width;
        const pixelY = (t.y / 100) * canvas.height;

        ctx.strokeText(t.text, pixelX, pixelY);
        ctx.fillText(t.text, pixelX, pixelY);
      });

      const processedUrl = canvas.toDataURL('image/png');
      onAttachImage(processedUrl);
      onClose();
    };
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-2xl z-[200] flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-300">
      <div className="w-full max-w-6xl bg-[#0a0a0c] border border-white/10 rounded-[2.5rem] shadow-5xl overflow-hidden flex flex-col h-[90vh]">
        
        {/* Header */}
        <header className="px-6 py-4 border-b border-white/5 flex flex-wrap items-center justify-between gap-4 bg-black/40">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 bg-gradient-to-tr from-cyan-400 via-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/15">
              <i className="fas fa-palette text-sm"></i>
            </span>
            <div>
              <h2 className="text-sm font-black text-primary tracking-[0.2em] uppercase leading-none">Canva Creative Studio</h2>
              <p className="text-[10px] text-secondary opacity-60 tracking-wider uppercase mt-1">AI Design Generator & Official Real Canva Web Integration</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="bg-black/60 p-1 rounded-2xl border border-white/10 flex items-center space-x-1">
              <button
                onClick={() => { onPlaySound?.('click'); setStudioMode('ai'); }}
                className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center space-x-1.5 ${
                  studioMode === 'ai'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fas fa-magic text-xs"></i>
                <span>AI Design Studio</span>
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); setStudioMode('canva_web'); }}
                className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center space-x-1.5 ${
                  studioMode === 'canva_web'
                    ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fas fa-external-link-alt text-xs"></i>
                <span>Real Canva.com Studio</span>
              </button>
            </div>

            <a
              href={realCanvaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onPlaySound?.('outside')}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 hover:text-cyan-300 text-[10px] font-black uppercase tracking-wider flex items-center space-x-1.5 transition-all"
              title="Open Official Canva in New Window"
            >
              <span>Canva Direct</span>
              <i className="fas fa-external-link-alt text-[9px]"></i>
            </a>

            <button onClick={onClose} className="w-9 h-9 border border-white/10 hover:border-white/20 hover:bg-white/5 rounded-full flex items-center justify-center text-secondary hover:text-primary transition-all ml-1">
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>
        </header>

        {/* Studio Workspace */}
        {studioMode === 'canva_web' ? (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-950">
            {/* Quick Canva Categories Navigation */}
            <div className="px-6 py-3 bg-black/60 border-b border-white/10 flex items-center justify-between overflow-x-auto no-scrollbar gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">Canva Shortcuts:</span>
                <a
                  href="https://www.canva.com/presentations/?msockid=2c3b9bf10c0867de30e78c990d106603"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-300 hover:text-white flex items-center space-x-1"
                >
                  <i className="fas fa-file-powerpoint text-cyan-400"></i>
                  <span>Presentations</span>
                </a>
                <a
                  href="https://www.canva.com/logos/?msockid=2c3b9bf10c0867de30e78c990d106603"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-300 hover:text-white flex items-center space-x-1"
                >
                  <i className="fas fa-shapes text-purple-400"></i>
                  <span>Logo Creator</span>
                </a>
                <a
                  href="https://www.canva.com/posters/?msockid=2c3b9bf10c0867de30e78c990d106603"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-300 hover:text-white flex items-center space-x-1"
                >
                  <i className="fas fa-image text-emerald-400"></i>
                  <span>Posters & Banners</span>
                </a>
                <a
                  href="https://www.canva.com/social-media/?msockid=2c3b9bf10c0867de30e78c990d106603"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-300 hover:text-white flex items-center space-x-1"
                >
                  <i className="fas fa-hashtag text-amber-400"></i>
                  <span>Social Posts</span>
                </a>
              </div>

              <a
                href={realCanvaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center space-x-1.5 shadow-lg shrink-0"
              >
                <span>Open Full Canva Workspace</span>
                <i className="fas fa-external-link-alt text-[9px]"></i>
              </a>
            </div>

            {/* Embedded Canva Workspace Iframe */}
            <div className="flex-1 relative w-full h-full bg-slate-900">
              <iframe
                src={realCanvaUrl}
                title="Official Canva Workspace"
                className="w-full h-full border-none"
                allow="camera; microphone; clipboard-write; encrypted-media"
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          
          {/* Controls Sidebar */}
          <aside className="w-full lg:w-96 border-r border-white/5 p-6 space-y-6 overflow-y-auto custom-scrollbar bg-black/20 flex-shrink-0">
            
            {/* Quick Templates */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Aesthetic Prompt Templates</label>
              <div className="grid grid-cols-1 gap-2">
                {CANVA_TEMPLATES.map(tmpl => (
                  <button
                    key={tmpl.id}
                    onClick={() => {
                      onPlaySound?.('click');
                      setActiveTemplate(tmpl.id);
                      setPrompt(tmpl.prompt);
                    }}
                    className={`flex items-center space-x-3.5 p-3 rounded-2xl border text-left transition-all ${
                      activeTemplate === tmpl.id
                        ? 'bg-white/10 border-white/35 shadow-xl scale-[1.02]'
                        : 'bg-white/5 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${tmpl.color} flex items-center justify-center text-white text-xs`}>
                      <i className={`fas ${tmpl.icon}`}></i>
                    </div>
                    <span className="text-[12px] font-black text-primary uppercase tracking-wider">{tmpl.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt Generator Input */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Creative Prompt Instruction</label>
              <div className="relative">
                <textarea
                  value={prompt}
                  onChange={e => {
                    setPrompt(e.target.value);
                    setActiveTemplate('');
                  }}
                  placeholder="Describe your design masterpiece or edits in detail..."
                  className="w-full h-24 bg-black/50 border border-white/15 rounded-xl p-3.5 text-xs text-primary focus:outline-none focus:border-blue-500/40 font-bold placeholder:text-gray-600 resize-none"
                />
              </div>
            </div>

            {/* Canvas Aspect Ratios */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {['1:1', '3:4', '16:9'].map(ratio => (
                  <button
                    key={ratio}
                    onClick={() => { onPlaySound?.('click'); setAspectRatio(ratio); }}
                    className={`py-2 text-[10px] font-bold rounded-lg border transition-all ${
                      aspectRatio === ratio
                        ? 'bg-blue-600 text-white border-blue-500 shadow-lg'
                        : 'bg-white/5 border-white/5 hover:border-white/10 text-secondary'
                    }`}
                  >
                    {ratio === '1:1' ? 'Square (1:1)' : ratio === '3:4' ? 'Portrait (3:4)' : 'Landscape (16:9)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Aesthetic Filters */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Aesthetic Grading Filters</label>
              <div className="grid grid-cols-2 gap-2">
                {FILTERS.map(f => (
                  <button
                    key={f.id}
                    onClick={() => { onPlaySound?.('click'); setActiveFilter(f.id); }}
                    className={`p-2.5 text-[10px] font-black uppercase tracking-widest rounded-xl border transition-all text-center ${
                      activeFilter === f.id
                        ? 'bg-white/10 border-white/30 text-white shadow-xl scale-[1.03]'
                        : 'bg-black/40 border-white/5 hover:border-white/10 text-secondary'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Add Custom Text Layers */}
            <div className="space-y-3 pt-2 border-t border-white/5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Canva Typography Overlays</label>
              <div className="space-y-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  placeholder="Type overlay text here..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-[11px] font-bold text-primary focus:outline-none"
                />
                
                <div className="flex space-x-2">
                  <select
                    value={textFont}
                    onChange={e => setTextFont(e.target.value)}
                    className="flex-1 bg-black/60 border border-white/15 rounded-xl px-2 py-2 text-[10px] font-bold text-primary focus:outline-none"
                  >
                    <option value="Inter">Sans (Inter)</option>
                    <option value="Serif">Serif (Georgia)</option>
                    <option value="Mono">Mono (Courier)</option>
                  </select>
                  <select
                    value={textSize}
                    onChange={e => setTextSize(Number(e.target.value))}
                    className="w-20 bg-black/60 border border-white/15 rounded-xl px-2 py-2 text-[10px] font-bold text-primary focus:outline-none"
                  >
                    <option value="16">16px</option>
                    <option value="24">24px</option>
                    <option value="36">36px</option>
                    <option value="48">48px</option>
                    <option value="64">64px</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleAddText}
                    className="py-2 rounded-xl bg-blue-600/15 border border-blue-500/20 hover:bg-blue-600 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
                  >
                    Add Layer
                  </button>
                  <button
                    onClick={handleClearTexts}
                    className="py-2 rounded-xl bg-rose-600/15 border border-rose-500/20 hover:bg-rose-600 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
                  >
                    Clear Text
                  </button>
                </div>
              </div>
            </div>

            {/* Action Triggers */}
            <button
              onClick={handleGenerate}
              disabled={loading || (!prompt.trim() && !activeTemplate)}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-20 text-white font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:shadow-blue-500/10 active:scale-95 transition-all flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <i className="fas fa-circle-notch fa-spin"></i>
                  <span>Generating Canvas...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-magic"></i>
                  <span>Synthesize Design</span>
                </>
              )}
            </button>

          </aside>

          {/* Interactive Canvas Output */}
          <main className="flex-1 p-8 flex flex-col items-center justify-center bg-[#060608]/50 relative">
            <canvas ref={canvasRef} className="hidden" />

            <div className="relative max-w-full max-h-[60vh] aspect-square rounded-3xl overflow-hidden bg-black/40 border border-white/10 shadow-3xl flex items-center justify-center group">
              {/* Wallpaper backdrop glow */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.08)_0%,transparent_70%)] pointer-events-none"></div>

              {imageUrl ? (
                <div className="relative w-full h-full p-4 flex items-center justify-center">
                  <img
                    src={imageUrl}
                    style={FILTERS.find(f => f.id === activeFilter)?.style || {}}
                    className="max-h-[50vh] object-contain rounded-2xl border border-white/5 transition-all duration-300"
                    alt="Canva Masterpiece"
                  />
                  
                  {/* Dynamic absolute text overlays */}
                  {texts.map(t => (
                    <div
                      key={t.id}
                      style={{
                        position: 'absolute',
                        left: `${t.x}%`,
                        top: `${t.y}%`,
                        transform: 'translate(-50%, -50%)',
                        color: 'white',
                        fontFamily: t.font === 'Mono' ? 'JetBrains Mono, Courier' : t.font === 'Serif' ? 'Playfair Display, Georgia' : 'Inter, Arial',
                        fontSize: `${t.size}px`,
                        fontWeight: 'bold',
                        textShadow: '0 2px 4px rgba(0,0,0,0.8), 0 0 10px rgba(0,0,0,0.5)',
                        pointerEvents: 'none',
                        userSelect: 'none'
                      }}
                      className="px-2 py-1 select-none whitespace-nowrap"
                    >
                      {t.text}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center p-8 opacity-30 space-y-4">
                  <i className="fas fa-images text-7xl text-gray-500 animate-pulse"></i>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em]">No Design Active: Choose a Template to Start</p>
                </div>
              )}

              {loading && (
                <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center space-y-4">
                  <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-400">Rendering Canva Layers...</p>
                </div>
              )}
            </div>

            {/* Footer sync controls */}
            {imageUrl && !loading && (
              <div className="mt-8 flex space-x-4 animate-in slide-in-from-bottom-2 duration-500">
                <button
                  onClick={applyAndSave}
                  className="px-8 py-3.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-500/10 transition-all flex items-center space-x-2 hover:scale-105"
                >
                  <i className="fas fa-check-circle"></i>
                  <span>Sync Masterpiece to Chat</span>
                </button>
              </div>
            )}
          </main>
        </div>
      )}

      </div>
    </div>
  );
};
