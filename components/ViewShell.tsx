import React from 'react';

/**
 * One shared header + shell for every sidebar option, in the home
 * (Chat) view's own visual language.
 *
 * Home (Chat empty state) is: a centred greeting, transparent
 * background, a gradient icon, a large black title, a short grey
 * subtitle, a short accent divider, and glass preset cards
 * (bg-white/[0.04], border-white/10, rounded-2xl). Every sidebar
 * option uses that same language here, so opening any option feels
 * like staying on the same home screen instead of entering a
 * different-looking app. The home Chat view itself is untouched.
 *
 * The divider/badge accent comes from the CSS variables App.tsx
 * already sets from the user's accentColor setting.
 */
export const VIEW_ICON_BOX_CLASS =
  'w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-purple-400/30 text-purple-300 flex items-center justify-center text-xl shrink-0';

export const VIEW_BADGE_CLASS =
  'px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap';

export const VIEW_SHELL_CLASS =
  'min-h-full px-4 pt-6 pb-10 text-white relative custom-scrollbar glass-view-in';

export const VIEW_CONTENT_CLASS = 'max-w-4xl mx-auto w-full space-y-6';

interface ViewHeaderProps {
  icon: string;
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}

export const ViewHeader: React.FC<ViewHeaderProps> = ({ icon, title, subtitle, badge, actions }) => (
  <div className="py-6 sm:py-8 flex flex-col items-center text-center">
    {actions ? (
      <div className="w-full flex items-center justify-end space-x-2.5 mb-2">{actions}</div>
    ) : null}
    <div className={VIEW_ICON_BOX_CLASS}>
      <i className={`fas ${icon}`} />
    </div>
    {badge ? <span className={`${VIEW_BADGE_CLASS} mt-4`}>{badge}</span> : null}
    <h1 className="text-3xl sm:text-4xl font-black text-primary tracking-tighter text-center mt-3">{title}</h1>
    {subtitle ? (
      <p className="text-xs sm:text-sm text-secondary mt-3 max-w-md mx-auto text-center font-medium">{subtitle}</p>
    ) : null}
    <div className="w-12 h-1 bg-[rgba(var(--accent-rgb),0.4)] rounded-full mt-5" />
  </div>
);

interface ViewShellProps {
  icon: string;
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** Consistent page container + header. Inner tools keep their own layout. */
export const ViewShell: React.FC<ViewShellProps> = ({ icon, title, subtitle, badge, actions, children }) => (
  <div className={VIEW_SHELL_CLASS}>
    <div className={VIEW_CONTENT_CLASS}>
      <ViewHeader icon={icon} title={title} subtitle={subtitle} badge={badge} actions={actions} />
      {children}
    </div>
  </div>
);

/** One card style for option pages: the home preset-card surface. */
export const ViewCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl bg-white/[0.04] border border-white/10 shadow-lg backdrop-blur-xl p-4 sm:p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06] ${className}`}>{children}</div>
);

/** One section heading style inside option pages. */
export const ViewSectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-sm font-bold uppercase tracking-wider text-white/85">{children}</h2>
);
