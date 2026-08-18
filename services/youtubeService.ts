import { YouTubeChannel, YouTubeMetadata, VisibilityOption, UploadSchedule, AuthTokens, OAuthSettings } from '../types';

const STORAGE_KEY_AUTH = 'chimp_youtube_auth';
const STORAGE_KEY_SETTINGS = 'chimp_youtube_settings';
const STORAGE_KEY_CHANNEL = 'chimp_youtube_channel';
const STORAGE_KEY_HISTORY = 'chimp_youtube_history';

// Active Google OAuth 2.0 Web Client ID from Google Cloud Console credentials
const DEFAULT_CLIENT_ID = '714879461793-22n4r4h36lfc59eakqiqv6r5cilmdl2o.apps.googleusercontent.com';

const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/userinfo.profile'
].join(' ');

/**
 * Load saved OAuth settings from storage
 */
export const getOAuthSettings = (): OAuthSettings => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migrate from old placeholder ID if needed
      if (!parsed.clientId || parsed.clientId.startsWith('106697075115-4mvdjkv2d17c8051283hbl6qu7koc6n7')) {
        parsed.clientId = DEFAULT_CLIENT_ID;
      }
      return parsed;
    }
  } catch (e) {
    console.error('Failed to parse oauth settings', e);
  }
  return {
    clientId: DEFAULT_CLIENT_ID,
    autoUploadOnRender: false,
    defaultVisibility: 'public',
    defaultScheduleDelayMinutes: 60,
  };
};

/**
 * Save OAuth settings
 */
export const saveOAuthSettings = (settings: Partial<OAuthSettings>): OAuthSettings => {
  const current = getOAuthSettings();
  const updated = { ...current, ...settings };
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(updated));
  return updated;
};

/**
 * Get stored auth tokens
 */
export const getStoredAuth = (): AuthTokens | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    if (saved) {
      const parsed: AuthTokens = JSON.parse(saved);
      // Check if token is still valid (with 60s buffer)
      if (parsed.expiresAt && parsed.expiresAt > Date.now() + 60000) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to get stored auth', e);
  }
  return null;
};

/**
 * Save auth tokens
 */
export const saveAuthTokens = (tokens: AuthTokens) => {
  localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(tokens));
};

/**
 * Get cached channel info
 */
export const getCachedChannel = (): YouTubeChannel | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CHANNEL);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to read cached channel', e);
  }
  return null;
};

/**
 * Save channel info
 */
export const saveChannelInfo = (channel: YouTubeChannel | null) => {
  if (!channel) {
    localStorage.removeItem(STORAGE_KEY_CHANNEL);
  } else {
    localStorage.setItem(STORAGE_KEY_CHANNEL, JSON.stringify(channel));
  }
};

/**
 * Sign out and clear stored session
 */
export const disconnectYouTube = () => {
  localStorage.removeItem(STORAGE_KEY_AUTH);
  localStorage.removeItem(STORAGE_KEY_CHANNEL);
};

/**
 * Load Google Identity Services Script dynamically if not present
 */
export const loadGoogleIdentityScript = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.oauth2) {
      return resolve();
    }

    const existingScript = document.getElementById('google-gsi-client');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve());
      existingScript.addEventListener('error', () => reject(new Error('Failed to load Google Identity script')));
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity script'));
    document.head.appendChild(script);
  });
};

/**
 * Initiate Google OAuth 2.0 Sign-In via Google Identity Services Token Client
 */
