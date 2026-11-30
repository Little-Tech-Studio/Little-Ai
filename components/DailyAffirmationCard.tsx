import React, { useState, useEffect, useMemo } from 'react';
import { User, StatusPost } from '../types';

interface DailyAffirmationCardProps {
  user: User | null;
  statuses?: StatusPost[];
  systemTime?: Date;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  onSpeak?: (text: string) => void;
}

interface AffirmationTemplate {
  id: string;
  theme: string;
  quote: string;
  insight: string;
}

const MORNING_AFFIRMATIONS: AffirmationTemplate[] = [
  {
    id: 'm1',
    theme: 'Morning Radiance & Focus',
    quote: 'Today is a brand new canvas waiting for your unique brilliance. Step forward with calm confidence.',
    insight: 'Take three deep breaths. Whatever you focus on today will grow with your intention.'
  },
  {
    id: 'm2',
    theme: 'Fresh Awakening',
    quote: 'You are capable of navigating any challenge with grace, clarity, and quiet strength.',
    insight: 'Start with one small victory this morning, and let its momentum guide your entire day.'
  },
  {
    id: 'm3',
    theme: 'Creative Purpose',
    quote: 'Your mind is clear, your potential is boundless, and your efforts today will build lasting value.',
    insight: 'Trust in your knowledge and your curiosity. You are closer to your goals than you think.'
  }
];

const AFTERNOON_AFFIRMATIONS: AffirmationTemplate[] = [
  {
    id: 'a1',
    theme: 'Midday Resilience',
    quote: 'Pause, reset, and celebrate your morning progress. You have the stamina and wisdom to conquer the rest of this day.',
    insight: 'Unclench your shoulders and hydrate. A calm mind accomplishes twice as much with half the strain.'
  },
  {
    id: 'a2',
    theme: 'Unstoppable Momentum',
    quote: 'Every problem you solve today is proof of your growing power and resilience.',
    insight: 'Remember: progress is built one focused minute at a time. Keep your vision steady.'
  },
  {
    id: 'a3',
    theme: 'Inner Harmony',
    quote: 'You do not have to do everything at once. Prioritize peace and do one meaningful thing wholeheartedly.',
    insight: 'Even small steps forward are monumental when done with dedication and care.'
  }
];

const EVENING_AFFIRMATIONS: AffirmationTemplate[] = [
  {
    id: 'e1',
    theme: 'Sunset Gratitude',
    quote: 'Honor the energy and dedication you gave today. Be gentle with yourself—you did your absolute best.',
    insight: 'Release what was left unfinished. Tomorrow will welcome you with fresh eyes and renewed energy.'
  },
  {
    id: 'e2',
    theme: 'Peaceful Accomplishment',
    quote: 'You showed up, you worked hard, and you grew stronger today. You deserve deep peace this evening.',
    insight: 'Acknowledge at least one thing you are proud of accomplishing today, no matter how humble.'
  },
  {
    id: 'e3',
    theme: 'Twilight Serenity',
    quote: 'Let go of the day’s noise. Within you is a deep reservoir of calm, resilience, and quiet warmth.',
    insight: 'Breathe out the tension of the day and allow yourself to relax completely.'
  }
];

const NIGHT_AFFIRMATIONS: AffirmationTemplate[] = [
  {
    id: 'n1',
    theme: 'Starry Tranquility',
    quote: 'Rest is not a reward—it is the sacred foundation of your tomorrow. Sleep in total peace and comfort.',
    insight: 'You are safe, you are valued, and your dreams hold the seeds of future breakthroughs.'
  },
  {
    id: 'n2',
    theme: 'Nighttime Renewal',
    quote: 'Let tonight be a quiet sanctuary for your spirit. Tomorrow is full of wonder waiting for you.',
    insight: 'Release all thoughts of tomorrow. Right now, this quiet moment is just for you to rest.'
  },
  {
    id: 'n3',
    theme: 'Gentle Wholeness',
    quote: 'Peace lives within you. Sleep deeply, wake up refreshed, and know that you are deeply cared for.',
    insight: 'Close your eyes with gratitude. Little AI is always right here by your side.'
  }
];

