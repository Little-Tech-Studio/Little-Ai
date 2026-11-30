import React, { useState } from 'react';
import { User } from '../types';
import { syncUserProfile } from '../services/firebaseService';
import { sanitizeWebUrl } from '../utils/spotifyUtils';

interface ProfileOnboardingModalProps {
  user: User;
  onSave: (updatedUser: User) => void;
  onClose?: () => void;
}

export const ProfileOnboardingModal: React.FC<ProfileOnboardingModalProps> = ({ user, onSave, onClose }) => {
  const [firstName, setFirstName] = useState(user.firstName || user.fullName.split(' ')[0] || '');
  const [lastName, setLastName] = useState(user.lastName || user.fullName.split(' ').slice(1).join(' ') || '');
  const [age, setAge] = useState<string>(user.age ? String(user.age) : '22');
  const [day, setDay] = useState(user.birthday?.day || '15');
  const [month, setMonth] = useState(user.birthday?.month || '8');
  const [year, setYear] = useState(user.birthday?.year || '2001');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>(user.gender || 'female');
  
  const [locationRegion, setLocationRegion] = useState<string>(user.locationRegion || 'Pakistani');
  const [regionName, setRegionName] = useState<string>(user.regionName || 'Lahore, Pakistan');
  
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username || 'GoogleUser'}`);
  const [avatarOption, setAvatarOption] = useState<'google' | 'upload'>(user.avatarUrl ? 'google' : 'google');

  // Social Links
  const [spotify, setSpotify] = useState(user.socialLinks?.spotify || '');
  const [instagram, setInstagram] = useState(user.socialLinks?.instagram || '');
  const [tiktok, setTiktok] = useState(user.socialLinks?.tiktok || '');
  const [whatsapp, setWhatsapp] = useState(user.socialLinks?.whatsapp || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file is too large. Please select an image under 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarUrl(reader.result as string);
        setAvatarOption('upload');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('Please provide your First and Last name.');
      return;
    }

    setSaving(true);
    setError('');

    const updatedFullName = `${firstName.trim()} ${lastName.trim()}`;

    const updatedUser: User = {
      ...user,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName: updatedFullName,
      name: firstName.trim() || user.name,
      age: age ? parseInt(age, 10) : 22,
      gender: gender as any,
      birthday: {
        day,
        month,
        year
      },
      locationRegion,
      regionName,
      avatarUrl,
      socialLinks: {
        spotify: spotify ? sanitizeWebUrl(spotify) : '',
        instagram,
        tiktok,
        whatsapp
      },
      showOnlineStatus: user.showOnlineStatus ?? true,
      lastActive: 'Online now',
      isOnboarded: true,
      isLoggedIn: true
    };

    try {
      // Sync to Firebase Firestore if username/email exists
      if (user.username) {
        await syncUserProfile(user.username, user.username, updatedFullName);
      }
    } catch (err) {
      console.warn('[ProfileOnboarding] Firebase sync warning:', err);
    }

    setSaving(false);
    onSave(updatedUser);
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#0e0e12] border border-white/10 rounded-[2.5rem] p-6 md:p-10 shadow-3xl relative my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-pink-500 via-purple-500 to-rose-500 rounded-t-full"></div>
        
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-pink-500/10 rounded-2xl flex items-center justify-center text-pink-400 mx-auto mb-3 border border-pink-500/20 shadow-xl">
            <i className="fas fa-id-card text-2xl"></i>
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Complete Your Profile</h2>
          <p className="text-xs text-gray-400 mt-1 font-medium">Set up your account details, region, picture & social accounts</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center space-x-3 text-rose-300 text-xs">
            <i className="fas fa-exclamation-circle text-rose-400 text-base"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Profile Picture Section */}
          <div className="bg-white/5 border border-white/10 p-5 rounded-3xl space-y-4">
            <label className="text-[11px] font-black uppercase text-pink-400 tracking-wider flex items-center space-x-2">
              <i className="fas fa-camera"></i>
              <span>Profile Picture</span>
            </label>
            <div className="flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6">
              <div className="relative group">
                <img 
                  src={avatarUrl} 
                  alt="Profile" 
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-pink-500/40 shadow-xl bg-black"
                />
                <div className="absolute -bottom-1 -right-1 bg-pink-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-[10px] shadow-lg">
                  <i className="fas fa-check"></i>
                </div>
              </div>
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <p className="text-xs text-gray-300 font-medium">
                  Google / OAuth photo is selected by default. No picture upload is required.
                </p>
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                  <label className="bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs px-4 py-2 rounded-xl font-bold cursor-pointer transition-all flex items-center space-x-2">
                    <i className="fas fa-upload text-pink-400"></i>
                    <span>Upload Picture from File</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                  {avatarOption === 'upload' && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setAvatarUrl(`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username || 'GoogleUser'}`);
                        setAvatarOption('google');
                      }} 
                      className="bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs px-3 py-2 rounded-xl font-bold hover:bg-rose-500/30 transition-all"
                    >
                      Reset to Default
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Name & Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">First Name</label>
              <input 
                type="text" 
                required
                placeholder="e.g. Ali"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">Last Name</label>
              <input 
                type="text" 
                required
                placeholder="e.g. Khan"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">Age</label>
              <input 
                type="number" 
                min="10" 
                max="120"
                value={age}
                onChange={e => setAge(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">Gender</label>
              <select 
                value={gender}
                onChange={e => setGender(e.target.value as any)}
                className="w-full bg-[#16161e] border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {/* Birthday Fields */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">Birthday (Day, Month, Year)</label>
            <div className="grid grid-cols-3 gap-3">
              <input 
                type="number" 
                placeholder="Day (1-31)" 
                min="1" 
                max="31"
                value={day}
                onChange={e => setDay(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-2xl px-3 py-3 text-white text-sm text-center focus:outline-none focus:border-pink-500/50"
              />
              <input 
                type="number" 
                placeholder="Month (1-12)" 
                min="1" 
                max="12"
                value={month}
                onChange={e => setMonth(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-2xl px-3 py-3 text-white text-sm text-center focus:outline-none focus:border-pink-500/50"
              />
              <input 
                type="number" 
                placeholder="Year (e.g. 2001)" 
                min="1940" 
                max="2026"
                value={year}
                onChange={e => setYear(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-2xl px-3 py-3 text-white text-sm text-center focus:outline-none focus:border-pink-500/50"
              />
            </div>
          </div>

          {/* Location & Regional Identification */}
          <div className="bg-white/5 border border-white/10 p-5 rounded-3xl space-y-4">
            <label className="text-[11px] font-black uppercase text-pink-400 tracking-wider flex items-center space-x-2">
              <i className="fas fa-map-marker-alt"></i>
              <span>Location & Regional Background</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">Category / Status</label>
                <select 
                  value={locationRegion}
                  onChange={e => setLocationRegion(e.target.value)}
                  className="w-full bg-[#16161e] border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
                >
                  <option value="Pakistani">Pakistani</option>
                  <option value="Islamic">Islamic World / Gulf</option>
                  <option value="Non-Resident">Non-Resident / Overseas</option>
                  <option value="International">International / Other</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 pl-2">City or Region Name</label>
                <input 
                  type="text" 
                  placeholder="e.g. Lahore, Islamabad, Karachi, Riyadh"
                  value={regionName}
                  onChange={e => setRegionName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500/50"
                />
              </div>
            </div>
          </div>

          {/* Social Links (Spotify, Instagram, TikTok, WhatsApp) */}
          <div className="bg-white/5 border border-white/10 p-5 rounded-3xl space-y-4">
            <label className="text-[11px] font-black uppercase text-pink-400 tracking-wider flex items-center space-x-2">
              <i className="fas fa-link"></i>
              <span>Link Social Accounts & Spotify Music</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <i className="fab fa-spotify absolute left-4 top-3.5 text-green-400 text-lg"></i>
                <input 
                  type="text" 
                  placeholder="Spotify Link / URI"
                  value={spotify}
                  onChange={e => setSpotify(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-xs focus:outline-none focus:border-green-500/50"
                />
              </div>

              <div className="relative">
                <i className="fab fa-instagram absolute left-4 top-3.5 text-pink-400 text-lg"></i>
                <input 
                  type="text" 
                  placeholder="Instagram @handle"
                  value={instagram}
                  onChange={e => setInstagram(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-xs focus:outline-none focus:border-pink-500/50"
                />
              </div>

              <div className="relative">
                <i className="fab fa-tiktok absolute left-4 top-3.5 text-cyan-400 text-lg"></i>
                <input 
                  type="text" 
                  placeholder="TikTok @handle"
                  value={tiktok}
                  onChange={e => setTiktok(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-xs focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div className="relative">
                <i className="fab fa-whatsapp absolute left-4 top-3.5 text-emerald-400 text-lg"></i>
                <input 
                  type="text" 
                  placeholder="WhatsApp Number / Link"
                  value={whatsapp}
                  onChange={e => setWhatsapp(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-xs focus:outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>
          </div>

          <button 
            type="submit"
            disabled={saving}
            className="w-full bg-gradient-to-r from-pink-600 via-purple-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black py-4 rounded-2xl uppercase tracking-widest text-xs transition-all shadow-2xl active:scale-98 flex items-center justify-center space-x-2"
          >
            {saving ? (
              <>
                <i className="fas fa-circle-notch fa-spin text-sm"></i>
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <i className="fas fa-check-circle text-base"></i>
                <span>Save Profile & Continue</span>
              </>
            )}
          </button>
        </form>

        {onClose && (
          <button 
            type="button" 
            onClick={onClose} 
            className="absolute top-6 right-6 text-gray-400 hover:text-white transition-colors"
          >
            <i className="fas fa-times text-lg"></i>
          </button>
        )}
      </div>
    </div>
  );
};
