/**
 * Utility functions for parsing, embedding, and formatting Spotify links, tracks, artists, and playlists.
 */

export interface ParsedSpotifyResult {
  embedUrl: string;
  webUrl: string;
  type: 'artist' | 'track' | 'playlist' | 'album' | 'show' | 'episode' | 'embed' | 'search' | 'custom';
  id: string | null;
  displayTitle?: string;
}

export interface SpotifyPlaybackTrack {
  id?: string | null;
  uri?: string;
  name?: string;
  title?: string;
  artists?: Array<{ name: string; uri?: string }>;
  artist?: string;
  album?: {
    name: string;
    uri?: string;
    images?: Array<{ url: string; height?: number; width?: number }>;
  };
  duration_ms?: number;
  type?: string;
  is_playable?: boolean;
  is_advertisement?: boolean;
}

export interface SpotifyOfficialPlaybackState {
  is_playing?: boolean;
  currently_playing_type?: 'track' | 'episode' | 'ad' | 'unknown' | string;
  item?: SpotifyPlaybackTrack | null;
  track_window?: {
    current_track?: SpotifyPlaybackTrack;
    next_tracks?: SpotifyPlaybackTrack[];
    previous_tracks?: SpotifyPlaybackTrack[];
  };
  progress_ms?: number;
  duration_ms?: number;
  paused?: boolean;
  is_paused?: boolean;
  restrictions?: {
    disallow_skipping_next_reasons?: string[];
    disallow_pausing_reasons?: string[];
  };
  playback_restrictions?: any;
  context?: {
    uri?: string;
    type?: string;
  };
}

export interface SpotifyAdDetectionResult {
  isAd: boolean;
  reason?: string;
  adDurationMs?: number;
  message: string;
  shouldPauseLocalUi: boolean;
}

/**
 * Detects if a Spotify playback object is currently interrupted by an advertisement.
 * Checks official Spotify Web Playback SDK, Web API currently-playing object, and Embed events.
 */
