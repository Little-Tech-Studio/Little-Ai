import React, { useState, useRef, useEffect } from 'react';
import { generateImage, editImageWithPrompt } from '../services/geminiService';

interface PhotoshopStudioProps {
  onClose: () => void;
  onAttachImage: (base64Url: string) => void;
  initialImage?: string;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

interface PhotoshopLayer {
  id: string;
  name: string;
  opacity: number;
  visible: boolean;
  type: 'image' | 'paint' | 'adjust';
  color?: string;
}

export const PhotoshopStudio: React.FC<PhotoshopStudioProps> = ({ onClose, onAttachImage, initialImage, onPlaySound }) => {
  const [activeTool, setActiveTool] = useState<string>('brush');
  const [activeColor, setActiveColor] = useState<string>('#ec4899');
  const [brushSize, setBrushSize] = useState<number>(10);
  const [opacity, setOpacity] = useState<number>(100);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImage || null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');

  // Photoshop layers
  const [layers, setLayers] = useState<PhotoshopLayer[]>([
    { id: 'fx', name: '✨ AI High-End Glow FX', opacity: 80, visible: true, type: 'adjust' },
    { id: 'brush-layer', name: '🎨 Paint Layer', opacity: 100, visible: true, type: 'paint' },
    { id: 'subject', name: '👤 Subject Layer (Portrait)', opacity: 100, visible: true, type: 'image' },
    { id: 'bg', name: '🌄 Background Canvas', opacity: 60, visible: true, type: 'image' }
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>('subject');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialImage) {
      setImageUrl(initialImage);
    }
  }, [initialImage]);

