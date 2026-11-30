import React, { useState } from 'react';
import JSZip from 'jszip';

interface PublishAppStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  appName: string;
  packageName: string;
  version: string;
  platform: 'android' | 'ios';
  code: string | null;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const PublishAppStoreModal: React.FC<PublishAppStoreModalProps> = ({
  isOpen,
  onClose,
  appName,
  packageName,
  version,
  platform,
  code,
  onPlaySound
}) => {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [copiedKey, setCopiedKey] = useState(false);
  const [downloadingBundle, setDownloadingBundle] = useState(false);

  // Form State
  const [keystoreAlias, setKeystoreAlias] = useState(appName ? appName.toLowerCase().replace(/\s+/g, '_') + '_key' : 'release_key');
  const [keystorePass, setKeystorePass] = useState('PassKey' + Math.floor(100000 + Math.random() * 900000));
  const [orgName, setOrgName] = useState('My Studio Software');
  
  // Permissions
  const [permissions, setPermissions] = useState({
    internet: true,
    camera: false,
    location: false,
    storage: true,
    audio: false,
    notifications: true
  });

  // Metadata
  const [shortDesc, setShortDesc] = useState(`A fast, responsive ${appName || 'Mobile App'} built for high performance and smooth user experience.`);
  const [fullDesc, setFullDesc] = useState(`${appName || 'Mobile App'} brings robust mobile capabilities directly to your fingertips. Designed with modern architecture, fast performance, and an intuitive interface.`);
  const [category, setCategory] = useState('Tools / Utilities');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(`https://${packageName || 'com.example.app'}.privacy-policy.page`);

  if (!isOpen) return null;

  const togglePermission = (key: keyof typeof permissions) => {
    onPlaySound?.('click');
    setPermissions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const generatedManifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageName || 'com.example.app'}"
    android:versionCode="100"
    android:versionName="${version || '1.0.0'}">

    ${permissions.internet ? '<uses-permission android:name="android.permission.INTERNET" />' : ''}
    ${permissions.camera ? '<uses-permission android:name="android.permission.CAMERA" />' : ''}
    ${permissions.location ? '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />' : ''}
    ${permissions.storage ? '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />' : ''}
    ${permissions.audio ? '<uses-permission android:name="android.permission.RECORD_AUDIO" />' : ''}
    ${permissions.notifications ? '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />' : ''}

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="${appName || 'My Mobile App'}"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.Light.NoActionBar">
        
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;

  const generatedKeystoreProperties = `storePassword=${keystorePass}
keyPassword=${keystorePass}
keyAlias=${keystoreAlias}
storeFile=release.keystore`;

  const keytoolCommand = `keytool -genkey -v -keystore release.keystore -alias ${keystoreAlias} -keyalg RSA -keysize 2048 -validity 10000 -storepass ${keystorePass} -keypass ${keystorePass} -dname "CN=${appName || 'App'}, OU=${orgName}, O=${orgName}, L=City, ST=State, C=US"`;

  const handleDownloadDistributionBundle = async () => {
    onPlaySound?.('outside');
    setDownloadingBundle(true);

    try {
      const zip = new JSZip();
      const folderName = `${(appName || 'App').toLowerCase().replace(/\s+/g, '_')}_store_package`;
      const root = zip.folder(folderName) || zip;

      // Add Manifest / Metadata
      root.file("AndroidManifest.xml", generatedManifestXml);
      root.file("keystore.properties", generatedKeystoreProperties);
      root.file("generate_keystore.sh", `#!/bin/bash\n# Keytool snippet for release signing\n${keytoolCommand}\n`);
      
      // Store Metadata
      const storeMetadata = {
        appName: appName || 'My App',
        packageName: packageName || 'com.example.app',
        version: version || '1.0.0',
        platform: platform,
        category: category,
        shortDescription: shortDesc,
        fullDescription: fullDesc,
        privacyPolicyUrl: privacyPolicyUrl,
        signingConfig: {
          keyAlias: keystoreAlias,
          keyPassword: keystorePass,
          keystoreFile: 'release.keystore'
        },
        permissions: permissions
      };
      root.file("store_metadata.json", JSON.stringify(storeMetadata, null, 2));

      // Build Gradle snippet
      const buildGradleContent = `plugins {
    id 'com.android.application'
}

android {
    namespace '${packageName || 'com.example.app'}'
    compileSdk 34

    defaultConfig {
        applicationId "${packageName || 'com.example.app'}"
        minSdk 26
        targetSdk 34
        versionCode 100
        versionName "${version || '1.0.0'}"
    }

    signingConfigs {
        release {
            storeFile file("release.keystore")
            storePassword "${keystorePass}"
            keyAlias "${keystoreAlias}"
            keyPassword "${keystorePass}"
        }
    }

    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}`;
      root.file("app/build.gradle", buildGradleContent);

      // App Source Code
      if (code) {
        root.file("src/main/assets/index.html", code.includes('<html') ? code : `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${appName}</title></head><body><script>${code}</script></body></html>`);
        root.file("src/AppSourceCode.txt", code);
      }

      // README instructions
      const readmeText = `# ${appName || 'App'} - Store Distribution Package

## Quick Publishing Guide for Google Play Store / Apple App Store

1. **Keystore Generation**:
   Run \`bash generate_keystore.sh\` in terminal to generate \`release.keystore\`.

2. **Building Android App Bundle (.aab)**:
   In Android Studio, select \`Build > Generate Signed Bundle / APK > Android App Bundle\`.
   Select \`release.keystore\` with alias \`${keystoreAlias}\`.

3. **Uploading to Google Play Console**:
   - Go to Google Play Console (https://play.google.com/console).
   - Create a new application named "${appName || 'My App'}".
   - Fill in Store Listing from \`store_metadata.json\`:
     - Short Description: ${shortDesc}
     - Privacy Policy: ${privacyPolicyUrl}
   - Upload \`app-release.aab\` generated under \`app/build/outputs/bundle/release/\`.

Congratulations! Your app is now ready for production submission!`;

      root.file("README_PUBLISHING.md", readmeText);

      // Generate Zip Blob
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${folderName}_release_v${version || '1.0.0'}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate store package:", err);
      alert("Error generating zip bundle. Please try again.");
    } finally {
      setDownloadingBundle(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-2xl animate-in fade-in duration-300">
      <div className="w-full max-w-3xl bg-[#0d0f17] border border-white/10 rounded-[2.5rem] p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-black shadow-lg shrink-0">
              <i className={`fab ${platform === 'android' ? 'fa-google-play text-lg' : 'fa-app-store-ios text-xl'}`}></i>
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight uppercase">
                Publish to {platform === 'android' ? 'Google Play Store' : 'Apple App Store'}
              </h3>
              <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                Store Distribution & Release Bundle Generator
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition-all"
          >
            <i className="fas fa-times text-sm"></i>
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 bg-black/50 p-1.5 rounded-2xl border border-white/5 shrink-0">
          {[
            { num: 1, title: "1. Signing Keys", icon: "fa-key" },
            { num: 2, title: "2. Manifest & Perms", icon: "fa-shield-alt" },
            { num: 3, title: "3. Store Listing", icon: "fa-store" },
            { num: 4, title: "4. Build & Export", icon: "fa-download" }
          ].map(s => (
            <button
              key={s.num}
              onClick={() => { setActiveStep(s.num as any); onPlaySound?.('click'); }}
              className={`py-2 px-2 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 ${
                activeStep === s.num
                  ? 'bg-emerald-500 text-black shadow-lg font-bold'
                  : 'text-gray-400 hover:text-white bg-white/5'
              }`}
            >
              <i className={`fas ${s.icon} text-xs`}></i>
              <span className="hidden sm:inline">{s.title}</span>
              <span className="sm:hidden">{s.num}</span>
            </button>
          ))}
        </div>

        {/* Step Content Scroll Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-5 pr-1">
          {activeStep === 1 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
                  <i className="fas fa-key"></i>
                  <span>Release Keystore Credentials</span>
                </h4>
                <p className="text-[11px] text-gray-300 leading-relaxed">
                  Google Play Store requires all production apps to be signed with an RSA 2048-bit release key.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Key Alias</label>
                    <input
                      type="text"
                      value={keystoreAlias}
                      onChange={e => setKeystoreAlias(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Keystore Password</label>
                    <input
                      type="text"
                      value={keystorePass}
                      onChange={e => setKeystorePass(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Organization / Developer Name</label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={e => setOrgName(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="bg-black/60 border border-white/10 p-4 rounded-2xl space-y-2 font-mono text-[10px]">
                <div className="flex items-center justify-between text-gray-400 font-sans text-[10px] font-bold">
                  <span>Keytool Command Generator</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(keytoolCommand);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2000);
                    }}
                    className="text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
                  >
                    <i className="fas fa-copy"></i>
                    <span>{copiedKey ? 'Copied!' : 'Copy Command'}</span>
                  </button>
                </div>
                <div className="bg-black p-3 rounded-xl border border-white/5 text-emerald-400/90 break-all leading-relaxed">
                  {keytoolCommand}
                </div>
              </div>
            </div>
          )}

          {activeStep === 2 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
                  <i className="fas fa-shield-alt"></i>
                  <span>Android Permissions & Security Policies</span>
                </h4>
                <p className="text-[11px] text-gray-300">
                  Select permissions required by your application features:
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                  {[
                    { id: 'internet', label: 'Internet Access', icon: 'fa-globe' },
                    { id: 'camera', label: 'Camera Hardware', icon: 'fa-camera' },
                    { id: 'location', label: 'GPS Location', icon: 'fa-location-dot' },
                    { id: 'storage', label: 'External Storage', icon: 'fa-hard-drive' },
                    { id: 'audio', label: 'Microphone / Audio', icon: 'fa-microphone' },
                    { id: 'notifications', label: 'Push Notifications', icon: 'fa-bell' },
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => togglePermission(p.id as any)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-center space-x-2.5 ${
                        permissions[p.id as keyof typeof permissions]
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold'
                          : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      <i className={`fas ${p.icon} text-xs`}></i>
                      <span className="text-[10px] uppercase tracking-wider">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-black/60 border border-white/10 p-4 rounded-2xl space-y-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Generated AndroidManifest.xml</span>
                <pre className="bg-black p-3 rounded-xl text-[10px] font-mono text-emerald-300/90 overflow-x-auto max-h-40 no-scrollbar">
                  <code>{generatedManifestXml}</code>
                </pre>
              </div>
            </div>
          )}

          {activeStep === 3 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
                  <i className="fas fa-store"></i>
                  <span>Store Listing & Metadata</span>
                </h4>

                <div className="space-y-3">
                  <div>
                    <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Short Description (Max 80 chars)</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={shortDesc}
                      onChange={e => setShortDesc(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Full Description</label>
                    <textarea
                      rows={3}
                      value={fullDesc}
                      onChange={e => setFullDesc(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">App Category</label>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option>Tools / Utilities</option>
                        <option>Productivity</option>
                        <option>Business & Finance</option>
                        <option>Education & Learning</option>
                        <option>Lifestyle & Entertainment</option>
                        <option>Social & Communication</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[9px] font-black uppercase text-gray-400 block mb-1">Privacy Policy URL</label>
                      <input
                        type="text"
                        value={privacyPolicyUrl}
                        onChange={e => setPrivacyPolicyUrl(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-cyan-300 font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeStep === 4 && (
            <div className="space-y-4 animate-in fade-in duration-300 text-center py-2">
              <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto text-3xl shadow-xl">
                <i className="fas fa-box-open"></i>
              </div>

              <div>
                <h4 className="text-lg font-black text-white uppercase tracking-tight">Ready for Production Packaging</h4>
                <p className="text-xs text-gray-400 max-w-md mx-auto mt-1">
                  Your store listing metadata, AndroidManifest, Gradle signing properties, and app code are ready to be bundled into a production release archive.
                </p>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 max-w-md mx-auto text-left space-y-2 text-xs">
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span className="text-gray-400">App Name:</span>
                  <span className="text-white font-bold">{appName || 'My App'}</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span className="text-gray-400">Package Identifier:</span>
                  <span className="text-emerald-400 font-mono font-bold">{packageName || 'com.example.app'}</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span className="text-gray-400">Version Name:</span>
                  <span className="text-amber-400 font-bold">{version || '1.0.0'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Signing Keystore:</span>
                  <span className="text-emerald-400 font-mono">{keystoreAlias}.keystore</span>
                </div>
              </div>

              <button
                onClick={handleDownloadDistributionBundle}
                disabled={downloadingBundle}
                className="w-full max-w-md bg-emerald-500 hover:bg-emerald-400 text-black font-black py-4 rounded-2xl uppercase tracking-widest text-xs shadow-xl transition-all flex items-center justify-center space-x-2 mx-auto active:scale-95"
              >
                {downloadingBundle ? (
                  <>
                    <i className="fas fa-spinner fa-spin text-sm"></i>
                    <span>Creating Store Zip Bundle...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-file-archive text-sm"></i>
                    <span>Download App Store Release Bundle (.zip)</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10 shrink-0">
          <button
            onClick={() => {
              if (activeStep > 1) {
                setActiveStep((activeStep - 1) as any);
                onPlaySound?.('click');
              } else {
                onClose();
              }
            }}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-gray-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
          >
            {activeStep === 1 ? 'Cancel' : 'Back'}
          </button>

          {activeStep < 4 ? (
            <button
              onClick={() => {
                setActiveStep((activeStep + 1) as any);
                onPlaySound?.('click');
              }}
              className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center space-x-2"
            >
              <span>Next Step</span>
              <i className="fas fa-arrow-right text-xs"></i>
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