export function detectSpotifyAdInterruption(playbackState: any): SpotifyAdDetectionResult {
  if (!playbackState || typeof playbackState !== 'object') {
    return {
      isAd: false,
      message: 'No playback data',
      shouldPauseLocalUi: false
    };
  }

  // 1. Explicit currently_playing_type === 'ad' (Official Web API)
  if (playbackState.currently_playing_type === 'ad') {
    return {
      isAd: true,
      reason: 'currently_playing_type_is_ad',
      message: 'Spotify Ad interruption active (official playback type)',
      shouldPauseLocalUi: true
    };
  }

  // 2. Web Playback SDK current_track type / uri
  const currentTrack: SpotifyPlaybackTrack | undefined = 
    playbackState.track_window?.current_track || 
    playbackState.item || 
    (playbackState.type === 'track' || playbackState.type === 'ad' ? playbackState : undefined);

  if (currentTrack) {
    // Check type === 'ad'
    if (currentTrack.type === 'ad') {
      return {
        isAd: true,
        reason: 'track_type_is_ad',
        message: 'Spotify Ad interruption active (track type is ad)',
        shouldPauseLocalUi: true
      };
    }

    // Check advertisement boolean flag
    if (currentTrack.is_advertisement === true) {
      return {
        isAd: true,
        reason: 'is_advertisement_flag',
        message: 'Spotify Ad interruption active (is_advertisement flag)',
        shouldPauseLocalUi: true
      };
    }

    // Check Spotify URI ad prefix: spotify:ad:...
    const uri = currentTrack.uri || '';
    if (uri.startsWith('spotify:ad:') || uri.includes(':ad:') || uri.startsWith('spotify:advertisement')) {
      return {
        isAd: true,
        reason: 'ad_uri_scheme',
        message: 'Spotify Ad interruption active (ad URI detected)',
        shouldPauseLocalUi: true
      };
    }

    // Check non-playable unindexed track during active playback
    if (currentTrack.is_playable === false && !currentTrack.id && playbackState.is_playing) {
      return {
        isAd: true,
        reason: 'unplayable_non_indexed_track',
        message: 'Spotify Ad interruption active (ad media stream)',
        shouldPauseLocalUi: true
      };
    }

    // Check Track Name & Artist ad patterns
    const trackName = (currentTrack.name || currentTrack.title || '').trim().toLowerCase();
    const artistName = (
      currentTrack.artist || 
      (Array.isArray(currentTrack.artists) ? currentTrack.artists.map(a => a.name).join(' ') : '')
    ).trim().toLowerCase();

    const isAdName = /^(advertisement|audio ad|spotify ad|ad break|commercial|sponsored break|partner message)$/i.test(trackName) ||
      trackName.includes('advertisement') ||
      trackName.includes('audio ad') ||
      trackName.includes('ad break');

    const isSpotifyArtist = artistName === 'spotify' || artistName === 'spotify studios' || artistName.includes('advertising');

    if (isAdName || (isSpotifyArtist && trackName.length < 25)) {
      return {
        isAd: true,
        reason: 'ad_metadata_matched',
        message: 'Spotify Ad interruption active (sponsor message detected)',
        shouldPauseLocalUi: true
      };
    }
  }

  // 3. Official Web API state where is_playing is true but item is null and currently_playing_type is unknown/ad
  if (playbackState.is_playing === true && playbackState.item === null && playbackState.currently_playing_type !== 'track') {
    return {
      isAd: true,
      reason: 'null_item_playing_ad',
      message: 'Spotify Ad interruption active (ad stream placeholder)',
      shouldPauseLocalUi: true
    };
  }

  // 4. Spotify Embed postMessage event payloads
  if (playbackState.event === 'ad_started' || playbackState.event === 'ad_break' || playbackState.isAd === true || playbackState.data?.isAd === true) {
    return {
      isAd: true,
      reason: 'embed_event_ad',
      message: 'Spotify Ad interruption active (embed event trigger)',
      shouldPauseLocalUi: true
    };
  }

  return {
    isAd: false,
    message: 'Regular music track playing',
    shouldPauseLocalUi: false
  };
}

export interface SpotifySearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  type: 'artist' | 'track' | 'playlist' | 'album';
  spotifyId: string;
  url: string;
  embedUrl: string;
  art?: string;
  genre?: string;
}

