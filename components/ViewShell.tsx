import React from 'react';

/**
 * One shared header + shell for every sidebar option.
 *
 * Every option opened from the sidebar must look like it belongs to the
 * same app: same 12x12 accent icon box, same title size, same subtitle,
 * same badge, same page padding and same content width. The home Chat
 * view is intentionally NOT built on this shell.
 *
 * The accent comes from the CSS variables App.tsx already sets from the
 * user's accentColor setting, so changing the accent in Settings keeps
 * every option in sync instead of each view keeping its own colour.
 */
export const VIEW_ICON_BOX_CLASS =
  'w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]';

export const VIEW_BADGE_CLASS =
  'px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap';

export const VIEW_SHELL_CLASS =
  'min-h-full p-4 sm:p-6 lg:p-8 text-white relative custom-scrollbar pb-24';

export const VIEW_CONTENT_CLASS = 'max-w-5xl mx-auto w-full space-y-6 pb-4';

interface ViewHeaderProps {
  icon: string;
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}

export const ViewHeader: React.FC<ViewHeaderProps> = ({ icon, title, subtitle, badge, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
    <div className="flex items-center space-x-3.5 min-w-0">
      <div className={VIEW_ICON_BOX_CLASS}>
        <i className={`fas ${icon}`} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">{title}</h1>
          {badge ? <span className={VIEW_BADGE_CLASS}>{badge}</span> : null}
        </div>
        {subtitle ? <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p> : null}
      </div>
    </div>
    {actions ? <div className="flex items-center space-x-2.5 shrink-0">{actions}</div> : null}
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

/** One card style for option pages: same surface, border and radius. */
export const ViewCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xl p-4 sm:p-5 ${className}`}>{children}</div>
);

/** One section heading style inside option pages. */
export const ViewSectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-sm font-bold uppercase tracking-wider text-white/85">{children}</h2>
);