export const initiateGoogleOAuth = async (customClientId?: string): Promise<{ token: string; expiresIn: number }> => {
  await loadGoogleIdentityScript();

  const settings = getOAuthSettings();
  const clientId = (customClientId || settings.clientId || DEFAULT_CLIENT_ID).trim();

  if (!clientId) {
    throw new Error('Google OAuth Client ID is required. Please set it in Settings.');
  }

  return new Promise((resolve, reject) => {
    try {
      const google = (window as any).google;
      if (!google?.accounts?.oauth2) {
        throw new Error('Google OAuth2 SDK not loaded');
      }

      let isResolved = false;

      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: YOUTUBE_SCOPES,
        callback: (response: any) => {
          isResolved = true;
          if (response.error) {
            if (response.error === 'access_denied') {
              return reject(new Error('Google sign-in was denied or cancelled.'));
            }
            return reject(new Error(response.error_description || response.error || 'Authentication cancelled'));
          }

          const accessToken = response.access_token;
          const expiresIn = parseInt(response.expires_in || '3599', 10);
          const expiresAt = Date.now() + expiresIn * 1000;

          const tokens: AuthTokens = {
            accessToken,
            tokenType: response.token_type || 'Bearer',
            expiresAt,
            scope: response.scope,
          };

          saveAuthTokens(tokens);
          resolve({ token: accessToken, expiresIn });
        },
        error_callback: (err: any) => {
          if (isResolved) return;
          const errMsg = err?.message || err?.type || '';
          if (errMsg.toLowerCase().includes('popup') || errMsg.toLowerCase().includes('closed')) {
            reject(new Error('Google sign-in popup was closed before completing authorization.'));
          } else {
            reject(new Error(errMsg || 'OAuth popup failed'));
          }
        }
      });

      // Prompt consent / account picker
      client.requestAccessToken({ prompt: 'consent' });
    } catch (err: any) {
      reject(err);
    }
  });
};

/**
 * Manually connect using a valid Google OAuth Access Token
 */
export const connectWithManualToken = async (accessToken: string): Promise<YouTubeChannel> => {
  const cleanToken = accessToken.trim().replace(/^Bearer\s+/i, '');
  if (!cleanToken) {
    throw new Error('Access token cannot be empty.');
  }

  // Verify token by fetching channel
  const channel = await fetchYouTubeChannel(cleanToken);

  // Save token with 1-hour expiry
  const tokens: AuthTokens = {
    accessToken: cleanToken,
    tokenType: 'Bearer',
    expiresAt: Date.now() + 3600 * 1000,
    scope: YOUTUBE_SCOPES,
  };

  saveAuthTokens(tokens);
  return channel;
};

/**
 * Fetch connected YouTube channel details
 */