export const SPOTIFY_CATALOG: SpotifySearchResultItem[] = [
  {
    id: 'night_changes',
    title: 'Night Changes',
    subtitle: 'One Direction • Four (Deluxe)',
    type: 'track',
    spotifyId: '5B3MInL39N6xWcO2l5U9pC',
    url: 'https://open.spotify.com/track/5B3MInL39N6xWcO2l5U9pC',
    embedUrl: 'https://open.spotify.com/embed/track/5B3MInL39N6xWcO2l5U9pC?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80',
    genre: 'Pop'
  },
  {
    id: 'starboy',
    title: 'Starboy',
    subtitle: 'The Weeknd, Daft Punk • Starboy',
    type: 'track',
    spotifyId: '7MXVkk9YM50ug0w6EHaft0',
    url: 'https://open.spotify.com/track/7MXVkk9YM50ug0w6EHaft0',
    embedUrl: 'https://open.spotify.com/embed/track/7MXVkk9YM50ug0w6EHaft0?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&auto=format&fit=crop&q=80',
    genre: 'Pop / R&B'
  },
  {
    id: 'pasoori',
    title: 'Pasoori',
    subtitle: 'Ali Sethi, Shae Gill • Coke Studio Season 14',
    type: 'track',
    spotifyId: '02MWAaffLxlfxAUY7c5dvx',
    url: 'https://open.spotify.com/track/02MWAaffLxlfxAUY7c5dvx',
    embedUrl: 'https://open.spotify.com/embed/track/02MWAaffLxlfxAUY7c5dvx?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80',
    genre: 'Coke Studio / Urdu'
  },
  {
    id: 'urdu_coke_studio',
    title: 'Urdu & Coke Studio Hits',
    subtitle: 'Playlist • Pasoori, Kahani Suno, Atif Aslam, Rahat Fateh Ali Khan',
    type: 'playlist',
    spotifyId: '37i9dQZF1DXaqA7fM2R1pC',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXaqA7fM2R1pC',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXaqA7fM2R1pC?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80',
    genre: 'Urdu Hits'
  },
  {
    id: 'punjabi_101',
    title: 'Punjabi 101 Hits',
    subtitle: 'Playlist • Shubh, Sidhu Moose Wala, Diljit Dosanjh, Talvinder',
    type: 'playlist',
    spotifyId: '37i9dQZF1DX4sWSp22A2Bf',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX4sWSp22A2Bf',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSp22A2Bf?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=300&auto=format&fit=crop&q=80',
    genre: 'Punjabi'
  },
  {
    id: 'bollywood_butter',
    title: 'Bollywood Butter (Hindi Hits)',
    subtitle: 'Playlist • Arijit Singh, Pritam, Neha Kakkar & Romantic Melodies',
    type: 'playlist',
    spotifyId: '37i9dQZF1DX0X3933Fu3R2',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX0X3933Fu3R2',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX0X3933Fu3R2?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80',
    genre: 'Bollywood'
  },
  {
    id: 'shubh_hits',
    title: 'Shubh - Punjabi Essentials',
    subtitle: 'Artist • Baller, Cheques, Elevated, No Love, King Shit',
    type: 'playlist',
    spotifyId: '37i9dQZF1DX5c2C1feE8L4',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX5c2C1feE8L4',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX5c2C1feE8L4?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80',
    genre: 'Punjabi'
  },
  {
    id: 'lofi_beats',
    title: 'Lofi Beats & Relax',
    subtitle: 'Playlist • Chill Beats for Coding, Study & Focus',
    type: 'playlist',
    spotifyId: '37i9dQZF1DX8U2C1feE8L4',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX8U2C1feE8L4',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8U2C1feE8L4?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80',
    genre: 'Lofi'
  },
  {
    id: 'deep_focus',
    title: 'Deep Focus & Ambient Coding',
    subtitle: 'Playlist • Calm electronic music for intense work sessions',
    type: 'playlist',
    spotifyId: '37i9dQZF1DX50YOOfY6qP1',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX50YOOfY6qP1',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX50YOOfY6qP1?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80',
    genre: 'Focus'
  },
  {
    id: 'top_hits',
    title: 'Today\'s Top Hits (Worldwide)',
    subtitle: 'Playlist • Dua Lipa, Olivia Rodrigo, The Weeknd & Global Stars',
    type: 'playlist',
    spotifyId: '37i9dQZF1DXcBWIGoYBM5M',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&auto=format&fit=crop&q=80',
    genre: 'Pop'
  },
  {
    id: 'comali_paisa_note',
    title: 'Paisa Note - Comali',
    subtitle: 'Hiphop Tamizha • Comali Tamil Soundtrack',
    type: 'track',
    spotifyId: '37i9dQZF1DXqV98L2a55S0',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXqV98L2a55S0',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXqV98L2a55S0?utm_source=generator&theme=0',
    art: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&auto=format&fit=crop&q=80',
    genre: 'Tamil / South'
  }
];

