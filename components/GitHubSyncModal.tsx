import React, { useState, useEffect } from 'react';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  code: string | null;
  appName: string;
  platform: 'android' | 'ios' | 'web';
  language: string;
  onPlaySound?: (sound: string) => void;
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  isOpen,
  onClose,
  code,
  appName,
  platform,
  language,
  onPlaySound
}) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('github_pat') || '');
  const [repoName, setRepoName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [commitMessage, setCommitMessage] = useState<string>('Initial app export from Little Nova Studio');

  const [loading, setLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const [syncSuccess, setSyncSuccess] = useState<boolean>(false);
  const [repoUrl, setRepoUrl] = useState<string>('');
  const [owner, setOwner] = useState<string>('');
  const [pushedFilesCount, setPushedFilesCount] = useState<number>(0);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  useEffect(() => {
    if (appName) {
      const cleanName = appName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      setRepoName(cleanName || 'my-ai-app');
      setDescription(`${appName} - Custom mobile/web app created by Little Nova Studio`);
    } else {
      setRepoName('my-ai-app');
      setDescription('Custom app created by Little Nova Studio');
    }
  }, [appName]);

  if (!isOpen) return null;

  // Prepare package files for GitHub
  const prepareFiles = () => {
    const files: { path: string; content: string }[] = [];

    // netlify.toml for deployment configuration
    const netlifyToml = `[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "SAMEORIGIN"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer-when-downgrade"
    Cache-Control = "public, max-age=0, must-revalidate"`;

    // vercel.json
    const vercelJson = `{
  "version": 2,
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}`;

    // README.md
    const readmeMd = `# ${appName || 'Little AI App'}

> ${description}

- **Platform:** ${platform.toUpperCase()}
- **Language / Engine:** ${language.toUpperCase()}
- **Built by:** Little Nova Studio

## 🚀 Quick Deployment
- **Netlify:** Drag & drop repo or connect via Netlify Console.
- **Vercel:** Import Git repository directly.
`;

    files.push({ path: 'netlify.toml', content: netlifyToml });
    files.push({ path: 'vercel.json', content: vercelJson });
    files.push({ path: 'README.md', content: readmeMd });

    // Always include tsconfig.json for TypeScript projects
    const tsConfigJson = `{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src"]
}`;

    const defaultTypesTs = `export interface AppConfig {
  appName: string;
  version: string;
  platform: 'android' | 'ios' | 'web';
  language: string;
}

export interface ComponentProps {
  id?: string;
  className?: string;
  children?: React.ReactNode;
}

export interface AppState {
  isLoading: boolean;
  error?: string | null;
  data?: Record<string, any>;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
}
`;

    const defaultPackageJson = `{
  "name": "${(appName || 'my-ai-app').toLowerCase().replace(/[^a-z0-9]/g, '-')}",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "lucide-react": "^0.344.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "typescript": "^5.2.2",
    "vite": "^5.3.1"
  }
}`;

    files.push({ path: 'tsconfig.json', content: tsConfigJson });
    files.push({ path: 'package.json', content: defaultPackageJson });
    files.push({ path: 'src/types.ts', content: defaultTypesTs });

    if (code) {
      // Parse markdown code blocks if present
      const codeBlockRegex = /```(xml|kotlin|swift|gradle|groovy|json|html|java|javascript|typescript|tsx|jsx)?\s*([^\n]*)\n([\s\S]*?)```/gi;
      let match;
      let blockCount = 0;

      while ((match = codeBlockRegex.exec(code)) !== null) {
        blockCount++;
        const blockLang = (match[1] || 'text').toLowerCase();
        let blockFilename = match[2]?.trim() || '';
        let blockContent = match[3].trim();

        if (blockFilename.includes('tsconfig.json')) {
          const index = files.findIndex(f => f.path === 'tsconfig.json');
          if (index !== -1) files[index].content = blockContent;
        } else if (blockFilename.includes('package.json')) {
          const index = files.findIndex(f => f.path === 'package.json');
          if (index !== -1) files[index].content = blockContent;
        } else if (blockFilename.includes('types.ts') || blockFilename.includes('types.d.ts')) {
          const index = files.findIndex(f => f.path === 'src/types.ts');
          if (index !== -1) files[index].content = blockContent;
        } else {
          if (!blockFilename) {
            if (blockLang === 'tsx' || blockLang === 'typescript') {
              blockFilename = blockCount === 1 ? 'src/App.tsx' : `src/components/Component_${blockCount}.tsx`;
            } else if (blockLang === 'html') {
              blockFilename = 'index.html';
            } else {
              blockFilename = `src/Module_${blockCount}.${blockLang}`;
            }
          } else if (!blockFilename.startsWith('src/') && (blockFilename.endsWith('.tsx') || blockFilename.endsWith('.ts'))) {
            blockFilename = `src/${blockFilename}`;
          }

          files.push({ path: blockFilename, content: blockContent });
        }
      }

      if (blockCount === 0) {
        if (code.includes('<html') || code.includes('<!DOCTYPE html>')) {
          files.push({ path: 'index.html', content: code });
        } else {
          files.push({ path: 'src/App.tsx', content: code });
        }
      }
    }

    return files;
  };

  const handleClearToken = () => {
    onPlaySound?.('click');
    setToken('');
    localStorage.removeItem('github_pat');
    setErrorMessage(null);
  };

  const handleSyncToGitHub = async () => {
    const sanitizedToken = token.trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "");

    if (!sanitizedToken) {
      setErrorMessage('Please enter a valid GitHub Personal Access Token (PAT).');
      return;
    }

    setErrorMessage(null);
    setLoading(true);
    setStatusMessage('Connecting to GitHub API...');
    onPlaySound?.('click');

    // Save token locally for convenience
    localStorage.setItem('github_pat', sanitizedToken);

    try {
      const filesToPush = prepareFiles();
      setStatusMessage(`Creating repository "${repoName}" & pushing ${filesToPush.length} files...`);

      const response = await fetch('/api/github/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: sanitizedToken,
          repoName: repoName.trim(),
          description: description.trim(),
          isPrivate,
          commitMessage: commitMessage.trim() || 'Sync from Little Nova Studio',
          files: filesToPush
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || 'GitHub Sync failed');
      }

      setRepoUrl(data.repoUrl);
      setOwner(data.owner);
      setPushedFilesCount(data.syncedFilesCount);
      setSyncSuccess(true);
      onPlaySound?.('success');
    } catch (err: any) {
      console.error('GitHub Sync error:', err);
      setErrorMessage(err.message || 'Failed to sync codebase with GitHub.');
      onPlaySound?.('error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUrl = () => {
    onPlaySound?.('click');
    navigator.clipboard.writeText(repoUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-gradient-to-b from-slate-900 to-black rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden p-6 sm:p-8 space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white text-xl shadow-lg">
              <i className="fab fa-github"></i>
            </div>
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight">Sync Codebase to GitHub</h3>
              <p className="text-[11px] text-gray-400">Export your app to a GitHub repository for production hosting & version control</p>
            </div>
          </div>
          <button
            onClick={() => { onPlaySound?.('click'); onClose(); }}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-all"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Sync Success State */}
        {syncSuccess ? (
          <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-2xl mx-auto shadow-xl">
                <i className="fas fa-check"></i>
              </div>
              <h4 className="text-base font-black text-white uppercase tracking-wider">Repository Created & Synced!</h4>
              <p className="text-xs text-gray-300 max-w-md mx-auto">
                Successfully pushed <strong>{pushedFilesCount} files</strong> to your GitHub account <strong>@{owner}</strong>.
              </p>

              {/* Repo Link Box */}
              <div className="flex items-center space-x-2 bg-black/60 p-3 rounded-xl border border-white/10 font-mono text-xs text-white max-w-lg mx-auto">
                <i className="fab fa-github text-white text-sm"></i>
                <input
                  type="text"
                  readOnly
                  value={repoUrl}
                  className="bg-transparent border-none outline-none flex-1 text-emerald-400 text-xs truncate"
                />
                <button
                  onClick={handleCopyUrl}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                >
                  {copiedUrl ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onPlaySound?.('click')}
                className="py-3.5 bg-white text-black font-black text-xs uppercase tracking-widest rounded-xl shadow-lg hover:bg-gray-100 transition-all flex items-center justify-center space-x-2 text-center"
              >
                <i className="fab fa-github text-sm"></i>
                <span>Open GitHub Repository</span>
              </a>

              <a
                href={`https://app.netlify.com/start/deploy?repository=${encodeURIComponent(repoUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onPlaySound?.('click')}
                className="py-3.5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-lg hover:opacity-90 transition-all flex items-center justify-center space-x-2 text-center"
              >
                <i className="fas fa-bolt text-xs"></i>
                <span>Deploy to Netlify</span>
              </a>
            </div>

            <button
              onClick={() => { setSyncSuccess(false); }}
              className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all"
            >
              Sync Changes Again
            </button>
          </div>
        ) : (
          /* Input Form State */
          <div className="space-y-4">
            
            {errorMessage && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-medium space-y-1">
                <div className="flex items-center space-x-2 font-bold text-red-300">
                  <i className="fas fa-exclamation-circle shrink-0"></i>
                  <span>GitHub Authentication Error</span>
                </div>
                <p className="text-[11px] text-red-300/90 leading-relaxed">{errorMessage}</p>
                {errorMessage.toLowerCase().includes('credentials') && (
                  <div className="pt-2 flex items-center space-x-3">
                    <a
                      href="https://github.com/settings/tokens/new?scopes=repo&description=AI+Studio+App+Builder"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-wider rounded-lg transition-all inline-flex items-center space-x-1"
                    >
                      <span>Generate New Token</span>
                      <i className="fas fa-external-link-alt text-[9px]"></i>
                    </a>
                    <button
                      type="button"
                      onClick={handleClearToken}
                      className="text-[10px] text-gray-400 hover:text-white underline"
                    >
                      Clear Saved Token
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between px-1">
                <label className="text-[10px] font-black text-gray-300 uppercase tracking-wider">GitHub Personal Access Token (PAT)</label>
                <div className="flex items-center space-x-2">
                  {token && (
                    <button
                      type="button"
                      onClick={handleClearToken}
                      className="text-[10px] text-gray-400 hover:text-red-400 transition-colors"
                      title="Clear token"
                    >
                      Clear
                    </button>
                  )}
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo&description=AI+Studio+App+Builder"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-emerald-400 hover:underline flex items-center space-x-1"
                  >
                    <span>Generate Token on GitHub</span>
                    <i className="fas fa-external-link-alt text-[9px]"></i>
                  </a>
                </div>
              </div>
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-gray-600 font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-300 uppercase tracking-wider px-1">Repository Name</label>
                <input
                  type="text"
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))}
                  placeholder="my-ai-app"
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-300 uppercase tracking-wider px-1">Repository Visibility</label>
                <div className="grid grid-cols-2 gap-1.5 bg-black/60 p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${!isPrivate ? 'bg-emerald-500 text-black shadow' : 'text-gray-400 hover:text-white'}`}
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${isPrivate ? 'bg-amber-500 text-black shadow' : 'text-gray-400 hover:text-white'}`}
                  >
                    Private
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-gray-300 uppercase tracking-wider px-1">Commit Message</label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Initial commit from Little AI Studio"
                className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Included Files Package Preview */}
            <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black text-gray-400 uppercase tracking-wider">
                <span>Export Package Files</span>
                <span className="text-emerald-400">4 Files Ready</span>
              </div>
              <div className="flex flex-wrap gap-2 text-[10px] font-mono text-gray-300">
                <span className="bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">📄 netlify.toml</span>
                <span className="bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">📄 vercel.json</span>
                <span className="bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">📄 README.md</span>
                <span className="bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-lg border border-emerald-500/20">⚡ App Source Code</span>
              </div>
            </div>

            {/* Sync Action Button */}
            <button
              onClick={handleSyncToGitHub}
              disabled={loading}
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>{statusMessage}</span>
                </>
              ) : (
                <>
                  <i className="fab fa-github text-sm"></i>
                  <span>Sync & Push to GitHub</span>
                </>
              )}
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
