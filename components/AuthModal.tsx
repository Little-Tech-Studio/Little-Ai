
import React, { useState } from 'react';
import { User } from '../types';
import { 
  signInWithGoogle, 
  signInWithFacebook, 
  signInWithApple, 
  loginWithEmail, 
  registerWithEmail 
} from '../services/firebaseService';

interface AuthModalProps {
  onClose: () => void;
  onLogin: (user: User) => void;
  initialMode: 'signin' | 'signup';
  isMandatory?: boolean;
}

const AuthModal: React.FC<AuthModalProps> = ({ onClose, onLogin, initialMode, isMandatory }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'facebook' | 'apple' | null>(null);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let authenticatedUser: User;
      if (mode === 'signup') {
        if (!email.trim() || !password.trim()) {
          throw new Error('Please fill in both email and password.');
        }
        authenticatedUser = await registerWithEmail(email.trim(), password, fullName.trim());
      } else {
        if (!email.trim() || !password.trim()) {
          throw new Error('Please provide your email and password.');
        }
        authenticatedUser = await loginWithEmail(email.trim(), password);
      }
      onLogin(authenticatedUser);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialAuth = async (provider: 'google' | 'facebook' | 'apple') => {
    setSocialLoading(provider);
    setError('');

    try {
      let authenticatedUser: User;
      if (provider === 'google') {
        authenticatedUser = await signInWithGoogle();
      } else if (provider === 'facebook') {
        authenticatedUser = await signInWithFacebook();
      } else {
        authenticatedUser = await signInWithApple();
      }
      onLogin(authenticatedUser);
    } catch (err: any) {
      if (err.message?.includes('popup was closed') || err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        setError('Sign-in popup was closed. Click the button above to retry when ready, or continue with email below.');
      } else {
        setError(err.message || `${provider.toUpperCase()} authentication failed.`);
      }
    } finally {
      setSocialLoading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/95 backdrop-blur-3xl p-6 overflow-y-auto">
      <div className="w-full max-w-md bg-[#0d0d0d] border border-white/10 rounded-[3.5rem] p-8 md:p-12 shadow-4xl relative overflow-hidden group max-h-[92vh] overflow-y-auto custom-scrollbar my-auto">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-500/0 via-pink-500 to-pink-500/0 opacity-30"></div>
        
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-pink-500/10 rounded-[1.5rem] flex items-center justify-center text-pink-500 mx-auto mb-4 border border-pink-500/20 shadow-2xl">
            <i className={`fas ${mode === 'signin' ? 'fa-lock' : 'fa-user-plus'} text-2xl`}></i>
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-tighter">
            {mode === 'signin' ? 'Firebase Authentication' : 'Create New Account'}
          </h2>
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.3em] mt-2">
            Little Ai • Firebase Cloud Security
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start space-x-3 text-rose-300 text-xs animate-fadeIn">
            <i className="fas fa-exclamation-triangle mt-0.5 text-rose-400"></i>
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* Social Login Providers Section */}
        <div className="space-y-3 mb-8">
          <button 
            type="button"
            onClick={() => handleSocialAuth('google')}
            disabled={loading || !!socialLoading}
            className="w-full bg-white text-black hover:bg-gray-100 h-13 rounded-2xl flex items-center justify-center space-x-3 transition-all font-bold shadow-xl active:scale-98 disabled:opacity-50"
          >
             {socialLoading === 'google' ? (
               <i className="fas fa-spinner fa-spin text-lg"></i>
             ) : (
               <>
                 <i className="fab fa-google text-lg text-rose-500"></i>
                 <span className="text-[11px] uppercase tracking-wider font-extrabold">Continue with Google</span>
               </>
             )}
          </button>

          <button 
            type="button"
            onClick={() => handleSocialAuth('facebook')}
            disabled={loading || !!socialLoading}
            className="w-full bg-[#1877F2] text-white hover:bg-[#166fe5] h-13 rounded-2xl flex items-center justify-center space-x-3 transition-all font-bold shadow-xl active:scale-98 disabled:opacity-50"
          >
             {socialLoading === 'facebook' ? (
               <i className="fas fa-spinner fa-spin text-lg"></i>
             ) : (
               <>
                 <i className="fab fa-facebook-f text-lg"></i>
                 <span className="text-[11px] uppercase tracking-wider font-extrabold">Continue with Facebook</span>
               </>
             )}
          </button>

          <button 
            type="button"
            onClick={() => handleSocialAuth('apple')}
            disabled={loading || !!socialLoading}
            className="w-full bg-black border border-white/20 text-white hover:bg-white/10 h-13 rounded-2xl flex items-center justify-center space-x-3 transition-all font-bold shadow-xl active:scale-98 disabled:opacity-50"
          >
             {socialLoading === 'apple' ? (
               <i className="fas fa-spinner fa-spin text-lg"></i>
             ) : (
               <>
                 <i className="fab fa-apple text-xl"></i>
                 <span className="text-[11px] uppercase tracking-wider font-extrabold">Continue with Apple</span>
               </>
             )}
          </button>
        </div>

        <div className="flex items-center space-x-4 mb-8">
           <div className="h-[1px] flex-1 bg-white/10"></div>
           <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.3em]">OR EMAIL & PASSWORD</span>
           <div className="h-[1px] flex-1 bg-white/10"></div>
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1">
              <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest pl-3">Full Name</label>
              <input 
                type="text" 
                placeholder="e.g. Alex Morgan"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 text-white focus:outline-none focus:border-pink-500/50 transition-all font-medium text-sm"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest pl-3">Email Address</label>
            <input 
              required
              type="email" 
              placeholder="user@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 text-white focus:outline-none focus:border-pink-500/50 transition-all font-medium text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest pl-3">Password</label>
            <input 
              required
              type="password" 
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 text-white focus:outline-none focus:border-pink-500/50 transition-all font-mono text-sm"
            />
          </div>

          <button 
            disabled={loading || !!socialLoading}
            type="submit"
            className="w-full bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white font-black py-4 rounded-2xl uppercase tracking-[0.2em] text-[11px] transition-all shadow-2xl active:scale-95 disabled:opacity-40 flex items-center justify-center mt-2"
          >
            {loading ? <i className="fas fa-circle-notch fa-spin mr-3 text-sm"></i> : null}
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button 
            type="button"
            onClick={() => {
              setError('');
              setMode(mode === 'signin' ? 'signup' : 'signin');
            }}
            className="text-[10px] font-black text-gray-400 hover:text-white uppercase tracking-widest transition-all"
          >
            {mode === 'signin' ? "Don't have an account? Create Account" : "Already have an account? Sign In"}
          </button>
        </div>

        {!isMandatory && (
          <button onClick={onClose} className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors">
            <i className="fas fa-times text-lg"></i>
          </button>
        )}
      </div>
    </div>
  );
};

export default AuthModal;