export const fetchYouTubeChannel = async (accessToken: string): Promise<YouTubeChannel> => {
  const url = 'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,brandingSettings&mine=true';
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      disconnectYouTube();
      throw new Error('OAuth token expired. Please re-authenticate your YouTube channel.');
    }
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `YouTube API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!data.items || data.items.length === 0) {
    throw new Error('No active YouTube channel found for this Google account.');
  }

  const item = data.items[0];
  const channel: YouTubeChannel = {
    id: item.id,
    title: item.snippet?.title || 'YouTube Creator',
    customUrl: item.snippet?.customUrl || `@${item.snippet?.title?.replace(/\s+/g, '').toLowerCase()}`,
    description: item.snippet?.description || '',
    avatarUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || 'https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?w=150',
    bannerUrl: item.brandingSettings?.image?.bannerExternalUrl,
    subscriberCount: formatCount(item.statistics?.subscriberCount),
    videoCount: formatCount(item.statistics?.videoCount),
    viewCount: formatCount(item.statistics?.viewCount),
    connectedAt: Date.now(),
  };

  saveChannelInfo(channel);
  return channel;
};

const formatCount = (count?: string | number): string => {
  if (!count) return '0';
  const num = typeof count === 'string' ? parseInt(count, 10) : count;
  if (isNaN(num)) return '0';
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toLocaleString();
};

/**
 * Upload video to YouTube using Resumable Upload protocol
 */
export const uploadVideoToYouTube = async (
  videoBlob: Blob,
  metadata: YouTubeMetadata,
  visibility: VisibilityOption,
  schedule?: UploadSchedule,
  accessToken?: string,
  onProgress?: (percent: number, message: string) => void
): Promise<{ videoId: string; videoUrl: string; status: 'published' | 'scheduled' }> => {
  const token = accessToken || getStoredAuth()?.accessToken;
  if (!token) {
    throw new Error('Not authenticated. Please connect your YouTube channel first.');
  }

  onProgress?.(5, 'Initializing Resumable Session with YouTube...');

  // Format tags
  const tags = Array.isArray(metadata.tags) ? metadata.tags.slice(0, 30) : [];
  
  // Format Scheduled publish date if scheduled
  let publishAtIso: string | undefined = undefined;
  const isScheduled = !!schedule?.isScheduled && !!schedule?.publishDate && !!schedule?.publishTime;
  
  if (isScheduled) {
    const combinedString = `${schedule.publishDate}T${schedule.publishTime}:00`;
    const scheduleDate = new Date(combinedString);
    if (!isNaN(scheduleDate.getTime())) {
      publishAtIso = scheduleDate.toISOString();
    }
  }

  // Construct Snippet & Status
  const bodyPayload = {
    snippet: {
      title: metadata.title.slice(0, 100),
      description: `${metadata.description}\n\n${metadata.hashtags.join(' ')}`.trim(),
      tags: tags,
      categoryId: metadata.categoryId || '23', // 23: Comedy, 24: Entertainment
      defaultLanguage: 'en',
    },
    status: {
      privacyStatus: isScheduled ? 'private' : visibility,
      publishAt: publishAtIso,
      selfDeclaredMadeForKids: metadata.madeForKids || false,
      embeddable: true,
    },
  };

  // Step 1: Start Resumable Upload session
  const initUrl = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
  const initResponse = await fetch(initUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': videoBlob.size.toString(),
      'X-Upload-Content-Type': videoBlob.type || 'video/webm',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!initResponse.ok) {
    if (initResponse.status === 401) {
      disconnectYouTube();
      throw new Error('OAuth token expired. Please re-connect your YouTube channel.');
    }
    const errJson = await initResponse.json().catch(() => ({}));
    throw new Error(errJson?.error?.message || `YouTube initialization failed: HTTP ${initResponse.status}`);
  }

  const uploadLocation = initResponse.headers.get('Location');
  if (!uploadLocation) {
    throw new Error('YouTube did not return a valid upload location header.');
  }

  onProgress?.(15, 'Uploading video binary stream...');

  // Step 2: Upload Binary Stream using XMLHttpRequest for fine-grained progress
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadLocation, true);
    xhr.setRequestHeader('Content-Type', videoBlob.type || 'video/webm');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        // Map progress from 15% to 90%
        const rawPercent = (event.loaded / event.total);
        const mappedPercent = Math.min(90, Math.round(15 + rawPercent * 75));
        const loadedMb = (event.loaded / (1024 * 1024)).toFixed(1);
        const totalMb = (event.total / (1024 * 1024)).toFixed(1);
        onProgress?.(mappedPercent, `Uploading: ${loadedMb} MB / ${totalMb} MB (${Math.round(rawPercent * 100)}%)`);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          const videoId = result.id;
          const videoUrl = `https://youtube.com/shorts/${videoId}`;
          onProgress?.(100, isScheduled ? 'Video successfully scheduled on YouTube!' : 'Video successfully published to YouTube!');
          
          resolve({
            videoId,
            videoUrl,
            status: isScheduled ? 'scheduled' : 'published',
          });
        } catch (e) {
          reject(new Error('Failed to parse YouTube upload response.'));
        }
      } else {
        let errMsg = `Upload failed with HTTP ${xhr.status}`;
        try {
          const errRes = JSON.parse(xhr.responseText);
          if (errRes?.error?.message) {
            errMsg = errRes.error.message;
          }
        } catch (e) {}
        reject(new Error(errMsg));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during YouTube video upload.'));
    };

    xhr.send(videoBlob);
  });
};

/**
 * Quick connection test
 */
export const testYouTubeConnection = async (accessToken: string): Promise<boolean> => {
  try {
    const channel = await fetchYouTubeChannel(accessToken);
    return !!channel.id;
  } catch (e) {
    return false;
  }
};
