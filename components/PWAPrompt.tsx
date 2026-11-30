import React, { useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const PWAPrompt: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('Little AI v3.2 Service Worker successfully registered:', r);
      // Periodically check for service worker updates every 60 minutes
      if (r) {
        setInterval(() => {
          r.update().catch((err) => console.log('Periodic SW update check:', err));
        }, 60 * 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.warn('Little AI v3.2 Service Worker registration failed:', error);
    },
  });

  // Online / Offline state monitor
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Auto-dismiss "Ready to work offline" toast after 6 seconds
  useEffect(() => {
    if (offlineReady) {
      const timer = setTimeout(() => {
        setOfflineReady(false);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [offlineReady, setOfflineReady]);

  const handleRefresh = async () => {
    setNeedRefresh(false);
    try {
      if (typeof updateServiceWorker === 'function') {
        await updateServiceWorker(true);
      }
    } catch (err) {
      console.warn('Failed to update service worker:', err);
    }
    if (typeof window !== 'undefined') {
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const reg of regs) {
            await reg.update();
          }
        }
      } catch {}
      window.location.reload();
    }
  };

  return (
    <>
      {/* 1. Offline Mode Indicator (Intermittent connectivity fallback) */}
      {!isOnline && (
        <div 
          role="status" 
          aria-live="polite"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] flex items-center space-x-2.5 px-4 py-2 rounded-2xl bg-amber-500/90 text-white text-xs font-semibold shadow-2xl backdrop-blur-md border border-amber-400/40 animate-bounce transition-all duration-300"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
          <i className="fas fa-wifi-slash text-xs"></i>
          <span>Offline Mode — Core assets & cached sessions active</span>
        </div>
      )}

      {/* 2. 'Refresh for Update' Toast Notification */}
      {needRefresh && (
        <div 
          role="alert" 
          aria-live="assertive"
          className="fixed bottom-6 right-6 z-[9999] max-w-sm w-[90vw] sm:w-auto p-4 rounded-3xl bg-[#0d1117]/95 text-white border border-pink-500/40 shadow-[0_10px_40px_rgba(236,72,153,0.35)] backdrop-blur-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-5"
        >
          <div className="flex items-start space-x-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-600 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-pink-500/30">
              <i className="fas fa-sparkles text-white text-sm animate-pulse"></i>
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-black tracking-wide uppercase text-pink-400">Update Available</span>
                <span className="px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-[9px] font-bold">v3.2</span>
              </div>
              <p className="text-xs text-gray-300 mt-1 leading-snug">
                A new version of Little AI v3.2 with updated assets and agents is ready.
              </p>

              <div className="mt-3 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white text-xs font-bold shadow-md hover:shadow-pink-500/25 active:scale-95 transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  <i className="fas fa-rotate text-xs animate-spin" style={{ animationDuration: '3s' }}></i>
                  <span>Refresh for Update</span>
                </button>

                <button
                  type="button"
                  onClick={() => setNeedRefresh(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="text-gray-400 hover:text-white p-1 transition-colors"
              aria-label="Close update toast"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>
        </div>
      )}

      {/* 3. Initial Offline Ready Notification */}
      {offlineReady && (
        <div 
          role="status"
          className="fixed bottom-6 right-6 z-[9998] p-3.5 px-4 rounded-2xl bg-emerald-950/90 text-emerald-200 border border-emerald-500/30 shadow-xl backdrop-blur-xl flex items-center space-x-3 text-xs font-medium transition-all duration-300"
        >
          <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <i className="fas fa-circle-check text-xs"></i>
          </div>
          <div className="pr-2">
            <div className="font-bold text-white">Little AI v3.2 Cached</div>
            <div className="text-[11px] text-emerald-300">App is ready to run offline &amp; intermittent networks</div>
          </div>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            className="text-emerald-400 hover:text-white ml-2 text-xs"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};
