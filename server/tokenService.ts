import {
  getOAuthTokens,
  saveOAuthTokens,
  updateAccessToken,
  deleteOAuthTokens,
  DecryptedOAuthTokens
} from './firestoreOAuthStore';

export interface TokenStatus {
  platform: string;
  isConnected: boolean;
  accountName?: string;
  accountId?: string;
  avatarUrl?: string;
  expiresAt?: number;
  isExpired?: boolean;
  scopes?: string[];
  lastChecked: string;
}

/**
 * Standardized Service Layer for OAuth 2.0 Token Refreshing
 * Handles automatic token decryption, expiration buffer checks, and platform-specific refresh flows
 */
export class TokenService {
  private static EXPIRY_BUFFER_MS = 5 * 60 * 1000; // 5-minute pre-expiry buffer

  /**
   * Retrieve a guaranteed-valid access token, automatically refreshing if expired
   */
  public static async getValidAccessToken(
    userId: string,
    platform: 'instagram' | 'whatsapp' | 'spotify'
  ): Promise<{ accessToken: string; accountName: string } | null> {
    const tokens = await getOAuthTokens(userId, platform);
    if (!tokens || !tokens.accessToken) {
      return null;
    }

    const now = Date.now();
    const isNearExpiry = tokens.expiresAt - now < this.EXPIRY_BUFFER_MS;

    if (!isNearExpiry) {
      return {
        accessToken: tokens.accessToken,
        accountName: tokens.accountName
      };
    }

    // Token is expired or near expiry: trigger automatic standardized refresh
    console.log(`[TokenService] Access token for ${platform} (${userId}) expired or near expiry, refreshing...`);
    try {
      const refreshedAccessToken = await this.refreshPlatformToken(userId, platform, tokens);
      return {
        accessToken: refreshedAccessToken,
        accountName: tokens.accountName
      };
    } catch (err: any) {
      console.error(`[TokenService] Auto-refresh failed for ${platform}:`, err.message);
      // If refresh failed but current token isn't strictly expired yet, return current as last resort
      if (tokens.expiresAt > now) {
        return {
          accessToken: tokens.accessToken,
          accountName: tokens.accountName
        };
      }
      return null;
    }
  }

  /**
   * Check connection status and token validity without refreshing
   */
  public static async checkTokenStatus(
    userId: string,
    platform: 'instagram' | 'whatsapp' | 'spotify'
  ): Promise<TokenStatus> {
    const tokens = await getOAuthTokens(userId, platform);
    if (!tokens || !tokens.accessToken) {
      return {
        platform,
        isConnected: false,
        lastChecked: new Date().toISOString()
      };
    }

    const isExpired = Date.now() >= tokens.expiresAt;

    return {
      platform,
      isConnected: !isExpired || Boolean(tokens.refreshToken),
      accountName: tokens.accountName,
      accountId: tokens.accountId,
      avatarUrl: tokens.avatarUrl,
      expiresAt: tokens.expiresAt,
      isExpired,
      scopes: tokens.scopes,
      lastChecked: new Date().toISOString()
    };
  }

  /**
   * Standardized platform-specific token refresh implementation
   */
  public static async refreshPlatformToken(
    userId: string,
    platform: 'instagram' | 'whatsapp' | 'spotify',
    tokens: DecryptedOAuthTokens
  ): Promise<string> {
    if (platform === 'spotify') {
      return this.refreshSpotifyToken(userId, tokens);
    } else if (platform === 'instagram') {
      return this.refreshInstagramToken(userId, tokens);
    } else if (platform === 'whatsapp') {
      return this.refreshWhatsAppToken(userId, tokens);
    } else {
      throw new Error(`Unsupported OAuth platform refresh: ${platform}`);
    }
  }

  /**
   * 1. Spotify Token Refresh Flow
   */
  private static async refreshSpotifyToken(
    userId: string,
    tokens: DecryptedOAuthTokens
  ): Promise<string> {
    const clientId = process.env.SPOTIFY_CLIENT_ID || 'little_ai_spotify_client';
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET || '';

    if (!tokens.refreshToken) {
      throw new Error('No refresh token stored for Spotify.');
    }

    const bodyParams = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: clientId
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded'
    };

    if (clientSecret) {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      headers['Authorization'] = `Basic ${basicAuth}`;
    }

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers,
      body: bodyParams.toString()
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Spotify token refresh failed: ${res.status} ${errText}`);
    }

    const data = await res.json();
    const newAccessToken = data.access_token;
    const expiresIn = data.expires_in || 3600;

    await updateAccessToken(userId, 'spotify', newAccessToken, expiresIn);
    return newAccessToken;
  }

  /**
   * 2. Instagram Long-Lived Token Refresh Flow
   */
  private static async refreshInstagramToken(
    userId: string,
    tokens: DecryptedOAuthTokens
  ): Promise<string> {
    // Official Instagram Basic Display / Graph refresh endpoint
    const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${tokens.accessToken}`;

    const res = await fetch(url);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Instagram token refresh failed: ${res.status} ${errText}`);
    }

    const data = await res.json();
    const newAccessToken = data.access_token;
    const expiresIn = data.expires_in || (60 * 24 * 3600); // 60 days default

    await updateAccessToken(userId, 'instagram', newAccessToken, expiresIn);
    return newAccessToken;
  }

  /**
   * 3. WhatsApp Business (Meta Graph API) Token Refresh Flow
   */
  private static async refreshWhatsAppToken(
    userId: string,
    tokens: DecryptedOAuthTokens
  ): Promise<string> {
    const appId = process.env.META_APP_ID || process.env.WHATSAPP_APP_ID || '';
    const appSecret = process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET || '';

    // If app credentials exist, exchange for fresh long-lived token
    if (appId && appSecret) {
      const url = `https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${tokens.accessToken}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const newAccessToken = data.access_token;
        const expiresIn = data.expires_in || (60 * 24 * 3600);
        await updateAccessToken(userId, 'whatsapp', newAccessToken, expiresIn);
        return newAccessToken;
      }
    }

    // Default: verify token health with /me debug endpoint
    const debugRes = await fetch(`https://graph.facebook.com/debug_token?input_token=${tokens.accessToken}&access_token=${tokens.accessToken}`);
    if (!debugRes.ok) {
      throw new Error('WhatsApp access token is no longer valid. Please re-authenticate.');
    }

    // Touch expiration timestamp
    await updateAccessToken(userId, 'whatsapp', tokens.accessToken, 60 * 24 * 3600);
    return tokens.accessToken;
  }

  /**
   * Revoke tokens and disconnect
   */
  public static async revokePlatformConnection(
    userId: string,
    platform: 'instagram' | 'whatsapp' | 'spotify'
  ): Promise<boolean> {
    return deleteOAuthTokens(userId, platform);
  }
}
