
export type Language = 'english' | 'urdu';
export type Duration = '15s' | '30s' | '45s' | '1m' | '1m30s';

export interface ScriptData {
  id: number;
  title: string;
  hook: string;
  body: string;
  callToAction: string;
  hashtags: string;
}

export interface TrackData extends ScriptData {
  progress: number; // 0 to 100
  videoBlob?: Blob;
  videoUrl?: string;
  audioBlob?: Blob;
  audioUrl?: string;
  sceneImageBlob?: Blob;
  sceneImageUrl?: string;
  isGeneratingVideo: boolean;
  statusMessage?: string;
  error?: string;
  youtubeMetadata?: YouTubeMetadata;
  youtubeUploadStatus?: 'idle' | 'queued' | 'uploading' | 'published' | 'scheduled' | 'error';
  youtubeVideoId?: string;
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  GENERATING_SCRIPTS = 'GENERATING_SCRIPTS',
  GENERATING_MEDIA = 'GENERATING_MEDIA',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export type VisibilityOption = 'public' | 'unlisted' | 'private';

export interface YouTubeMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  categoryId: string; // '23' for Comedy, '24' for Entertainment
  madeForKids: boolean;
}

export interface UploadSchedule {
  isScheduled: boolean;
  publishDate: string; // YYYY-MM-DD
  publishTime: string; // HH:mm (24hr)
  timezone: string; // e.g., 'America/New_York'
  isoString?: string;
}

export type QueueItemStatus = 'queued' | 'uploading' | 'completed' | 'scheduled' | 'failed' | 'paused';

export interface QueueItem {
  id: string;
  trackId: number;
  title: string;
  hook: string;
  videoBlob: Blob;
  metadata: YouTubeMetadata;
  visibility: VisibilityOption;
  schedule?: UploadSchedule;
  status: QueueItemStatus;
  progress: number;
  statusMessage?: string;
  error?: string;
  videoId?: string;
  videoUrl?: string;
  addedAt: number;
  uploadedAt?: number;
  retryCount: number;
}

export interface YouTubeChannel {
  id: string;
  title: string;
  customUrl?: string;
  description?: string;
  avatarUrl: string;
  bannerUrl?: string;
  subscriberCount?: string;
  videoCount?: string;
  viewCount?: string;
  connectedAt: number;
}

export interface AuthTokens {
  accessToken: string;
  tokenType?: string;
  expiresAt: number; // timestamp in ms
  scope?: string;
}

export interface UploadHistoryItem {
  id: string;
  videoId: string;
  title: string;
  description: string;
  visibility: VisibilityOption;
  status: 'published' | 'scheduled' | 'failed';
  publishedAt?: number;
  scheduledFor?: string;
  thumbnailUrl?: string;
  tags: string[];
  channelTitle?: string;
}

export interface OAuthSettings {
  clientId: string;
  apiKey?: string;
  customRedirectUri?: string;
  autoUploadOnRender?: boolean;
  defaultVisibility?: VisibilityOption;
  defaultScheduleDelayMinutes?: number;
}

export type KeyValidationStatus = 
  | 'untested' 
  | 'valid' 
  | 'invalid' 
  | 'quota_exceeded' 
  | 'permission_denied' 
  | 'testing';

export interface GeminiApiKey {
  id: string;
  name: string;
  projectName: string;
  key: string; // Stored securely
  status: KeyValidationStatus;
  statusMessage?: string;
  isActive: boolean;
  createdAt: number;
  lastUsedAt?: number;
  successCount: number;
  failureCount: number;
  lastError?: string;
  lastTestedAt?: number;
}

export interface QuotaErrorLog {
  id: string;
  keyId: string;
  keyName: string;
  projectName: string;
  timestamp: number;
  errorType: 'quota_exceeded' | 'permission_denied' | 'invalid_key' | 'rate_limit' | 'unknown';
  message: string;
  rotatedToKeyId?: string;
  rotatedToKeyName?: string;
}

export interface ApiKeyManagerStats {
  totalKeys: number;
  validKeys: number;
  exhaustedKeys: number;
  failedKeys: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  activeKeyName?: string;
  activeProjectName?: string;
}