export async function searchRealSpotifyTracks(query: string): Promise<SpotifySearchResultItem[]> {
  if (!query || !query.trim()) return SPOTIFY_CATALOG;
  
  try {
    const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query.trim())}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.tracks) && data.tracks.length > 0) {
        return data.tracks.map((t: any) => ({
          id: t.id || `track_${Math.random()}`,
          title: t.title || query,
          subtitle: t.artist ? `${t.artist} • ${t.album || 'Spotify'}` : 'Spotify Audio',
          type: t.type || 'track',
          spotifyId: t.spotifyId || t.id,
          url: t.url || `https://open.spotify.com/search/${encodeURIComponent(query)}`,
          embedUrl: t.embedUrl || `https://open.spotify.com/embed/track/${t.spotifyId}?utm_source=generator&theme=0`,
          art: t.art || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80',
          previewUrl: t.previewUrl
        }));
      }
    }
  } catch (e) {
    console.warn("Spotify real search error, using local catalog match", e);
  }

  return searchSpotifyCatalog(query);
}

export function searchSpotifyCatalog(query: string): SpotifySearchResultItem[] {
  if (!query || !query.trim()) return SPOTIFY_CATALOG;
  const lower = query.toLowerCase().trim();
  
  const matched = SPOTIFY_CATALOG.filter(item => 
    item.title.toLowerCase().includes(lower) || 
    item.subtitle.toLowerCase().includes(lower) ||
    item.type.toLowerCase().includes(lower) ||
    (item.genre && item.genre.toLowerCase().includes(lower)) ||
    (lower.includes('night') && item.id === 'night_changes') ||
    (lower.includes('starboy') && item.id === 'starboy') ||
    (lower.includes('pasoori') && item.id === 'pasoori') ||
    (lower.includes('comali') && item.id === 'comali_paisa_note') ||
    (lower.includes('urdu') && item.id === 'urdu_coke_studio') ||
    (lower.includes('punjabi') && (item.id === 'punjabi_101' || item.id === 'shubh_hits')) ||
    (lower.includes('shubh') && item.id === 'shubh_hits') ||
    (lower.includes('talvinder') && item.id === 'punjabi_101') ||
    (lower.includes('hindi') && item.id === 'bollywood_butter') ||
    (lower.includes('arijit') && item.id === 'bollywood_butter') ||
    (lower.includes('lofi') && item.id === 'lofi_beats') ||
    (lower.includes('focus') && item.id === 'deep_focus')
  );

  if (matched.length > 0) return matched;

  // If not directly in pre-curated catalog, return a clean, valid Spotify playlist/search result item
  const cleanTitle = query.trim();
  let fallbackPlaylist = '37i9dQZF1DXcBWIGoYBM5M'; // Top Hits default
  let genreName = 'Pop';

  if (lower.match(/urdu|ghazal|pakistan|coke|pashto|atif|rahat/)) {
    fallbackPlaylist = '37i9dQZF1DXaqA7fM2R1pC';
    genreName = 'Urdu / Pakistani Hits';
  } else if (lower.match(/punjabi|bhangra|shubh|sidhu|diljit|talvinder|ap dhillon|karan aujla/)) {
    fallbackPlaylist = '37i9dQZF1DX4sWSp22A2Bf';
    genreName = 'Punjabi Hits';
  } else if (lower.match(/comali|tamil|telugu|south|kollywood|paisa|anirudh/)) {
    fallbackPlaylist = '37i9dQZF1DXqV98L2a55S0';
    genreName = 'South Hits';
  } else if (lower.match(/hindi|bollywood|arijit|shreya|romantic|pritam|sonu nigam/)) {
    fallbackPlaylist = '37i9dQZF1DX0X3933Fu3R2';
    genreName = 'Bollywood Hits';
  } else if (lower.match(/lofi|chill|study|sleep|focus|ambient|instrumental/)) {
    fallbackPlaylist = '37i9dQZF1DX8U2C1feE8L4';
    genreName = 'Lofi Beats';
  }

  return [
    {
      id: `search_${cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      title: cleanTitle,
      subtitle: `Spotify Music • ${genreName}`,
      type: 'playlist',
      spotifyId: fallbackPlaylist,
      url: `https://open.spotify.com/search/${encodeURIComponent(cleanTitle)}`,
      embedUrl: `https://open.spotify.com/embed/playlist/${fallbackPlaylist}?utm_source=generator&theme=0`,
      art: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80',
      genre: genreName
    }
  ];
}