  // Handle Paint Layer drawing
  useEffect(() => {
    const paintCanvas = paintCanvasRef.current;
    if (!paintCanvas) return;
    const ctx = paintCanvas.getContext('2d');
    if (!ctx) return;

    // Set sizes
    paintCanvas.width = 600;
    paintCanvas.height = 600;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'brush' && activeTool !== 'eraser') return;
    const paintCanvas = paintCanvasRef.current;
    if (!paintCanvas) return;
    const ctx = paintCanvas.getContext('2d');
    if (!ctx) return;

    isDrawingRef.current = true;
    const rect = paintCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = activeTool === 'eraser' ? 'rgba(0,0,0,1)' : activeColor;
    ctx.globalCompositeOperation = activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.lineWidth = brushSize;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const paintCanvas = paintCanvasRef.current;
    if (!paintCanvas) return;
    const ctx = paintCanvas.getContext('2d');
    if (!ctx) return;

    const rect = paintCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleMouseUp = () => {
    isDrawingRef.current = false;
  };

  // Run complex Photoshop tool actions
  const triggerToolAction = async (actionId: string) => {
    onPlaySound?.('click');
    if (actionId === 'clear-paint') {
      const paintCanvas = paintCanvasRef.current;
      if (paintCanvas) {
        const ctx = paintCanvas.getContext('2d');
        ctx?.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
      }
      return;
    }

    setGenerating(true);
    try {
      let prompt = '';
      if (actionId === '4k-portrait') {
        prompt = 'ultra 4k highly realistic studio portrait of a model, flawless high level retouched skin, cinematic ambient direct lighting, masterpiece photography';
      } else if (actionId === 'giggle') {
        prompt = 'extreme giggle hilarious face caricature, crazy funny expression, highly cartoonish, digital art parody';
      } else if (actionId === 'remove-bg') {
        prompt = 'subject portrait standing isolated, background completely transparent matte black, high contrast edges, alpha channel render';
      } else if (actionId === 'logo') {
        prompt = 'minimal clean modern futuristic vector logo mark, dark background, perfect geometric alignment, vector asset';
      }

      if (prompt) {
        const result = initialImage 
          ? await editImageWithPrompt(initialImage, prompt, true, '1:1')
          : await generateImage(prompt, true, '1:1');
        if (result) {
          setImageUrl(result);
          onPlaySound?.('settings');
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  // Render composite image and return
  const handleExport = () => {
    onPlaySound?.('click');
    const compositeCanvas = canvasRef.current;
    const paintCanvas = paintCanvasRef.current;
    if (!compositeCanvas || !paintCanvas) return;

    const ctx = compositeCanvas.getContext('2d');
    if (!ctx) return;

    compositeCanvas.width = 800;
    compositeCanvas.height = 800;

    // Draw background color or default workspace
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, 800, 800);

    // Composite layers from bottom to top
    // 1. BG Layer if visible
    const bgLayer = layers.find(l => l.id === 'bg');
    if (bgLayer?.visible && imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = imageUrl;
      ctx.globalAlpha = bgLayer.opacity / 100;
      ctx.filter = 'blur(10px) brightness(0.6)';
      ctx.drawImage(img, 0, 0, 800, 800);
      ctx.filter = 'none';
    }

    // 2. Subject Layer
    const subjectLayer = layers.find(l => l.id === 'subject');
    if (subjectLayer?.visible && imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = imageUrl;
      ctx.globalAlpha = subjectLayer.opacity / 100;
      
      // Keep portrait aspect or center
      ctx.drawImage(img, 50, 50, 700, 700);
    }

    // 3. Paint Layer
    const paintLayer = layers.find(l => l.id === 'brush-layer');
    if (paintLayer?.visible) {
      ctx.globalAlpha = paintLayer.opacity / 100;
      ctx.drawImage(paintCanvas, 0, 0, 800, 800);
    }

    // 4. Glow FX overlay
    const fxLayer = layers.find(l => l.id === 'fx');
    if (fxLayer?.visible) {
      ctx.globalAlpha = fxLayer.opacity / 100;
      ctx.fillStyle = 'rgba(236, 72, 153, 0.08)'; // pink overlay glow
      ctx.fillRect(0, 0, 800, 800);
    }

    const outputUrl = compositeCanvas.toDataURL('image/png');
    onAttachImage(outputUrl);
    onClose();
  };

  const toggleLayerVisibility = (id: string) => {
    onPlaySound?.('click');
    setLayers(prev => prev.map(l => l.id === id ? { ...l, visible: !l.visible } : l));
  };

  const updateLayerOpacity = (id: string, val: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, opacity: val } : l));
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-6xl bg-[#09090b] border border-white/10 rounded-[2.5rem] shadow-5xl overflow-hidden flex flex-col h-[90vh]">
        
        {/* Header */}
        <header className="px-8 py-5 border-b border-white/5 flex items-center justify-between bg-black/50">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-white shadow-lg">
              <i className="fas fa-crop-simple text-sm"></i>
            </span>
            <div>
              <h2 className="text-sm font-black text-primary tracking-[0.2em] uppercase leading-none">Photoshop Creative Layer Editor</h2>
              <p className="text-[10px] text-secondary opacity-60 tracking-wider uppercase mt-1">Surgical 4K Portrait enhancements, caricature warp toolkits & background eraser</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 border border-white/10 hover:border-white/20 hover:bg-white/5 rounded-full flex items-center justify-center text-secondary hover:text-primary transition-all">
            <i className="fas fa-times text-xs"></i>
          </button>
        </header>

        {/* Photoshop Grid Workspace */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Toolbar */}
          <div className="w-20 border-r border-white/5 bg-[#070709] flex flex-col items-center py-6 space-y-4 flex-shrink-0">
            <label className="text-[8px] font-black uppercase text-gray-600 tracking-widest mb-1">Tools</label>
            {[
              { id: 'pointer', icon: 'fa-mouse-pointer', tooltip: 'Move & Transform' },
              { id: 'wand', icon: 'fa-wand-magic-sparkles', tooltip: 'Magic Wand Selection' },
              { id: 'brush', icon: 'fa-paint-brush', tooltip: 'Creative Paint Layer' },
              { id: 'eraser', icon: 'fa-eraser', tooltip: 'Background Eraser' },
              { id: 'crop', icon: 'fa-crop-simple', tooltip: 'Crop Layer bounds' }
            ].map(tool => (
              <button
                key={tool.id}
                onClick={() => { onPlaySound?.('click'); setActiveTool(tool.id); }}
                className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-all relative group ${
                  activeTool === tool.id
                    ? 'bg-gradient-to-tr from-pink-600 to-indigo-600 text-white border-transparent shadow-lg'
                    : 'bg-white/5 border-white/5 hover:border-white/10 text-secondary hover:text-primary'
                }`}
                title={tool.tooltip}
              >
                <i className={`fas ${tool.icon} text-sm`}></i>
              </button>
            ))}

            {/* Brush Settings */}
            {(activeTool === 'brush' || activeTool === 'eraser') && (
              <div className="pt-4 border-t border-white/5 w-full px-2 flex flex-col items-center space-y-3.5">
                <div className="w-8 h-8 rounded-full border border-white/20 cursor-pointer overflow-hidden relative">
                  <input
                    type="color"
                    value={activeColor}
                    onChange={e => setActiveColor(e.target.value)}
                    className="absolute inset-0 w-full h-full scale-150 cursor-pointer"
                  />
                </div>
                <input
                  type="range"
                  min="2"
                  max="40"
                  value={brushSize}
                  onChange={e => setBrushSize(Number(e.target.value))}
                  className="w-12 accent-pink-500 cursor-pointer"
                  title="Brush size"
                />
                <span className="text-[8px] font-mono font-bold text-secondary">{brushSize}px</span>
              </div>
            )}
          </div>

          {/* Center Sandbox Canvas */}
          <div className="flex-1 bg-[#050507] p-8 flex items-center justify-center relative overflow-hidden">
            <canvas ref={canvasRef} className="hidden" />
            
            {/* Transparent backdrop pattern */}
            <div className="absolute inset-0 bg-[linear-gradient(45deg,#0e0e11_25%,transparent_25%),linear-gradient(-45deg,#0e0e11_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#0e0e11_75%),linear-gradient(-45deg,transparent_75%,#0e0e11_75%)] bg-[size:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] opacity-20 pointer-events-none"></div>

            <div className="relative max-h-[55vh] aspect-square rounded-2xl bg-[#0a0a0c]/80 border border-white/10 shadow-3xl overflow-hidden flex items-center justify-center">
              
              {imageUrl && layers.find(l => l.id === 'bg')?.visible && (
                <img
                  src={imageUrl}
                  style={{ opacity: (layers.find(l => l.id === 'bg')?.opacity || 100) / 100, filter: 'blur(8px) brightness(0.6)' }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-all duration-300"
                  alt="Backdrop Layer"
                />
              )}

              {imageUrl && layers.find(l => l.id === 'subject')?.visible && (
                <img
                  src={imageUrl}
                  style={{ opacity: (layers.find(l => l.id === 'subject')?.opacity || 100) / 100 }}
                  className="absolute max-h-[50vh] object-contain rounded-xl pointer-events-none transition-all duration-300"
                  alt="Subject Layer"
                />
              )}

              {/* Paint Layer Canvas */}
              <canvas
                ref={paintCanvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                style={{ opacity: (layers.find(l => l.id === 'brush-layer')?.opacity || 100) / 100 }}
                className="absolute inset-0 z-30 cursor-crosshair max-h-[50vh]"
              />

              {/* FX Glow Layer */}
              {layers.find(l => l.id === 'fx')?.visible && (
                <div 
                  style={{ opacity: (layers.find(l => l.id === 'fx')?.opacity || 80) / 100 }}
                  className="absolute inset-0 bg-gradient-to-tr from-pink-500/10 via-transparent to-blue-500/10 pointer-events-none z-40"
                />
              )}

              {generating && (
                <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center space-y-4 z-50">
                  <div className="w-12 h-12 border-4 border-pink-500/10 border-t-pink-500 rounded-full animate-spin"></div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-pink-500">Photoshop AI Neural Rendering...</p>
                </div>
              )}
            </div>

            {/* Float layer hint */}
            <div className="absolute bottom-4 left-6 text-[9px] font-mono text-secondary bg-[#0a0a0d] border border-white/5 px-3.5 py-1.5 rounded-full select-none">
              ● Active Layer: <span className="text-pink-500 font-bold uppercase">{layers.find(l => l.id === activeLayerId)?.name}</span>
            </div>
          </div>

          {/* Right Side Stack & Neural Filters */}
          <aside className="w-80 border-l border-white/5 bg-[#070709] p-6 flex flex-col overflow-y-auto custom-scrollbar flex-shrink-0 space-y-6">
            
            {/* Neural AI Tool Kits */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Neural Filters & Actions</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: '4k-portrait', name: '✨ 4K Studio', icon: 'fa-wand-magic' },
                  { id: 'giggle', name: '🤪 Funny Warp', icon: 'fa-face-laugh' },
                  { id: 'remove-bg', name: '✂️ Clear BG', icon: 'fa-scissors' },
                  { id: 'logo', name: '📐 Brand Logo', icon: 'fa-circle-check' }
                ].map(action => (
                  <button
                    key={action.id}
                    onClick={() => triggerToolAction(action.id)}
                    className="p-3 bg-white/5 border border-white/5 hover:border-white/15 rounded-xl text-left transition-all hover:scale-103"
                  >
                    <i className={`fas ${action.icon} text-secondary text-xs mb-1.5`}></i>
                    <span className="block text-[10px] font-black uppercase text-primary tracking-wide">{action.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom AI Neural Prompt */}
            <div className="space-y-3 pt-2 border-t border-white/5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Custom Prompt Instruction</label>
              <div className="relative">
                <textarea
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  placeholder="Enter prompt along with your picture to edit at a high level..."
                  className="w-full h-24 bg-black/50 border border-white/15 rounded-xl p-3.5 text-xs text-primary focus:outline-none focus:border-indigo-500/40 font-bold placeholder:text-gray-600 resize-none"
                />
              </div>
              <button
                onClick={async () => {
                  if (!prompt.trim()) return;
                  onPlaySound?.('click');
                  setGenerating(true);
                  try {
                    const result = imageUrl 
                      ? await editImageWithPrompt(imageUrl, prompt, true, '1:1')
                      : await generateImage(prompt, true, '1:1');
                    if (result) {
                      setImageUrl(result);
                      onPlaySound?.('settings');
                    }
                  } catch (e) {
                    console.error(e);
                  } finally {
                    setGenerating(false);
                  }
                }}
                disabled={!prompt.trim() || generating}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40"
              >
                🔮 Custom Neural Edit
              </button>
            </div>

            {/* Clear Paint Layer Button */}
            <button
              onClick={() => triggerToolAction('clear-paint')}
              className="w-full py-2 border border-white/10 hover:bg-white/5 rounded-xl text-[10px] font-black text-secondary hover:text-primary uppercase tracking-widest transition-all"
            >
              Clear Paint Layer
            </button>

            {/* Photoshop Layer Stack List */}
            <div className="space-y-3 pt-4 border-t border-white/5 flex-1 flex flex-col">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary">Layer Panel</label>
                <i className="fas fa-layer-group text-xs text-secondary opacity-60"></i>
              </div>
              
              <div className="space-y-2.5 flex-1 overflow-y-auto no-scrollbar">
                {layers.map(layer => (
                  <div
                    key={layer.id}
                    onClick={() => { onPlaySound?.('click'); setActiveLayerId(layer.id); }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      activeLayerId === layer.id
                        ? 'bg-white/10 border-white/30'
                        : 'bg-black/35 border-white/5 hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLayerVisibility(layer.id);
                          }}
                          className={`w-6 h-6 rounded flex items-center justify-center hover:bg-white/10 transition-colors text-xs ${
                            layer.visible ? 'text-primary' : 'text-gray-600'
                          }`}
                        >
                          <i className={`fas ${layer.visible ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                        </button>
                        <span className="text-[11px] font-black uppercase tracking-wider text-primary">{layer.name}</span>
                      </div>
                    </div>
                    
                    {/* Layer Opacity bar */}
                    <div className="flex items-center space-x-2 pl-8">
                      <span className="text-[8px] font-mono text-secondary opacity-60">OPAC</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={layer.opacity}
                        onClick={e => e.stopPropagation()}
                        onChange={e => updateLayerOpacity(layer.id, Number(e.target.value))}
                        className="flex-1 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-pink-500"
                      />
                      <span className="text-[8px] font-mono text-primary w-6 text-right">{layer.opacity}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sync Workspace Image back to conversation */}
            <div className="space-y-2 pt-4 border-t border-white/5">
              <button
                onClick={handleExport}
                className="w-full py-3.5 bg-gradient-to-r from-pink-600 via-fuchsia-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-xl hover:shadow-pink-500/10 active:scale-95"
              >
                Sync Canvas to Chat
              </button>
            </div>

          </aside>

        </div>

      </div>
    </div>
  );
};
