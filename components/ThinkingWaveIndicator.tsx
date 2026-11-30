import React from 'react';

interface ThinkingWaveIndicatorProps {
  accentColor?: 'rose' | 'sky' | 'emerald' | 'amber' | 'purple';
  thinkingMode?: 'fast' | 'fast_thinking' | 'max_thinking' | 'written';
}

const ACCENT_CONFIGS: Record<string, {
  primary: string;
  secondary: string;
  glow: string;
  bgGlow: string;
  border: string;
  text: string;
  badge: string;
}> = {
  rose: {
    primary: 'from-pink-500 via-rose-500 to-fuchsia-500',
    secondary: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.6)',
    bgGlow: 'bg-rose-500/10',
    border: 'border-pink-500/30',
    text: 'text-pink-400',
    badge: 'bg-pink-500/20 text-pink-300'
  },
  sky: {
    primary: 'from-sky-400 via-cyan-400 to-blue-500',
    secondary: '#0ea5e9',
    glow: 'rgba(14, 165, 233, 0.6)',
    bgGlow: 'bg-sky-500/10',
    border: 'border-sky-500/30',
    text: 'text-sky-400',
    badge: 'bg-sky-500/20 text-sky-300'
  },
  emerald: {
    primary: 'from-emerald-400 via-teal-400 to-green-500',
    secondary: '#10b981',
    glow: 'rgba(16, 185, 129, 0.6)',
    bgGlow: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    text: 'text-emerald-400',
    badge: 'bg-emerald-500/20 text-emerald-300'
  },
  amber: {
    primary: 'from-amber-400 via-orange-400 to-yellow-500',
    secondary: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.6)',
    bgGlow: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
    badge: 'bg-amber-500/20 text-amber-300'
  },
  purple: {
    primary: 'from-purple-400 via-violet-400 to-fuchsia-500',
    secondary: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.6)',
    bgGlow: 'bg-purple-500/10',
    border: 'border-purple-500/30',
    text: 'text-purple-400',
    badge: 'bg-purple-500/20 text-purple-300'
  }
};

export const ThinkingWaveIndicator: React.FC<ThinkingWaveIndicatorProps> = ({
  accentColor = 'rose',
  thinkingMode = 'fast'
}) => {
  const config = ACCENT_CONFIGS[accentColor] || ACCENT_CONFIGS.rose;

  const modeLabel = 
    thinkingMode === 'fast_thinking' ? 'Deep Thoughts & Synthesis' :
    thinkingMode === 'max_thinking' ? 'Deep Reasoning Engine' :
    thinkingMode === 'written' ? 'Articulate Prose Crafting' :
    'Reflecting & Crafting Sweet Reply';

  return (
    <div className="flex flex-col items-start space-y-1.5 mb-2 pl-4 sm:pl-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Fluid Thinking Wave Bubble */}
      <div className={`relative px-4 py-2.5 rounded-2xl border backdrop-blur-xl flex items-center space-x-3 shadow-2xl overflow-hidden ${config.bgGlow} ${config.border}`}
        style={{
          boxShadow: `0 0 25px ${config.glow}, inset 0 0 15px rgba(255,255,255,0.05)`
        }}
      >
        {/* Dynamic Fluid Animated Gradient Background Sheen */}
        <div className={`absolute inset-0 bg-gradient-to-r ${config.primary} opacity-15 animate-[pulse_2s_ease-in-out_infinite]`}></div>

        {/* Animated Fluid Soundwave / Neural Bars */}
        <div className="flex items-center space-x-1 relative z-10 h-4">
          <span 
            className="w-1 rounded-full animate-[wavePulse_1.2s_ease-in-out_infinite] bg-current"
            style={{ 
              backgroundColor: config.secondary, 
              animationDelay: '0ms',
              boxShadow: `0 0 8px ${config.glow}` 
            }}
          />
          <span 
            className="w-1 rounded-full animate-[wavePulse_1.2s_ease-in-out_infinite] bg-current"
            style={{ 
              backgroundColor: config.secondary, 
              animationDelay: '150ms',
              boxShadow: `0 0 8px ${config.glow}` 
            }}
          />
          <span 
            className="w-1 rounded-full animate-[wavePulse_1.2s_ease-in-out_infinite] bg-current"
            style={{ 
              backgroundColor: config.secondary, 
              animationDelay: '300ms',
              boxShadow: `0 0 8px ${config.glow}` 
            }}
          />
          <span 
            className="w-1 rounded-full animate-[wavePulse_1.2s_ease-in-out_infinite] bg-current"
            style={{ 
              backgroundColor: config.secondary, 
              animationDelay: '450ms',
              boxShadow: `0 0 8px ${config.glow}` 
            }}
          />
          <span 
            className="w-1 rounded-full animate-[wavePulse_1.2s_ease-in-out_infinite] bg-current"
            style={{ 
              backgroundColor: config.secondary, 
              animationDelay: '600ms',
              boxShadow: `0 0 8px ${config.glow}` 
            }}
          />
        </div>

        {/* Fluid SVG Sine-Wave Harmonic */}
        <div className="relative z-10 w-16 h-3 flex items-center overflow-hidden">
          <svg className="w-full h-full" viewBox="0 0 60 12" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M0 6 Q 7.5 0, 15 6 T 30 6 T 45 6 T 60 6"
              stroke={config.secondary}
              strokeWidth="2"
              strokeLinecap="round"
              className="animate-[fluidWave_1.8s_linear_infinite]"
              style={{ filter: `drop-shadow(0 0 4px ${config.glow})` }}
            />
          </svg>
        </div>

        <div className="h-3 w-px bg-white/20 relative z-10"></div>

        {/* Text & Engine Status */}
        <div className="flex items-center space-x-2 relative z-10">
          <span className={`text-[11px] font-bold tracking-wide ${config.text} drop-shadow-sm`}>
            Little AI is thinking...
          </span>
          <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border border-white/10 ${config.badge}`}>
            {modeLabel}
          </span>
        </div>
      </div>
    </div>
  );
};
