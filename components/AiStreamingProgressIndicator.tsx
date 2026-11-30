import React, { useMemo } from 'react';

interface AiStreamingProgressIndicatorProps {
  progress?: number; // 0 to 100
  wordCount?: number;
  isStreaming?: boolean;
  statusText?: string;
  isLongResponse?: boolean;
}

export const AiStreamingProgressIndicator: React.FC<AiStreamingProgressIndicatorProps> = ({
  progress = 0,
  wordCount = 0,
  isStreaming = true,
  statusText,
  isLongResponse = false
}) => {
  // Clamp progress between 0 and 100
  const clampedProgress = Math.min(100, Math.max(0, Math.round(progress)));

  // Generate dynamic contextual reading status
  const currentStatus = useMemo(() => {
    if (statusText) return statusText;
    if (clampedProgress < 20) return 'Reading context & initializing thoughts...';
    if (clampedProgress < 50) return 'Reading & synthesizing response...';
    if (clampedProgress < 85) return 'Formulating comprehensive analysis...';
    return 'Polishing response stream...';
  }, [statusText, clampedProgress]);

  return (
    <div className="w-full mt-2.5 pt-2 border-t border-white/10 select-none animate-in fade-in duration-300">
      {/* Top Reading Status Row */}
      <div className="flex items-center justify-between text-[11px] mb-1.5">
        <div className="flex items-center space-x-2 text-pink-300">
          {/* Subtle animated reading book / scan icon */}
          <div className="relative flex items-center justify-center w-5 h-5 rounded-md bg-pink-500/10 border border-pink-500/20">
            <i className="fas fa-book-open-reader text-[10px] text-pink-400 animate-pulse"></i>
            {isStreaming && (
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-pink-400 rounded-full animate-ping"></span>
            )}
          </div>
          
          <span className="font-semibold text-primary/90 flex items-center space-x-1.5">
            <span>{currentStatus}</span>
          </span>
        </div>

        {/* Word count and progress stats */}
        <div className="flex items-center space-x-2 text-[10px] font-mono text-gray-400">
          {wordCount > 0 && (
            <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-gray-300">
              {wordCount} words
            </span>
          )}
          <span className="text-pink-400 font-bold">
            {clampedProgress}%
          </span>
        </div>
      </div>

      {/* Subtle Visual Reading Progress Bar */}
      <div className="relative w-full h-1.5 bg-white/10 rounded-full overflow-hidden backdrop-blur-sm">
        {/* Shimmering Progress Fill */}
        <div 
          className="h-full bg-gradient-to-r from-pink-500 via-rose-400 to-purple-500 rounded-full transition-all duration-200 ease-out relative"
          style={{ width: `${Math.max(clampedProgress, 8)}%` }}
        >
          {/* Subtle glowing scanlight tip */}
          <div className="absolute right-0 top-0 bottom-0 w-3 bg-white/60 blur-[1px] rounded-full shadow-[0_0_8px_#ffffff]"></div>
        </div>

        {/* Subtle reading laser scan beam that glides across */}
        {isStreaming && (
          <div 
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent w-1/3 animate-pulse"
            style={{ 
              animationDuration: '1.4s', 
              animationIterationCount: 'infinite' 
            }}
          />
        )}
      </div>

      {/* Subtle simulated reading text lines (micro-skeleton) for long responses */}
      {isLongResponse && isStreaming && clampedProgress < 95 && (
        <div className="flex items-center space-x-1 mt-1.5 opacity-60">
          <span className="text-[9px] text-gray-400 uppercase tracking-widest font-mono">Stream:</span>
          <div className="flex space-x-1 flex-1 py-0.5">
            {[40, 70, 55, 85, 60].map((widthPct, idx) => (
              <div 
                key={idx}
                style={{ width: `${widthPct}%` }}
                className="h-1 bg-gradient-to-r from-pink-500/20 to-purple-500/20 rounded-full animate-pulse"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