/**
 * Parses any Spotify URL, Spotify URI, channel link, artist name, track link, or ID.
 */
export function parseSpotifyInput(input: string): ParsedSpotifyResult {
  if (!input || !input.trim()) {
    return {
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8U2C1feE8L4?utm_source=generator&theme=0',
      webUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX8U2C1feE8L4',
      type: 'playlist',
      id: '37i9dQZF1DX8U2C1feE8L4',
      displayTitle: 'Lofi Beats'
    };
  }

  const str = input.trim();

  // 1. Spotify URI format: spotify:artist:ID, spotify:track:ID, spotify:playlist:ID, spotify:album:ID, etc.
  const uriMatch = str.match(/spotify:(artist|track|playlist|album|show|episode):([a-zA-Z0-9]+)/i);
  if (uriMatch) {
    const type = uriMatch[1].toLowerCase() as ParsedSpotifyResult['type'];
    const id = uriMatch[2];
    return {
      embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
      webUrl: `https://open.spotify.com/${type}/${id}`,
      type,
      id
    };
  }

  // 2. Share links or Web URLs with type and 15-35 char Spotify ID (handling query params like ?si=...)
  const webMatch = str.match(/(?:open\.spotify\.com\/(?:embed\/|(?:intl-[a-z]{2}\/))?|(?:^|\/))(artist|track|playlist|album|show|episode)\/([a-zA-Z0-9]{15,35})/i);
  if (webMatch) {
    const type = webMatch[1].toLowerCase() as ParsedSpotifyResult['type'];
    const id = webMatch[2];
    return {
      embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
      webUrl: `https://open.spotify.com/${type}/${id}`,
      type,
      id
    };
  }

  // 3. Any type/id regex fallback
  const typeIdMatch = str.match(/(artist|track|playlist|album|show|episode)[\/:=]([a-zA-Z0-9]{15,35})/i);
  if (typeIdMatch) {
    const type = typeIdMatch[1].toLowerCase() as ParsedSpotifyResult['type'];
    const id = typeIdMatch[2];
    return {
      embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
      webUrl: `https://open.spotify.com/${type}/${id}`,
      type,
      id
    };
  }

  // 4. Raw Spotify 22-char Base62 ID string
  if (/^[a-zA-Z0-9]{22}$/.test(str)) {
    return {
      embedUrl: `https://open.spotify.com/embed/playlist/${str}?utm_source=generator&theme=0`,
      webUrl: `https://open.spotify.com/playlist/${str}`,
      type: 'playlist',
      id: str
    };
  }

  // 5. Catalog Search Match by string name
  const catalogMatches = searchSpotifyCatalog(str);
  if (catalogMatches.length > 0) {
    const matched = catalogMatches[0];
    return {
      embedUrl: matched.embedUrl,
      webUrl: matched.url,
      type: matched.type,
      id: matched.spotifyId,
      displayTitle: matched.title
    };
  }

  // 6. Generic search query fallback (Guaranteed valid Spotify embed)
  return {
    embedUrl: `https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0`,
    webUrl: `https://open.spotify.com/search/${encodeURIComponent(str)}`,
    type: 'playlist',
    id: '37i9dQZF1DXcBWIGoYBM5M',
    displayTitle: str
  };
}

/**
 * Ensures any link string starts with https:// so clicking it won't lead to a broken relative route.
 */
export function sanitizeWebUrl(url: string): string {
  if (!url) return 'https://open.spotify.com';
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('spotify:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 3) {
      return `https://open.spotify.com/${parts[1]}/${parts[2]}`;
    }
  }
  if (trimmed.includes('spotify.com')) {
    return `https://${trimmed.replace(/^https?:\/\//, '')}`;
  }
  return `https://open.spotify.com/search/${encodeURIComponent(trimmed)}`;
}
