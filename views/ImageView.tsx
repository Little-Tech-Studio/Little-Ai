import React, { useState, useEffect, useRef, useMemo } from 'react';
import { generateImage, generateImagesBatch, editImageWithPrompt, enhanceImagePrompt, enhanceImageClarity, translateImagePrompt } from '../services/geminiService';
import { saveToVault, getFromVault } from '../services/storageService';
import { AppView } from '../types';
import { WriteWithEditModal } from '../components/WriteWithEditModal';

interface ImageViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export type MobileTab = 'create' | 'gallery' | 'enhance' | 'settings';

export interface GalleryItem {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
  aspectRatio: string;
  resolution: string;
  style?: string;
  modelUsed?: string;
  negativePrompt?: string;
  isFavorite?: boolean;
  referenceImage?: string;
  batchId?: string;
}

export interface TemplateItem {
  id: string;
  title: string;
  category: string;
  description: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  previewUrl: string;
}

const STYLE_PRESETS = [
  { id: 'Photorealistic', name: 'Photorealistic', icon: 'fa-camera', desc: 'Raw master photography with micro-textures' },
  { id: 'Realistic', name: 'Realistic', icon: 'fa-eye', desc: 'Lifelike lighting & authentic details' },
  { id: 'Cinematic', name: 'Cinematic', icon: 'fa-film', desc: '35mm anamorphic film look' },
  { id: 'Anime', name: 'Anime', icon: 'fa-wand-magic-sparkles', desc: 'Japanese animation & Makoto Shinkai style' },
  { id: '3D', name: '3D Render', icon: 'fa-cube', desc: 'Unreal Engine 5 octane render' },
  { id: 'Digital Art', name: 'Digital Art', icon: 'fa-palette', desc: 'Concept art & trending ArtStation' },
  { id: 'Illustration', name: 'Illustration', icon: 'fa-pen-nib', desc: 'Modern vector & clean lines' },
  { id: 'Cartoon', name: 'Cartoon', icon: 'fa-face-smile', desc: 'Playful and expressive characters' },
  { id: 'Fantasy', name: 'Fantasy', icon: 'fa-dragon', desc: 'Mythical worlds & enchanted glow' },
  { id: 'Cyberpunk', name: 'Cyberpunk', icon: 'fa-bolt', desc: 'Neon reflections & futuristic tech' },
];

const CAMERA_LENS_PRESETS = [
  { id: '', label: 'Auto Lens' },
  { id: '85mm prime lens f/1.4, tack-sharp focus with creamy optical bokeh', label: '85mm f/1.4 Portrait' },
  { id: '50mm prime lens f/1.2, natural human perspective and micro-detail', label: '50mm f/1.2 Standard' },
  { id: '35mm f/1.8 street lens, environmental storytelling depth', label: '35mm f/1.8 Story' },
  { id: '100mm f/2.8 macro lens, pore-level texture and fine hair strands', label: '100mm Macro Detail' },
  { id: '24mm f/1.4 wide angle lens, crisp corner-to-corner clarity', label: '24mm Wide' },
];

const LIGHTING_PRESETS = [
  { id: '', label: 'Auto Light' },
  { id: 'soft natural ambient window daylight with gentle directional shadows', label: 'Natural Daylight' },
  { id: 'golden hour warm directional sunlight with glowing specular highlights', label: 'Golden Hour' },
  { id: 'studio softbox lighting with subtle rim light and accurate eye reflections', label: 'Studio Softbox' },
  { id: 'moody volumetric ambient lighting with cinematic shadow depth', label: 'Moody Ambient' },
];

const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1', name: 'Square', icon: 'fa-square', desc: 'Feed / Avatar' },
  { id: '16:9', label: '16:9', name: 'Landscape', icon: 'fa-tv', desc: 'Desktop / Video' },
  { id: '9:16', label: '9:16', name: 'Portrait', icon: 'fa-mobile-screen', desc: 'Story / Reel' },
  { id: '4:3', label: '4:3', name: 'Classic', icon: 'fa-image', desc: 'Standard Photo' },
  { id: '3:4', label: '3:4', name: 'Editorial', icon: 'fa-book-open', desc: 'Poster / Cover' },
];

const EXAMPLE_PROMPTS = [
  "Kali sports car barish aur neon light me drifting karte hue, 8k raytracing",
  "Sher jungle me ghaas ke darmiyan baitha hua, golden sunset lighting, sharp fur detail",
  "Pakistani bride in royal red embroidered lehenga with gold jewelry, cinematic portrait",
  "Barish me khari larki umbrella ke sath, reflective street lights, ultra realistic 4k",
  "Chand par aik pyara robot chai peete hue, starry nebula background, photorealistic",
  "Traditional street chai dhaba at night with steaming tea kettle and warm glowing lanterns",
  "Bustling Lahore historic food street bazaar with sizzling barbecue tikka and warm street lamps",
  "Pahadon ke darmiyan khoobsurat jheel aur subah ka suraj, crystal clear reflections",
  "Majestic white horse galloping across golden beach waves at sunset, 8k photo",
  "Cute anime girl in traditional floral kimono walking in cherry blossom garden"
];

const SKELETON_MESSAGES = [
  'Connecting to AI neural synthesis engine...',
  'Analyzing prompt semantics & composition...',
  'Synthesizing latent diffusion layers...',
  'Refining lighting, textures & micro-details...',
  'Applying cinematic color grading...',
  'Finalizing high-resolution output...'
];

