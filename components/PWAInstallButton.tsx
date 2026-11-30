import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  variant = 'compact'
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already installed and running standalone, do not render
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={className || `flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-pink-600/90 hover:bg-pink-500 text-white text-xs font-bold shadow-lg shadow-pink-500/20 active:scale-95 transition-all`}
        title="Install Little AI on your device"
      >
        <i className="fas fa-arrow-down-to-bracket text-xs"></i>
        <span>{variant === 'full' ? 'Install Little AI App' : 'Install App'}</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={className || `flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-pink-300 border border-pink-500/30 text-xs font-bold active:scale-95 transition-all`}
          title="Install on iPhone / iPad"
        >
          <i className="fab fa-apple text-xs"></i>
          <span>{variant === 'full' ? 'Install on iOS' : 'Install'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
            <div className="w-full max-w-sm rounded-3xl bg-[#0d1117] border border-pink-500/40 p-6 shadow-2xl text-white animate-in zoom-in-95">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-pink-500/20 text-pink-400 flex items-center justify-center text-lg">
                  <i className="fab fa-apple"></i>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Install on iPhone / iPad</h3>
                  <p className="text-[11px] text-gray-400">Add Little AI to your home screen</p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-gray-300 bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-pink-500/20 text-pink-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">1</span>
                  <span>Tap the <strong className="text-white">Share</strong> button <i className="fas fa-arrow-up-from-bracket text-pink-400 mx-1"></i> in the Safari toolbar.</span>
                </div>
                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-pink-500/20 text-pink-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">2</span>
                  <span>Scroll down and tap <strong className="text-white">Add to Home Screen</strong> <i className="fas fa-square-plus text-pink-400 mx-1"></i>.</span>
                </div>
                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-pink-500/20 text-pink-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">3</span>
                  <span>Tap <strong className="text-white">Add</strong> in the top right corner.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white text-xs font-bold shadow transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