export const DailyAffirmationCard: React.FC<DailyAffirmationCardProps> = ({
  user,
  statuses,
  systemTime = new Date(),
  onPlaySound,
  onSpeak
}) => {
  const [isMinimized, setIsMinimized] = useState<boolean>(() => {
    return localStorage.getItem('little_ai_affirmation_minimized') === 'true';
  });
  const [indexOffset, setIndexOffset] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Determine time of day
  const hour = systemTime.getHours();
  const timeOfDay = useMemo<'morning' | 'afternoon' | 'evening' | 'night'>(() => {
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }, [hour]);

  // Look for latest user status post
  const latestStatus = useMemo(() => {
    if (statuses && statuses.length > 0) {
      return statuses[0];
    }
    try {
      const local = localStorage.getItem('little_ai_statuses');
      if (local) {
        const parsed: StatusPost[] = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed[0];
      }
    } catch (e) {}
    return null;
  }, [statuses]);

  // Affirmation pool based on time of day
  const pool = useMemo(() => {
    switch (timeOfDay) {
      case 'morning': return MORNING_AFFIRMATIONS;
      case 'afternoon': return AFTERNOON_AFFIRMATIONS;
      case 'evening': return EVENING_AFFIRMATIONS;
      case 'night': return NIGHT_AFFIRMATIONS;
    }
  }, [timeOfDay]);

  const activeTemplate = pool[indexOffset % pool.length];

  // Personalized name
  const displayName = user?.firstName || user?.name || 'Sweetheart';

  // Personalization tailored to user's status & time
  const personalizedQuote = useMemo(() => {
    const base = activeTemplate.quote;
    if (latestStatus && latestStatus.caption) {
      const cleanCaption = latestStatus.caption.trim().replace(/\n+/g, ' ');
      const shortCaption = cleanCaption.length > 45 ? cleanCaption.slice(0, 42) + '...' : cleanCaption;
      return `${displayName}, while you are "${shortCaption}": ${base}`;
    }
    return `${displayName}, ${base.charAt(0).toLowerCase() + base.slice(1)}`;
  }, [displayName, activeTemplate.quote, latestStatus]);

  const timeMetadata = useMemo(() => {
    switch (timeOfDay) {
      case 'morning':
        return {
          icon: 'fa-sun',
          label: 'Morning Radiance',
          badgeColor: 'from-amber-500/20 to-orange-500/20 text-amber-300 border-amber-500/30',
          cardGlow: 'hover:border-amber-500/40 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)]'
        };
      case 'afternoon':
        return {
          icon: 'fa-cloud-sun',
          label: 'Midday Strength',
          badgeColor: 'from-sky-500/20 to-blue-500/20 text-sky-300 border-sky-500/30',
          cardGlow: 'hover:border-sky-500/40 hover:shadow-[0_0_30px_rgba(14,165,233,0.15)]'
        };
      case 'evening':
        return {
          icon: 'fa-mountain-sun',
          label: 'Sunset Gratitude',
          badgeColor: 'from-pink-500/20 to-purple-500/20 text-pink-300 border-pink-500/30',
          cardGlow: 'hover:border-pink-500/40 hover:shadow-[0_0_30px_rgba(236,72,153,0.15)]'
        };
      case 'night':
        return {
          icon: 'fa-moon',
          label: 'Starry Twilight',
          badgeColor: 'from-indigo-500/20 to-purple-500/20 text-indigo-300 border-indigo-500/30',
          cardGlow: 'hover:border-indigo-500/40 hover:shadow-[0_0_30px_rgba(99,102,241,0.15)]'
        };
    }
  }, [timeOfDay]);

  const toggleMinimize = () => {
    onPlaySound?.('click');
    setIsMinimized(prev => {
      const next = !prev;
      localStorage.setItem('little_ai_affirmation_minimized', String(next));
      return next;
    });
  };

  const cycleNext = () => {
    onPlaySound?.('click');
    setIndexOffset(prev => prev + 1);
  };

  const handleCopy = () => {
    onPlaySound?.('click');
    const textToCopy = `✨ ${timeMetadata.label} Daily Affirmation for ${displayName}:\n"${personalizedQuote}"\n— Little AI`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeak = () => {
    onPlaySound?.('click');
    const textToSpeak = `${personalizedQuote}. ${activeTemplate.insight}`;
    if (onSpeak) {
      onSpeak(textToSpeak);
      setIsSpeaking(true);
      setTimeout(() => setIsSpeaking(false), 7000);
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(textToSpeak);
      utt.pitch = 1.05;
      utt.rate = 0.95;
      setIsSpeaking(true);
      utt.onend = () => setIsSpeaking(false);
      utt.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utt);
    }
  };

  // Minimized pill view
  if (isMinimized) {
    return (
      <div className="w-full flex justify-center py-1">
        <button
          onClick={toggleMinimize}
          className="group px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-pink-500/10 border border-white/10 hover:border-pink-500/30 backdrop-blur-xl flex items-center space-x-2 text-xs font-semibold text-gray-300 hover:text-white transition-all shadow-md active:scale-95 cursor-pointer"
          title="Click to expand your Daily Affirmation"
        >
          <span className="w-2 h-2 rounded-full bg-pink-500 animate-ping"></span>
          <i className={`fas ${timeMetadata.icon} text-pink-400 text-[11px]`}></i>
          <span className="text-[11px] font-bold text-primary">Daily Affirmation</span>
          <span className="text-[10px] text-pink-300 font-mono">({timeMetadata.label})</span>
          <i className="fas fa-chevron-down text-[9px] text-gray-400 group-hover:text-pink-300 transition-transform"></i>
        </button>
      </div>
    );
  }

  // Full Expanded Card view
  return (
    <div className={`w-full max-w-2xl mx-auto rounded-3xl bg-gradient-to-br from-white/[0.06] via-white/[0.02] to-black/40 border border-white/15 p-4 sm:p-5 backdrop-blur-2xl shadow-2xl transition-all duration-300 relative overflow-hidden group ${timeMetadata.cardGlow}`}>
      {/* Subtle background ambient glow */}
      <div className="absolute -top-12 -right-12 w-36 h-36 bg-pink-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Top Header Row */}
      <div className="flex items-center justify-between mb-3 relative z-10">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500/20 to-purple-500/20 border border-pink-500/30 flex items-center justify-center text-pink-300 shadow-inner">
            <i className={`fas ${timeMetadata.icon} text-xs`}></i>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black tracking-wider uppercase text-white drop-shadow">
                Daily Affirmation
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border bg-gradient-to-r ${timeMetadata.badgeColor}`}>
                {timeMetadata.label}
              </span>
            </div>
            {latestStatus?.caption && (
              <p className="text-[10px] text-pink-300/80 truncate max-w-[240px] sm:max-w-xs flex items-center space-x-1 mt-0.5">
                <i className="fas fa-heart text-[8px] text-pink-400"></i>
                <span>Tuned to your status: "{latestStatus.caption.slice(0, 30)}..."</span>
              </p>
            )}
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center space-x-1">
          <button
            onClick={cycleNext}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white flex items-center justify-center text-[10px] transition-all cursor-pointer"
            title="Next Affirmation"
          >
            <i className="fas fa-rotate text-pink-300"></i>
          </button>
          <button
            onClick={toggleMinimize}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white flex items-center justify-center text-[10px] transition-all cursor-pointer"
            title="Minimize card"
          >
            <i className="fas fa-chevron-up text-gray-400"></i>
          </button>
        </div>
      </div>

      {/* Affirmation Body */}
      <div className="relative z-10 my-2 px-1">
        <p className="text-sm sm:text-base font-semibold text-white/95 leading-relaxed tracking-normal select-text">
          <span className="text-pink-400 font-serif text-lg mr-1.5 select-none">“</span>
          {personalizedQuote}
          <span className="text-pink-400 font-serif text-lg ml-1 select-none">”</span>
        </p>
        <p className="text-xs text-secondary mt-2 flex items-center space-x-1.5 font-medium leading-normal">
          <i className="fas fa-sparkles text-pink-400 text-[10px]"></i>
          <span>{activeTemplate.insight}</span>
        </p>
      </div>

      {/* Bottom Action Footer */}
      <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/10 relative z-10">
        <div className="flex items-center space-x-1 text-[10px] text-gray-400 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          <span>Resonating with {displayName}</span>
        </div>

        <div className="flex items-center space-x-2">
          {/* Read Aloud Button */}
          <button
            onClick={handleSpeak}
            className={`px-3 py-1 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
              isSpeaking
                ? 'bg-pink-600 text-white shadow-[0_0_15px_rgba(236,72,153,0.5)] animate-pulse'
                : 'bg-white/10 hover:bg-white/20 text-pink-300 hover:text-white'
            }`}
            title="Listen to this affirmation aloud"
          >
            <i className={`fas ${isSpeaking ? 'fa-volume-high text-xs' : 'fa-volume-low text-xs'}`}></i>
            <span className="text-[11px]">{isSpeaking ? 'Speaking...' : 'Listen'}</span>
          </button>

          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
            title="Copy Affirmation"
          >
            <i className={`fas ${copied ? 'fa-check text-emerald-400' : 'fa-copy text-pink-300'} text-xs`}></i>
            <span className="text-[11px]">{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