export const ImageView: React.FC<ImageViewProps> = ({ onViewChange, onPlaySound }) => {
  // Mobile Tab Navigation
  const [activeTab, setActiveTab] = useState<MobileTab>('create');

  // Generation inputs
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('Photorealistic');
  const [selectedRatio, setSelectedRatio] = useState('1:1');
  const [qualityMode, setQualityMode] = useState<'standard' | 'high' | 'ultra'>('ultra');
  const [selectedLens, setSelectedLens] = useState('');
  const [selectedLighting, setSelectedLighting] = useState('');
  const [isClarityBoosterEnabled, setIsClarityBoosterEnabled] = useState(true);
  const [numberOfImages, setNumberOfImages] = useState<number>(1);
  const [isAdvancedExpanded, setIsAdvancedExpanded] = useState(false);
  const [isApplyingClarity, setIsApplyingClarity] = useState(false);

  // Upload / Reference image for Image-to-Image
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Generation state & Skeletons
  const [isGenerating, setIsGenerating] = useState(false);
  const [skeletonStepIndex, setSkeletonStepIndex] = useState(0);
  const [currentBatchImages, setCurrentBatchImages] = useState<GalleryItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Gallery & History Persistence
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'favorites'>('all');

  // Fullscreen Viewer & Editor Modals
  const [fullscreenItem, setFullscreenItem] = useState<GalleryItem | null>(null);
  const [fullscreenZoom, setFullscreenZoom] = useState<number>(1);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingImageItem, setEditingImageItem] = useState<GalleryItem | null>(null);
  const [editorInstruction, setEditorInstruction] = useState('');
  const [isEditingApplying, setIsEditingApplying] = useState(false);

  // Enhance Tool State
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);
  const [enhanceInputText, setEnhanceInputText] = useState('');
  const [enhancedResultText, setEnhancedResultText] = useState('');

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Settings State
  const [defaultModel, setDefaultModel] = useState('gemini-3.1-flash-image');

  // Write with Edit Assistant State for Image Prompts
  const [isWriteWithEditOpen, setIsWriteWithEditOpen] = useState(false);
  const [writeWithEditText, setWriteWithEditText] = useState('');
  const [writeWithEditRange, setWriteWithEditRange] = useState<{ start: number; end: number } | null>(null);
  const [selectionTooltip, setSelectionTooltip] = useState<{ text: string; start: number; end: number } | null>(null);

  const handlePromptSelect = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end && start >= 0 && end > start) {
        const selected = prompt.substring(start, end);
        if (selected.trim().length > 0) {
          setSelectionTooltip({ text: selected, start, end });
          return;
        }
      }
    }
    setSelectionTooltip(null);
  };

  const openPromptWriteWithEdit = (customText?: string, range?: { start: number; end: number }) => {
    if (customText && customText.trim()) {
      setWriteWithEditText(customText);
      setWriteWithEditRange(range || null);
      setIsWriteWithEditOpen(true);
    } else if (prompt.trim()) {
      setWriteWithEditText(prompt);
      setWriteWithEditRange(null);
      setIsWriteWithEditOpen(true);
    } else {
      setWriteWithEditText('A futuristic city with cinematic lighting');
      setWriteWithEditRange(null);
      setIsWriteWithEditOpen(true);
    }
    setSelectionTooltip(null);
  };

  const handleReplacePromptFromWriteWithEdit = (newText: string) => {
    if (writeWithEditRange) {
      const { start, end } = writeWithEditRange;
      const updated = prompt.substring(0, start) + newText + prompt.substring(end);
      setPrompt(updated);
    } else {
      setPrompt(newText);
    }
    setWriteWithEditRange(null);
    setSelectionTooltip(null);
    showToast('✨ Prompt updated with AI edit!');
  };

  // Auto-resize textarea as text grows
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [prompt]);

  // Load saved gallery from local vault on mount
  useEffect(() => {
    try {
      const saved = getFromVault<GalleryItem[]>('little_ai_image_gallery');
      if (saved && Array.isArray(saved) && saved.length > 0) {
        setGalleryItems(saved);
      }
    } catch (e) {
      console.warn('Failed to load gallery from vault', e);
    }
  }, []);

  // Save gallery to vault
  const saveGalleryToStorage = (items: GalleryItem[]) => {
    setGalleryItems(items);
    try {
      saveToVault('little_ai_image_gallery', items);
    } catch (e) {
      console.warn('Failed to save to vault', e);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (onPlaySound) onPlaySound('settings');
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Rotating Skeleton messages during generation
  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      setSkeletonStepIndex(0);
      interval = setInterval(() => {
        setSkeletonStepIndex((prev) => (prev + 1) % SKELETON_MESSAGES.length);
      }, 2000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isGenerating]);

  // Handle File Upload for Image-to-Image
  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const maxFiles = Math.min(files.length, 3 - referenceImages.length);

    Array.from(files).slice(0, maxFiles).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        showToast('Please select a valid image file (PNG, JPEG, WEBP).');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        if (base64) {
          setReferenceImages((prev) => [...prev, base64].slice(0, 3));
          showToast('Reference image added for Image-to-Image.');
          if (onPlaySound) onPlaySound('click');
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // AI Direct Multilingual Prompt Translator & Matcher (Urdu / Roman Urdu / Hindi / English)
  const handleTranslatePrompt = async (overrideText?: string) => {
    const textToTranslate = overrideText || prompt;
    if (!textToTranslate.trim()) {
      showToast('Please enter what you want to create first.');
      return;
    }

    setIsEnhancingPrompt(true);
    if (onPlaySound) onPlaySound('click');

    try {
      const translated = await translateImagePrompt(textToTranslate, selectedStyle);
      if (translated && translated.trim()) {
        if (overrideText) {
          setEnhancedResultText(translated.trim());
        } else {
          setPrompt(translated.trim());
        }
        showToast('⚡ Prompt matched & translated accurately!');
      }
    } catch (err: any) {
      showToast('Could not translate prompt right now.');
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // AI Prompt Enhancement
  const handleEnhancePrompt = async (overrideText?: string) => {
    const textToEnhance = overrideText || prompt;
    if (!textToEnhance.trim()) {
      showToast('Enter a prompt first to enhance it with AI.');
      return;
    }

    setIsEnhancingPrompt(true);
    if (onPlaySound) onPlaySound('click');

    try {
      const enhanced = await enhanceImagePrompt(textToEnhance, selectedStyle);
      if (enhanced && enhanced.trim()) {
        if (overrideText) {
          setEnhancedResultText(enhanced.trim());
        } else {
          setPrompt(enhanced.trim());
        }
        showToast('✨ Prompt enhanced with rich visual details!');
      }
    } catch (err: any) {
      showToast('Could not enhance prompt right now. You can edit directly.');
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // Clarity & Micro-Texture Refiner Handler
  const handleEnhanceClarity = async (item: GalleryItem) => {
    if (isApplyingClarity) return;
    setIsApplyingClarity(true);
    showToast('✨ Enhancing optical clarity & fine textures...');
    if (onPlaySound) onPlaySound('click');

    try {
      const clarifiedUrl = await enhanceImageClarity(item.url, { sharpness: 0.35, contrastBoost: 1.04 });
      const updatedItem: GalleryItem = { ...item, url: clarifiedUrl };

      setGalleryItems((prev) => {
        const next = prev.map((it) => (it.id === item.id ? updatedItem : it));
        saveGalleryToStorage(next);
        return next;
      });

      setCurrentBatchImages((prev) => prev.map((it) => (it.id === item.id ? updatedItem : it)));

      if (fullscreenItem?.id === item.id) {
        setFullscreenItem(updatedItem);
      }
      if (editingImageItem?.id === item.id) {
        setEditingImageItem(updatedItem);
      }

      showToast('✨ Optical micro-detail & texture maximized!');
    } catch (e) {
      showToast('Could not enhance image clarity right now.');
    } finally {
      setIsApplyingClarity(false);
    }
  };

  // Primary Image Generation Handler
  const handleGenerate = async (overridePrompt?: string) => {
    const rawTargetPrompt = overridePrompt || prompt;
    if (!rawTargetPrompt.trim() && referenceImages.length === 0) {
      showToast('Please enter a description or upload an image.');
      return;
    }

    if (isGenerating) return;

    if (onPlaySound) onPlaySound('click');
    setIsGenerating(true);
    setErrorMessage(null);
    setCurrentBatchImages([]);

    // Compose photography specs into prompt
    let targetPrompt = rawTargetPrompt.trim();
    if (selectedLens) {
      targetPrompt += `, shot with ${selectedLens}`;
    }
    if (selectedLighting) {
      targetPrompt += `, ${selectedLighting}`;
    }
    if (isClarityBoosterEnabled) {
      targetPrompt += `, tack-sharp focus, rich authentic textures, high definition`;
    }

    const resolutionCode: '1K' | '2K' | '4K' = qualityMode === 'ultra' ? '4K' : qualityMode === 'high' ? '2K' : '1K';
    const batchId = `batch-${Date.now()}`;

    try {
      if (referenceImages.length > 0) {
        // Image-to-Image / Multi-image editing pipeline
        const editedUrl = await editImageWithPrompt(
          referenceImages,
          targetPrompt,
          qualityMode !== 'standard',
          selectedRatio,
          resolutionCode
        );

        if (!editedUrl) throw new Error('Image editing produced an empty response.');

        const newItem: GalleryItem = {
          id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          url: editedUrl,
          prompt: rawTargetPrompt.trim() || 'Image-to-Image Synthesis',
          timestamp: Date.now(),
          aspectRatio: selectedRatio,
          resolution: resolutionCode,
          style: selectedStyle,
          modelUsed: defaultModel,
          negativePrompt: negativePrompt.trim() || undefined,
          isFavorite: false,
          referenceImage: referenceImages[0],
          batchId
        };

        setCurrentBatchImages([newItem]);
        saveGalleryToStorage([newItem, ...galleryItems]);
        showToast('✨ Image synthesized successfully!');
      } else {
        // Text-to-Image batch or single synthesis
        const count = numberOfImages;

        if (count > 1) {
          const results = await generateImagesBatch(targetPrompt, {
            negativePrompt: negativePrompt.trim() || undefined,
            style: selectedStyle,
            aspectRatio: selectedRatio,
            imageSize: resolutionCode,
            count,
            requestedModel: defaultModel
          });

          if (!results || results.length === 0) {
            throw new Error('Batch image generation failed to return valid images.');
          }

          // Post-generation micro-sharpening & anti-fuzziness clarity filter
          const processedResults = await Promise.all(
            results.map(async (res) => {
              if (isClarityBoosterEnabled && res.imageUrl && !res.imageUrl.startsWith('http')) {
                try {
                  const enhanced = await enhanceImageClarity(res.imageUrl, { sharpness: 0.3, contrastBoost: 1.02 });
                  return { ...res, imageUrl: enhanced };
                } catch {
                  return res;
                }
              }
              return res;
            })
          );

          const newItems: GalleryItem[] = processedResults.map((res, idx) => ({
            id: res.id || `img-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`,
            url: res.imageUrl,
            prompt: rawTargetPrompt.trim(),
            timestamp: Date.now() + idx,
            aspectRatio: selectedRatio,
            resolution: resolutionCode,
            style: selectedStyle,
            modelUsed: res.modelUsed || defaultModel,
            negativePrompt: negativePrompt.trim() || undefined,
            isFavorite: false,
            batchId
          }));

          setCurrentBatchImages(newItems);
          saveGalleryToStorage([...newItems, ...galleryItems]);
          showToast(`✨ Generated & enhanced ${newItems.length} images!`);
        } else {
          // Single image generation
          let singleUrl = await generateImage(
            targetPrompt,
            qualityMode !== 'standard',
            selectedRatio,
            resolutionCode,
            defaultModel,
            selectedStyle,
            negativePrompt.trim() || undefined
          );

          if (!singleUrl) throw new Error('Image generation produced an empty result.');

          // Post-generation sharpen & optical clarity filter
          if (isClarityBoosterEnabled && singleUrl && !singleUrl.startsWith('http')) {
            try {
              singleUrl = await enhanceImageClarity(singleUrl, { sharpness: 0.32, contrastBoost: 1.03 });
            } catch {
              // fallback to original
            }
          }

          const newItem: GalleryItem = {
            id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            url: singleUrl,
            prompt: rawTargetPrompt.trim(),
            timestamp: Date.now(),
            aspectRatio: selectedRatio,
            resolution: resolutionCode,
            style: selectedStyle,
            modelUsed: defaultModel,
            negativePrompt: negativePrompt.trim() || undefined,
            isFavorite: false,
            batchId
          };

          setCurrentBatchImages([newItem]);
          saveGalleryToStorage([newItem, ...galleryItems]);
          showToast('✨ Image generated with crystal clarity!');
        }
      }

      if (onPlaySound) onPlaySound('settings');
    } catch (err: any) {
      console.error('Generation failure:', err);
      const rawMsg = (err?.message || '').toLowerCase();
      let userFriendlyError = 'Image generation failed. Please try again.';

      if (rawMsg.includes('403') || rawMsg.includes('permission') || rawMsg.includes('permission_denied')) {
        userFriendlyError = 'Permission denied. Check the configured API project and secret.';
      } else if (rawMsg.includes('401') || rawMsg.includes('auth')) {
        userFriendlyError = 'API authentication failed. Check the configured API credentials.';
      } else if (rawMsg.includes('429') || rawMsg.includes('quota') || rawMsg.includes('rate')) {
        userFriendlyError = 'Rate limit reached. Please try again later.';
      } else if (rawMsg.includes('network') || rawMsg.includes('fetch')) {
        userFriendlyError = 'Network connection failed. Please try again.';
      }

      setErrorMessage(userFriendlyError);
      showToast(userFriendlyError);
    } finally {
      setIsGenerating(false);
    }
  };

  // Regenerate Image
  const handleRegenerate = (item: GalleryItem) => {
    setPrompt(item.prompt);
    if (item.style) setSelectedStyle(item.style);
    if (item.aspectRatio) setSelectedRatio(item.aspectRatio);
    if (item.negativePrompt) {
      setNegativePrompt(item.negativePrompt);
    }
    setActiveTab('create');
    handleGenerate(item.prompt);
  };

  // Toggle Favorite Status
  const handleToggleFavorite = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = galleryItems.map((item) => {
      if (item.id === id) {
        const nextFav = !item.isFavorite;
        showToast(nextFav ? '⭐ Added to Favorites' : 'Removed from Favorites');
        return { ...item, isFavorite: nextFav };
      }
      return item;
    });
    saveGalleryToStorage(updated);
    setCurrentBatchImages((prev) =>
      prev.map((i) => (i.id === id ? { ...i, isFavorite: !i.isFavorite } : i))
    );
    if (fullscreenItem && fullscreenItem.id === id) {
      setFullscreenItem({ ...fullscreenItem, isFavorite: !fullscreenItem.isFavorite });
    }
  };

  // Delete Image
  const handleDeleteImage = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = galleryItems.filter((i) => i.id !== id);
    saveGalleryToStorage(updated);
    setCurrentBatchImages((prev) => prev.filter((i) => i.id !== id));
    if (fullscreenItem?.id === id) setFullscreenItem(null);
    showToast('Image removed.');
  };

  // Download Image Helper
  const handleDownloadImage = async (url: string, filename?: string) => {
    const cleanFilename = filename || `ai-generated-${Date.now().toString().slice(-6)}.png`;
    try {
      showToast('Downloading image...');
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = cleanFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      showToast('Download complete!');
    } catch (e) {
      const a = document.createElement('a');
      a.href = url;
      a.download = cleanFilename;
      a.target = '_blank';
      a.click();
      showToast('Image opened in new tab.');
    }
  };

  // Share Image Helper
  const handleShareImage = async (item: GalleryItem) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AI Generated Image',
          text: item.prompt,
          url: item.url
        });
        showToast('Shared successfully!');
      } catch (e) {
        // User dismissed share dialog
      }
    } else {
      await navigator.clipboard.writeText(item.url);
      showToast('Image URL copied to clipboard!');
    }
  };

  // Image Editor Apply Action (Image-to-Image editing)
  const handleApplyEditorInstruction = async () => {
    if (!editingImageItem || !editorInstruction.trim()) return;
    setIsEditingApplying(true);
    if (onPlaySound) onPlaySound('click');

    try {
      const resultUrl = await editImageWithPrompt(
        [editingImageItem.url],
        editorInstruction.trim(),
        true,
        editingImageItem.aspectRatio,
        '2K'
      );

      const editedItem: GalleryItem = {
        id: `edited-${Date.now()}`,
        url: resultUrl,
        prompt: `${editingImageItem.prompt} [Edit: ${editorInstruction.trim()}]`,
        timestamp: Date.now(),
        aspectRatio: editingImageItem.aspectRatio,
        resolution: '2K',
        style: editingImageItem.style,
        modelUsed: 'Little AI Image Studio',
        referenceImage: editingImageItem.url
      };

      saveGalleryToStorage([editedItem, ...galleryItems]);
      setCurrentBatchImages([editedItem]);
      setShowEditorModal(false);
      setEditorInstruction('');
      setActiveTab('create');
      showToast('✨ Image edited successfully!');
    } catch (e: any) {
      showToast('Could not apply edit. Please retry with a revised instruction.');
    } finally {
      setIsEditingApplying(false);
    }
  };

  // Filtered Gallery list
  const filteredGallery = useMemo(() => {
    return galleryItems.filter((item) => {
      if (historyFilter === 'favorites' && !item.isFavorite) return false;
      if (!searchQuery.trim()) return true;
      return item.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.style && item.style.toLowerCase().includes(searchQuery.toLowerCase()));
    });
  }, [galleryItems, searchQuery, historyFilter]);

  return (
    <div className="flex-1 flex flex-col h-full w-full bg-transparent text-gray-100 overflow-hidden relative select-none">
      {/* Toast Notification Container */}
      {toastMessage && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[250] max-w-[90%] w-auto px-4 py-2.5 bg-black/80 border border-pink-500/40 text-white rounded-full shadow-2xl backdrop-blur-2xl flex items-center space-x-2.5 transition-all animate-bounce">
          <div className="w-5 h-5 rounded-full bg-pink-500/20 text-pink-400 flex items-center justify-center shrink-0">
            <i className="fas fa-sparkles text-[10px]"></i>
          </div>
          <span className="text-xs font-semibold leading-none truncate">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-white p-0.5 ml-1">
            <i className="fas fa-times text-[10px]"></i>
          </button>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleFileUpload(e.target.files)}
        multiple
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
      />

      {/* ========================================================================= */}
      {/* 1. SUB-HEADER (Transparent Glass, Compact, In-Flow) */}
      {/* ========================================================================= */}
      <div className="h-12 sm:h-13 px-3 sm:px-4 bg-black/30 border-b border-white/10 flex items-center justify-between shrink-0 z-30 backdrop-blur-xl">
        {/* Brand Zone */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => {
              if (onPlaySound) onPlaySound('click');
              onViewChange(AppView.CHAT);
            }}
            className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center text-gray-300 hover:text-white transition-all active:scale-95"
            title="Back to Chat"
          >
            <i className="fas fa-chevron-left text-xs"></i>
          </button>
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-pink-500 to-indigo-600 flex items-center justify-center shadow-md shadow-pink-500/20 text-white shrink-0">
            <i className="fas fa-palette text-[11px]"></i>
          </div>
          <span className="text-sm font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-pink-400 via-purple-300 to-indigo-300 truncate">
            Picture Lab v2.8
          </span>
          <span className="hidden sm:inline text-[9px] bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-full font-bold">
            ⚡ Ultra Prompt Match 2.8
          </span>
        </div>

        {/* Desktop Tab Switcher */}
        <div className="hidden md:flex items-center space-x-1 bg-black/40 border border-white/10 p-1 rounded-xl">
          {[
            { id: 'create', label: 'Create & Edit', icon: 'fa-wand-magic-sparkles' },
            { id: 'gallery', label: 'Gallery', icon: 'fa-images', badge: galleryItems.length },
            { id: 'enhance', label: 'Enhance', icon: 'fa-sparkles' },
            { id: 'settings', label: 'Settings', icon: 'fa-sliders' }
          ].map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  if (onPlaySound) onPlaySound('click');
                  setActiveTab(t.id as MobileTab);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
                  isActive
                    ? 'bg-pink-600 text-white shadow-md'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className={`fas ${t.icon} text-[11px]`}></i>
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-pink-500/40 text-[9px]">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Action Shortcuts on Mobile */}
        <div className="flex md:hidden items-center space-x-1.5 shrink-0">
          <button
            onClick={() => {
              if (onPlaySound) onPlaySound('click');
              setActiveTab('gallery');
            }}
            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs transition-all relative ${
              activeTab === 'gallery'
                ? 'bg-pink-600 text-white shadow-md'
                : 'bg-white/5 border border-white/10 text-gray-300 hover:text-white'
            }`}
            title="Gallery / History"
          >
            <i className="fas fa-images"></i>
            {galleryItems.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-pink-500 text-white rounded-full text-[9px] font-mono font-bold flex items-center justify-center">
                {galleryItems.length > 99 ? '99+' : galleryItems.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (onPlaySound) onPlaySound('click');
              setActiveTab('settings');
            }}
            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs transition-all ${
              activeTab === 'settings'
                ? 'bg-pink-600 text-white shadow-md'
                : 'bg-white/5 border border-white/10 text-gray-300 hover:text-white'
            }`}
            title="Settings"
          >
            <i className="fas fa-sliders"></i>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN SCROLLABLE CONTENT (Safe Area with pb-24 for bottom navigation) */}
      {/* ========================================================================= */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-4 md:p-6 pb-28 max-w-4xl mx-auto w-full">
        {/* Error Alert Card */}
        {errorMessage && (
          <div className="mb-4 p-3 bg-red-950/70 border border-red-500/40 rounded-2xl flex items-start justify-between text-red-200 text-xs shadow-xl animate-fadeIn">
            <div className="flex items-start space-x-2.5">
              <i className="fas fa-circle-exclamation text-red-400 text-sm mt-0.5 shrink-0"></i>
              <div className="space-y-1">
                <p className="font-bold text-red-300">Generation Notice</p>
                <p className="text-[11px] leading-relaxed">{errorMessage}</p>
                <button
                  onClick={() => handleGenerate()}
                  className="mt-1 px-3 py-1 bg-red-600/40 hover:bg-red-600/60 border border-red-500/50 rounded-lg text-[10px] font-bold text-white transition-all inline-block"
                >
                  Try Again
                </button>
              </div>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-400 hover:text-white p-1 ml-2"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 1: CREATE / PROMPT SCREEN */}
        {/* ======================================================================= */}
        {activeTab === 'create' && (
          <div className="space-y-4">
            {/* Prompt Box Card */}
            <div className="bg-[#111827]/70 border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl backdrop-blur-xl space-y-3">
              {/* Textarea Header */}
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-gray-300 uppercase tracking-wider flex items-center space-x-1.5">
                  <i className="fas fa-pen-nib text-pink-400 text-xs"></i>
                  <span>Prompt</span>
                </label>
                <div className="flex items-center space-x-2">
                  {prompt.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPrompt('')}
                      className="text-[10px] text-gray-400 hover:text-red-400 font-bold px-1.5 py-0.5 rounded bg-white/5"
                    >
                      Clear
                    </button>
                  )}
                  <span className="text-[10px] font-mono text-gray-500">
                    {prompt.length} chars
                  </span>
                </div>
              </div>

              {/* Textarea Input */}
              <div className="relative">
                {/* Floating Contextual Selection Badge */}
                {selectionTooltip && (
                  <div className="absolute -top-9 left-2 z-30 animate-bounce">
                    <button
                      type="button"
                      onClick={() => openPromptWriteWithEdit(selectionTooltip.text, { start: selectionTooltip.start, end: selectionTooltip.end })}
                      className="px-3 py-1 rounded-full bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white font-bold text-[11px] shadow-xl flex items-center space-x-1.5 cursor-pointer border border-pink-400/40"
                    >
                      <i className="fas fa-wand-magic-sparkles text-[10px]"></i>
                      <span>Write with Edit ({selectionTooltip.text.length} chars)</span>
                    </button>
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onSelect={handlePromptSelect}
                  onKeyUp={handlePromptSelect}
                  onMouseUp={handlePromptSelect}
                  placeholder="Describe the image you want to create (e.g. A futuristic city at night with flying cars, cinematic lighting, ultra detailed)..."
                  rows={3}
                  className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-gray-500 outline-none resize-none transition-all shadow-inner leading-relaxed"
                />
              </div>

              {/* Reference Image Thumbnails */}
              {referenceImages.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-white/5">
                  <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium">
                    <span className="text-pink-300 font-bold flex items-center space-x-1">
                      <i className="fas fa-image"></i>
                      <span>Image-to-Image Active ({referenceImages.length})</span>
                    </span>
                    <button
                      onClick={() => setReferenceImages([])}
                      className="text-red-400 hover:text-red-300"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {referenceImages.map((img, idx) => (
                      <div key={idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-pink-500/40 group">
                        <img src={img} alt="Reference" className="w-full h-full object-cover" />
                        <button
                          onClick={() => setReferenceImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center text-[9px]"
                        >
                          <i className="fas fa-times"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Actions Row: Enhance, Auto-Translate, Write with Edit & Upload */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Auto-Translate & Match Button for Roman Urdu/Hindi/English */}
                  <button
                    type="button"
                    onClick={() => handleTranslatePrompt()}
                    disabled={isEnhancingPrompt || !prompt.trim()}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:from-emerald-500/30 hover:to-teal-500/30 border border-emerald-500/40 text-emerald-300 text-[11px] sm:text-xs font-bold transition-all flex items-center space-x-1.5 disabled:opacity-40 active:scale-95 cursor-pointer"
                    title="Exact Prompt Adherence v2.8 - Auto-Translates Roman Urdu, Hindi & English"
                  >
                    <i className={`fas fa-bolt text-xs text-emerald-400 ${isEnhancingPrompt ? 'animate-bounce' : ''}`}></i>
                    <span>{isEnhancingPrompt ? 'Translating...' : '⚡ Match Prompt 2.8 / جیسی چاہیں'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEnhancePrompt()}
                    disabled={isEnhancingPrompt || !prompt.trim()}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/30 text-pink-300 text-[11px] sm:text-xs font-bold transition-all flex items-center space-x-1.5 disabled:opacity-40 active:scale-95 cursor-pointer"
                  >
                    <i className={`fas fa-wand-magic-sparkles text-xs ${isEnhancingPrompt ? 'animate-spin' : ''}`}></i>
                    <span>{isEnhancingPrompt ? 'Enhancing...' : 'Enhance'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openPromptWriteWithEdit(selectionTooltip?.text || prompt, selectionTooltip ? { start: selectionTooltip.start, end: selectionTooltip.end } : undefined)}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-[11px] sm:text-xs font-bold transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                  >
                    <i className="fas fa-pen-fancy text-xs"></i>
                    <span>Write with Edit</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-[11px] sm:text-xs font-bold flex items-center space-x-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <i className="fas fa-upload text-pink-400 text-xs"></i>
                  <span>Upload</span>
                </button>
              </div>

              {/* Example Prompts Horizontal Chips */}
              <div className="space-y-1 pt-2 border-t border-white/5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Example Prompts:</span>
                <div className="flex overflow-x-auto custom-scrollbar gap-1.5 pb-1">
                  {EXAMPLE_PROMPTS.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setPrompt(ex);
                        if (onPlaySound) onPlaySound('click');
                      }}
                      className="text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-pink-600/20 border border-white/10 hover:border-pink-500/30 text-gray-300 hover:text-white transition-all whitespace-nowrap shrink-0 active:scale-95"
                    >
                      💡 {ex.slice(0, 36)}...
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Expandable Image Settings Card */}
            <div className="bg-[#111827]/90 border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl backdrop-blur-xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white uppercase tracking-wider flex items-center space-x-1.5">
                  <i className="fas fa-sliders text-pink-400 text-xs"></i>
                  <span>Generation Settings</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdvancedExpanded(!isAdvancedExpanded)}
                  className="text-[11px] font-bold text-pink-400 hover:text-pink-300 flex items-center space-x-1"
                >
                  <span>{isAdvancedExpanded ? 'Less' : 'More'}</span>
                  <i className={`fas ${isAdvancedExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[10px]`}></i>
                </button>
              </div>

              {/* 1. Style Selector (Scrollable horizontally or grid) */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center space-x-1">
                  <i className="fas fa-palette text-pink-400"></i>
                  <span>🎨 Style: {selectedStyle}</span>
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {STYLE_PRESETS.slice(0, isAdvancedExpanded ? STYLE_PRESETS.length : 6).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedStyle(st.id);
                        if (onPlaySound) onPlaySound('click');
                      }}
                      className={`p-2 rounded-xl text-left border transition-all flex flex-col justify-between ${
                        selectedStyle === st.id
                          ? 'bg-pink-600/20 border-pink-500 text-white shadow-sm'
                          : 'bg-[#0b0f19] border-white/5 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <i className={`fas ${st.icon} text-xs mb-1 ${selectedStyle === st.id ? 'text-pink-400' : 'text-gray-500'}`}></i>
                      <span className="text-[11px] font-bold truncate leading-tight">{st.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Aspect Ratio Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center space-x-1">
                  <i className="fas fa-crop-simple text-purple-400"></i>
                  <span>📐 Aspect Ratio</span>
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {ASPECT_RATIOS.map((ar) => (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => {
                        setSelectedRatio(ar.id);
                        if (onPlaySound) onPlaySound('click');
                      }}
                      className={`py-2 px-1 rounded-xl text-center border transition-all flex flex-col items-center justify-center ${
                        selectedRatio === ar.id
                          ? 'bg-purple-600/25 border-purple-500 text-white shadow-sm'
                          : 'bg-[#0b0f19] border-white/5 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <i className={`fas ${ar.icon} text-xs mb-0.5`}></i>
                      <span className="text-[10px] font-bold">{ar.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Number of Images & Resolution */}
              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/5">
                {/* Number of Images (1-4) */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    🖼️ Count: {numberOfImages}
                  </label>
                  <div className="grid grid-cols-4 gap-1 bg-[#0b0f19] p-1 rounded-xl border border-white/10">
                    {[1, 2, 3, 4].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => {
                          setNumberOfImages(num);
                          if (onPlaySound) onPlaySound('click');
                        }}
                        className={`py-1 text-xs font-black rounded-lg transition-all ${
                          numberOfImages === num
                            ? 'bg-pink-600 text-white shadow-sm'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Resolution Selector (1K / 2K / 4K) */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    ✨ Resolution
                  </label>
                  <div className="grid grid-cols-3 gap-1 bg-[#0b0f19] p-1 rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => setQualityMode('standard')}
                      className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                        qualityMode === 'standard'
                          ? 'bg-emerald-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      1K
                    </button>
                    <button
                      type="button"
                      onClick={() => setQualityMode('high')}
                      className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                        qualityMode === 'high'
                          ? 'bg-emerald-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                      title="2K QHD - High Detail & Crisp Skin Textures"
                    >
                      2K HD
                    </button>
                    <button
                      type="button"
                      onClick={() => setQualityMode('ultra')}
                      className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                        qualityMode === 'ultra'
                          ? 'bg-purple-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                      title="4K UHD - Maximum Studio Resolution"
                    >
                      4K UHD
                    </button>
                  </div>
                </div>
              </div>

              {/* 4. Photographic Lens & Lighting Setup (When expanded) */}
              {isAdvancedExpanded && (
                <div className="space-y-3 pt-2 border-t border-white/5 animate-fadeIn">
                  {/* Camera Lens Preset */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center space-x-1">
                      <i className="fas fa-camera text-indigo-400"></i>
                      <span>📸 Camera & Prime Lens</span>
                    </label>
                    <div className="flex overflow-x-auto custom-scrollbar gap-1.5 pb-1">
                      {CAMERA_LENS_PRESETS.map((lens) => (
                        <button
                          key={lens.id}
                          type="button"
                          onClick={() => setSelectedLens(lens.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all border shrink-0 ${
                            selectedLens === lens.id
                              ? 'bg-indigo-600/30 border-indigo-500 text-white'
                              : 'bg-[#0b0f19] border-white/10 text-gray-400 hover:text-white'
                          }`}
                        >
                          {lens.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Lighting Preset */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center space-x-1">
                      <i className="fas fa-sun text-amber-400"></i>
                      <span>💡 Lighting Setup</span>
                    </label>
                    <div className="flex overflow-x-auto custom-scrollbar gap-1.5 pb-1">
                      {LIGHTING_PRESETS.map((light) => (
                        <button
                          key={light.id}
                          type="button"
                          onClick={() => setSelectedLighting(light.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all border shrink-0 ${
                            selectedLighting === light.id
                              ? 'bg-amber-600/30 border-amber-500 text-white'
                              : 'bg-[#0b0f19] border-white/10 text-gray-400 hover:text-white'
                          }`}
                        >
                          {light.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Micro-Texture Maximizer Toggle */}
                  <div className="flex items-center justify-between p-2 bg-[#0b0f19] rounded-xl border border-white/10">
                    <div className="flex items-center space-x-2">
                      <i className="fas fa-fingerprint text-pink-400 text-sm"></i>
                      <div>
                        <p className="text-[11px] font-bold text-white">Micro-Detail & Texture Maximizer</p>
                        <p className="text-[9px] text-gray-400">Renders pore-level skin texture, hair strands, and fabric weaves</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsClarityBoosterEnabled(!isClarityBoosterEnabled)}
                      className={`w-9 h-5 rounded-full transition-all relative p-0.5 ${
                        isClarityBoosterEnabled ? 'bg-pink-600' : 'bg-gray-700'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          isClarityBoosterEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Negative Prompt */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Negative Prompt (Optional)
                    </label>
                    <input
                      type="text"
                      value={negativePrompt}
                      onChange={(e) => setNegativePrompt(e.target.value)}
                      placeholder="Things to avoid (e.g. blurry, distorted, waxy skin, extra fingers)..."
                      className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl p-2.5 text-xs text-white placeholder-gray-500 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Thumb-Friendly Primary Generate Button */}
            <div>
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={isGenerating || (!prompt.trim() && referenceImages.length === 0)}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white font-black text-sm sm:text-base tracking-wide uppercase shadow-xl shadow-pink-600/30 flex items-center justify-center space-x-2.5 transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <i className="fas fa-spinner fa-spin text-base"></i>
                    <span>Generating {numberOfImages > 1 ? `${numberOfImages} Images...` : 'Image...'}</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-wand-magic-sparkles text-base"></i>
                    <span>
                      {referenceImages.length > 0
                        ? 'Synthesize Image-to-Image'
                        : numberOfImages > 1
                        ? `Generate ${numberOfImages} Images`
                        : 'Generate Image'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Premium Shimmering Skeleton Loader */}
            {isGenerating && (
              <div className="p-5 sm:p-6 bg-[#111827]/80 border border-pink-500/30 rounded-2xl text-center space-y-3.5 shadow-2xl backdrop-blur-xl animate-fadeIn">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-pink-500/20 border border-pink-500/40 text-pink-400 flex items-center justify-center text-xl animate-pulse">
                  <i className="fas fa-wand-magic-sparkles"></i>
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-white">Creating Your Image</h3>
                  <p className="text-xs text-pink-300 font-medium">{SKELETON_MESSAGES[skeletonStepIndex]}</p>
                </div>
                {/* Shimmer skeleton card representation */}
                <div className="w-full aspect-video bg-black/40 rounded-xl overflow-hidden relative border border-white/5">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-[shimmer_1.8s_infinite]"></div>
                </div>
              </div>
            )}

            {/* Generated Results Grid */}
            {currentBatchImages.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center space-x-1.5">
                    <i className="fas fa-images text-pink-400"></i>
                    <span>Generated Results ({currentBatchImages.length})</span>
                  </h3>
                  <button
                    onClick={() => {
                      currentBatchImages.forEach((img, idx) => {
                        handleDownloadImage(img.url, `ai-image-${idx + 1}.png`);
                      });
                    }}
                    className="text-[11px] font-bold text-pink-400 hover:text-pink-300 flex items-center space-x-1"
                  >
                    <i className="fas fa-download"></i>
                    <span>Download All</span>
                  </button>
                </div>

                {/* Responsive Grid: Mobile 1 col, Tablet 2 col, Desktop 3-4 col */}
                <div
                  className={`grid gap-3.5 ${
                    currentBatchImages.length === 1
                      ? 'grid-cols-1'
                      : currentBatchImages.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                  }`}
                >
                  {currentBatchImages.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="bg-[#111827] border border-white/10 hover:border-pink-500/50 rounded-2xl overflow-hidden shadow-xl flex flex-col group transition-all"
                    >
                      {/* Image Preview Container */}
                      <div
                        onClick={() => {
                          setFullscreenItem(item);
                          setFullscreenZoom(1);
                        }}
                        className="relative w-full aspect-square bg-black/50 overflow-hidden cursor-pointer"
                      >
                        <img
                          src={item.url}
                          alt={item.prompt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                        {/* Overlay Badges */}
                        <div className="absolute top-2 left-2 flex items-center space-x-1">
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-black/75 text-pink-400 backdrop-blur-md border border-white/10">
                            {item.style || 'AI'}
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-md bg-black/75 text-gray-300 backdrop-blur-md">
                            {item.aspectRatio}
                          </span>
                        </div>
                        <div className="absolute top-2 right-2">
                          <button
                            onClick={(e) => handleToggleFavorite(item.id, e)}
                            className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md transition-all ${
                              item.isFavorite
                                ? 'bg-amber-500 text-black shadow-lg'
                                : 'bg-black/60 text-white hover:bg-black/80'
                            }`}
                          >
                            <i className="fas fa-star text-[11px]"></i>
                          </button>
                        </div>
                      </div>

                      {/* Card Content & Action Bar */}
                      <div className="p-3 flex-1 flex flex-col justify-between space-y-2.5">
                        <p className="text-xs text-gray-300 line-clamp-2 leading-relaxed" title={item.prompt}>
                          {item.prompt}
                        </p>

                        <div className="grid grid-cols-5 gap-1 pt-2 border-t border-white/5">
                          {/* 1. Preview */}
                          <button
                            onClick={() => {
                              setFullscreenItem(item);
                              setFullscreenZoom(1);
                            }}
                            className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white flex flex-col items-center justify-center text-[10px] font-bold transition-all"
                            title="Preview"
                          >
                            <i className="fas fa-expand mb-0.5"></i>
                            <span>View</span>
                          </button>

                          {/* 2. Download */}
                          <button
                            onClick={() => handleDownloadImage(item.url, `ai-image-${item.id}.png`)}
                            className="py-1.5 rounded-lg bg-white/5 hover:bg-pink-600/20 text-gray-300 hover:text-pink-300 flex flex-col items-center justify-center text-[10px] font-bold transition-all"
                            title="Download"
                          >
                            <i className="fas fa-download mb-0.5"></i>
                            <span>Save</span>
                          </button>

                          {/* 3. Edit */}
                          <button
                            onClick={() => {
                              setEditingImageItem(item);
                              setShowEditorModal(true);
                            }}
                            className="py-1.5 rounded-lg bg-white/5 hover:bg-indigo-600/20 text-gray-300 hover:text-indigo-300 flex flex-col items-center justify-center text-[10px] font-bold transition-all"
                            title="Edit"
                          >
                            <i className="fas fa-edit mb-0.5"></i>
                            <span>Edit</span>
                          </button>

                          {/* 4. Optical Clarity Enhancer */}
                          <button
                            onClick={() => handleEnhanceClarity(item)}
                            disabled={isApplyingClarity}
                            className="py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 flex flex-col items-center justify-center text-[10px] font-bold transition-all disabled:opacity-40"
                            title="Enhance Micro-Detail & Fine Texture Clarity"
                          >
                            <i className={`fas fa-wand-magic-sparkles mb-0.5 ${isApplyingClarity ? 'animate-spin' : ''}`}></i>
                            <span>Clarity</span>
                          </button>

                          {/* 5. Regenerate */}
                          <button
                            onClick={() => handleRegenerate(item)}
                            className="py-1.5 rounded-lg bg-white/5 hover:bg-purple-600/20 text-gray-300 hover:text-purple-300 flex flex-col items-center justify-center text-[10px] font-bold transition-all"
                            title="Regenerate"
                          >
                            <i className="fas fa-rotate mb-0.5"></i>
                            <span>Retry</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 2: GALLERY / HISTORY SCREEN */}
        {/* ======================================================================= */}
        {activeTab === 'gallery' && (
          <div className="space-y-4">
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-[#111827] p-3 rounded-2xl border border-white/10">
              <div className="relative w-full sm:w-64">
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs"></i>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search generated prompts..."
                  className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none"
                />
              </div>
              <div className="flex items-center space-x-1.5 w-full sm:w-auto justify-between sm:justify-end">
                <button
                  onClick={() => setHistoryFilter('all')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                    historyFilter === 'all'
                      ? 'bg-pink-600 text-white'
                      : 'bg-white/5 text-gray-400 hover:text-white'
                  }`}
                >
                  All ({galleryItems.length})
                </button>
                <button
                  onClick={() => setHistoryFilter('favorites')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                    historyFilter === 'favorites'
                      ? 'bg-amber-500 text-black'
                      : 'bg-white/5 text-gray-400 hover:text-white'
                  }`}
                >
                  ⭐ Favs
                </button>
              </div>
            </div>

            {/* Gallery Grid */}
            {filteredGallery.length === 0 ? (
              <div className="py-16 text-center space-y-3 bg-[#111827]/50 rounded-2xl border border-white/5">
                <div className="w-12 h-12 mx-auto rounded-full bg-white/5 flex items-center justify-center text-gray-500 text-xl">
                  <i className="fas fa-images"></i>
                </div>
                <p className="text-xs text-gray-400">No artwork found in your history.</p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition-all"
                >
                  Create An Image
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {filteredGallery.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#111827] border border-white/10 hover:border-pink-500/50 rounded-2xl overflow-hidden shadow-xl flex flex-col group transition-all"
                  >
                    <div
                      onClick={() => {
                        setFullscreenItem(item);
                        setFullscreenZoom(1);
                      }}
                      className="relative w-full aspect-square bg-black/50 overflow-hidden cursor-pointer"
                    >
                      <img
                        src={item.url}
                        alt={item.prompt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute top-2 right-2">
                        <button
                          onClick={(e) => handleToggleFavorite(item.id, e)}
                          className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md transition-all ${
                            item.isFavorite
                              ? 'bg-amber-500 text-black shadow-lg'
                              : 'bg-black/60 text-white hover:bg-black/80'
                          }`}
                        >
                          <i className="fas fa-star text-[11px]"></i>
                        </button>
                      </div>
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                      <p className="text-xs text-gray-300 line-clamp-2" title={item.prompt}>
                        {item.prompt}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] text-gray-500">
                        <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => handleEnhanceClarity(item)}
                            disabled={isApplyingClarity}
                            className="w-7 h-7 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/20"
                            title="Enhance Clarity & Micro-Detail"
                          >
                            <i className="fas fa-wand-magic-sparkles text-xs"></i>
                          </button>
                          <button
                            onClick={() => handleDownloadImage(item.url, `ai-image-${item.id}.png`)}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-pink-600/20 text-gray-400 hover:text-pink-300 flex items-center justify-center"
                            title="Download"
                          >
                            <i className="fas fa-download text-xs"></i>
                          </button>
                          <button
                            onClick={() => handleRegenerate(item)}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-indigo-600/20 text-gray-400 hover:text-indigo-300 flex items-center justify-center"
                            title="Regenerate"
                          >
                            <i className="fas fa-rotate text-xs"></i>
                          </button>
                          <button
                            onClick={(e) => handleDeleteImage(item.id, e)}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-600/20 text-gray-400 hover:text-red-400 flex items-center justify-center"
                            title="Delete"
                          >
                            <i className="fas fa-trash text-xs"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 3: ENHANCE STUDIO */}
        {/* ======================================================================= */}
        {activeTab === 'enhance' && (
          <div className="space-y-4">
            <div className="bg-[#111827]/70 border border-white/10 rounded-2xl p-4 space-y-3 backdrop-blur-xl">
              <div className="flex items-center space-x-2">
                <i className="fas fa-wand-magic-sparkles text-pink-400 text-base"></i>
                <div>
                  <h3 className="text-sm font-black text-white">AI Prompt Enhancer</h3>
                  <p className="text-[11px] text-gray-400">Expand simple descriptions into rich cinematic prompts.</p>
                </div>
              </div>

              <textarea
                value={enhanceInputText}
                onChange={(e) => setEnhanceInputText(e.target.value)}
                placeholder="Type a basic idea (e.g. 'car in rain', 'dragon over mountain', 'cyberpunk girl')..."
                rows={3}
                className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl p-3 text-xs text-white placeholder-gray-500 outline-none resize-none"
              />

              <button
                type="button"
                onClick={() => handleEnhancePrompt(enhanceInputText)}
                disabled={isEnhancingPrompt || !enhanceInputText.trim()}
                className="w-full py-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all disabled:opacity-40"
              >
                {isEnhancingPrompt ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    <span>Enhancing with AI...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-wand-magic-sparkles"></i>
                    <span>Enhance My Prompt</span>
                  </>
                )}
              </button>

              {enhancedResultText && (
                <div className="p-3 bg-[#0b0f19] border border-pink-500/30 rounded-xl space-y-2 animate-fadeIn">
                  <span className="text-[10px] font-bold text-pink-400 uppercase tracking-wider">Enhanced Result:</span>
                  <p className="text-xs text-gray-200 leading-relaxed">{enhancedResultText}</p>
                  <button
                    onClick={() => {
                      setPrompt(enhancedResultText);
                      setActiveTab('create');
                      showToast('Enhanced prompt applied to generator!');
                    }}
                    className="w-full py-2 bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border border-pink-500/40 rounded-lg text-xs font-bold transition-all"
                  >
                    Apply & Generate →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 4: SETTINGS */}
        {/* ======================================================================= */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <div className="bg-[#111827]/70 border border-white/10 rounded-2xl p-4 space-y-4 backdrop-blur-xl">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
                <i className="fas fa-sliders text-pink-400"></i>
                <span>Image Generator Settings</span>
              </h3>

              {/* Status Section */}
              <div className="p-3 bg-[#0b0f19] rounded-xl border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">API Proxy Status:</span>
                  <span className="text-emerald-400 font-bold flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Active & Secure</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Key Protection:</span>
                  <span className="text-gray-300 font-mono text-[11px]">Server-Side Encrypted</span>
                </div>
              </div>

              {/* Model Choice */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-300">Synthesis Engine Model</label>
                <select
                  value={defaultModel}
                  onChange={(e) => setDefaultModel(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl p-2.5 text-xs text-white outline-none"
                >
                  <option value="gemini-3.1-flash-lite-image">Little AI 3.2 Flash Image (Fast & Responsive)</option>
                  <option value="gemini-3.1-flash-image">Little AI 3.2 HD Image (High Quality 1K/2K/4K)</option>
                  <option value="gemini-3-pro-image">Little AI 3.2 Pro Studio Image (Pro Studio Quality)</option>
                </select>
              </div>

              {/* Storage / History Management */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-300 font-bold">Stored Artwork Vault</span>
                  <span className="text-pink-400 font-bold font-mono">{galleryItems.length} items</span>
                </div>
                <button
                  onClick={() => {
                    if (confirm('Clear all stored images from local vault?')) {
                      saveGalleryToStorage([]);
                      showToast('Vault cleared.');
                    }
                  }}
                  className="w-full py-2 bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 rounded-xl text-xs font-bold transition-all"
                >
                  Clear Image Vault
                </button>
              </div>

              {/* App Info */}
              <div className="pt-2 border-t border-white/10 text-center text-[10px] text-gray-500 space-y-1">
                <p>AI Picture Engine v2.6</p>
                <p>Ultra High Quality AI Art Synthesis (ChatGPT/DALL-E 3 Grade)</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. FIXED BOTTOM MOBILE NAVIGATION BAR (Visible on Mobile only: md:hidden) */}
      {/* ========================================================================= */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-black/40 border-t border-white/10 z-40 backdrop-blur-2xl px-2 flex items-center justify-around">
        {[
          { id: 'create', label: 'Create & Edit', icon: 'fa-wand-magic-sparkles' },
          { id: 'gallery', label: 'Gallery', icon: 'fa-images', badge: galleryItems.length },
          { id: 'enhance', label: 'Enhance', icon: 'fa-sparkles' },
          { id: 'settings', label: 'Settings', icon: 'fa-sliders' }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (onPlaySound) onPlaySound('click');
                setActiveTab(tab.id as MobileTab);
              }}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-all relative ${
                isActive ? 'text-pink-400' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <div className={`w-9 h-7 rounded-full flex items-center justify-center mb-0.5 transition-all ${
                isActive ? 'bg-pink-500/20 text-pink-400' : ''
              }`}>
                <i className={`fas ${tab.icon} text-sm`}></i>
              </div>
              <span className="text-[10px] font-bold tracking-tight">{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="absolute top-1 right-1/4 w-3.5 h-3.5 bg-pink-500 text-white rounded-full text-[8px] font-mono font-bold flex items-center justify-center">
                  {tab.badge > 9 ? '9+' : tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ========================================================================= */}
      {/* 4. FULLSCREEN MOBILE LIGHTBOX MODAL */}
      {/* ========================================================================= */}
      {fullscreenItem && (
        <div
          className="fixed inset-0 z-[300] bg-black/95 backdrop-blur-2xl flex flex-col justify-between p-3 animate-fadeIn"
          onClick={() => setFullscreenItem(null)}
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between pb-2 border-b border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-pink-600/30 text-pink-300 border border-pink-500/40">
                {fullscreenItem.style || 'AI'}
              </span>
              <span className="text-[10px] text-gray-400 font-mono">{fullscreenItem.aspectRatio}</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setFullscreenZoom((prev) => (prev === 1 ? 1.6 : 1))}
                className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center text-xs"
                title="Zoom"
              >
                <i className={`fas ${fullscreenZoom === 1 ? 'fa-magnifying-glass-plus' : 'fa-magnifying-glass-minus'}`}></i>
              </button>
              <button
                onClick={() => handleShareImage(fullscreenItem)}
                className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center text-xs"
                title="Share"
              >
                <i className="fas fa-share-nodes"></i>
              </button>
              <button
                onClick={() => handleDownloadImage(fullscreenItem.url, `ai-image-${fullscreenItem.id}.png`)}
                className="w-8 h-8 rounded-xl bg-pink-600 text-white flex items-center justify-center text-xs shadow-lg"
                title="Download"
              >
                <i className="fas fa-download"></i>
              </button>
              <button
                onClick={() => setFullscreenItem(null)}
                className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center text-xs"
                title="Close"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
          </div>

          {/* Centered Zoomable Image */}
          <div
            className="flex-1 flex items-center justify-center overflow-hidden p-1 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={fullscreenItem.url}
              alt={fullscreenItem.prompt}
              className="max-h-[65vh] max-w-full object-contain rounded-xl shadow-2xl transition-transform duration-300"
              style={{ transform: `scale(${fullscreenZoom})` }}
            />
          </div>

          {/* Bottom Prompt Footer */}
          <div
            className="w-full bg-[#111827]/95 border border-white/10 rounded-2xl p-3 backdrop-blur-xl text-center space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs text-gray-200 line-clamp-3 leading-relaxed">{fullscreenItem.prompt}</p>
            <div className="flex items-center justify-around pt-1 border-t border-white/5">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(fullscreenItem.prompt);
                  showToast('Prompt copied!');
                }}
                className="text-[11px] font-bold text-pink-400 flex items-center space-x-1"
              >
                <i className="fas fa-copy"></i>
                <span>Copy</span>
              </button>
              <button
                onClick={() => {
                  setFullscreenItem(null);
                  setEditingImageItem(fullscreenItem);
                  setShowEditorModal(true);
                }}
                className="text-[11px] font-bold text-indigo-400 flex items-center space-x-1"
              >
                <i className="fas fa-edit"></i>
                <span>Edit</span>
              </button>
              <button
                onClick={() => handleEnhanceClarity(fullscreenItem)}
                disabled={isApplyingClarity}
                className="text-[11px] font-bold text-emerald-400 flex items-center space-x-1 disabled:opacity-40"
              >
                <i className={`fas fa-wand-magic-sparkles ${isApplyingClarity ? 'animate-spin' : ''}`}></i>
                <span>Maximize Clarity</span>
              </button>
              <button
                onClick={() => {
                  setFullscreenItem(null);
                  handleRegenerate(fullscreenItem);
                }}
                className="text-[11px] font-bold text-purple-400 flex items-center space-x-1"
              >
                <i className="fas fa-rotate"></i>
                <span>Regenerate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. IMAGE-TO-IMAGE MOBILE EDIT SCREEN MODAL */}
      {/* ========================================================================= */}
      {showEditorModal && editingImageItem && (
        <div className="fixed inset-0 z-[300] bg-black/90 backdrop-blur-xl flex flex-col justify-between p-3 sm:p-4">
          {/* Top Bar */}
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowEditorModal(false)}
                className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white text-xs"
              >
                <i className="fas fa-chevron-left"></i>
              </button>
              <h3 className="text-sm font-black text-white">Edit Image (Image-to-Image)</h3>
            </div>
            <button onClick={() => setShowEditorModal(false)} className="text-gray-400 hover:text-white p-1">
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>

          {/* Reference Image Preview */}
          <div className="flex-1 flex items-center justify-center p-2 overflow-hidden">
            <img
              src={editingImageItem.url}
              alt="Reference"
              className="max-h-[40vh] rounded-xl object-contain border border-white/10 shadow-xl"
            />
          </div>

          {/* Edit Instruction Inputs */}
          <div className="bg-[#111827] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <label className="text-[11px] font-bold text-gray-300">Edit Prompt:</label>
            <textarea
              value={editorInstruction}
              onChange={(e) => setEditorInstruction(e.target.value)}
              placeholder="e.g. Change the background to a futuristic city with cinematic lighting..."
              rows={2}
              className="w-full bg-[#0b0f19] border border-white/10 focus:border-pink-500 rounded-xl p-2.5 text-xs text-white placeholder-gray-500 outline-none resize-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleEnhanceClarity(editingImageItem)}
                disabled={isApplyingClarity}
                className="py-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center space-x-1.5 transition-all disabled:opacity-40"
              >
                <i className={`fas fa-wand-magic-sparkles ${isApplyingClarity ? 'animate-spin' : ''}`}></i>
                <span>Maximize Clarity</span>
              </button>

              <button
                type="button"
                onClick={handleApplyEditorInstruction}
                disabled={isEditingApplying || !editorInstruction.trim()}
                className="py-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-lg shadow-pink-600/30 disabled:opacity-40"
              >
                {isEditingApplying ? (
                  <>
                    <i className="fas fa-spinner fa-spin text-xs"></i>
                    <span>Applying...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-wand-magic-sparkles text-xs"></i>
                    <span>Apply AI Edit</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Built-in Write with Edit AI Assistant Modal for Prompts */}
      <WriteWithEditModal
        isOpen={isWriteWithEditOpen}
        selectedText={writeWithEditText}
        onClose={() => setIsWriteWithEditOpen(false)}
        onReplace={handleReplacePromptFromWriteWithEdit}
        onPlaySound={onPlaySound}
      />
    </div>
  );
};

export default ImageView;
