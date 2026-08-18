import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Zap, 
  Download, 
  Languages, 
  Clock, 
  PlayCircle, 
  Layers, 
  History, 
  Settings, 
  Film,
  Send,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  KeyRound
} from 'lucide-react';
import { YouTubeIcon } from './components/YouTubeIcon';
import { 
  Language, 
  Duration, 
  TrackData, 
  YouTubeChannel, 
  YouTubeMetadata, 
  VisibilityOption, 
  UploadSchedule, 
  QueueItem, 
  UploadHistoryItem, 
  OAuthSettings 
} from './types';
import { generateScripts, generateYouTubeMetadata } from './services/geminiService';
import { getActiveApiKey, getApiKeys } from './services/apiKeyService';
import { 
  initiateGoogleOAuth, 
  fetchYouTubeChannel, 
  getStoredAuth, 
  getCachedChannel, 
  disconnectYouTube, 
  uploadVideoToYouTube,
  getOAuthSettings
} from './services/youtubeService';
import { Button } from './components/Button';
import { TrackCard } from './components/TrackCard';
import { YouTubeChannelCard } from './components/YouTubeChannelCard';
import { YouTubeMetadataModal } from './components/YouTubeMetadataModal';
import { UploadQueueView } from './components/UploadQueueView';
import { UploadHistoryView } from './components/UploadHistoryView';
import { SettingsModal } from './components/SettingsModal';
import { DURATIONS } from './constants';

const STORAGE_KEY_QUEUE = 'chimp_youtube_queue';
const STORAGE_KEY_HISTORY = 'chimp_youtube_history';

type ActiveTab = 'studio' | 'youtube' | 'queue' | 'history';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [language, setLanguage] = useState<Language>('english');
  const [duration, setDuration] = useState<Duration>('15s');
  const [videoCount, setVideoCount] = useState<number>(6);
  const [tracks, setTracks] = useState<TrackData[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [autoProductionMode, setAutoProductionMode] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  // YouTube Automation State
  const [channel, setChannel] = useState<YouTubeChannel | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<QueueItem[]>([]);
  const [uploadHistory, setUploadHistory] = useState<UploadHistoryItem[]>([]);
  const [isQueueProcessing, setIsQueueProcessing] = useState(false);
  
  // Modals
  const [activeModalTrack, setActiveModalTrack] = useState<TrackData | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'gemini' | 'youtube'>('gemini');
  const [authNotice, setAuthNotice] = useState<{ type: 'info' | 'error' | 'warning'; message: string; actionText?: string; onAction?: () => void } | null>(null);

  const openSettings = (tab: 'gemini' | 'youtube' = 'gemini') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  // Ref to track processing loop
  const processingRef = useRef(false);

  // 1. Initial Load: Restore saved session, channel, queue, and history
  useEffect(() => {
    // Restore Queue
    try {
      const savedQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
      if (savedQueue) {
        setUploadQueue(JSON.parse(savedQueue));
      }
    } catch (e) {
      console.error('Failed to load queue', e);
    }

    // Restore History
    try {
      const savedHistory = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (savedHistory) {
        setUploadHistory(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.error('Failed to load history', e);
    }

    // Check Google OAuth session
    const auth = getStoredAuth();
    const cachedChannel = getCachedChannel();
    if (auth && cachedChannel) {
      setChannel(cachedChannel);
      setIsAuthenticated(true);
      // Silently refresh channel stats
      fetchYouTubeChannel(auth.accessToken)
        .then((freshChannel) => {
          setChannel(freshChannel);
          setIsAuthenticated(true);
        })
        .catch((err) => {
          console.warn('Auto-reconnect failed, session might need re-auth:', err);
        });
    } else if (auth) {
      fetchYouTubeChannel(auth.accessToken)
        .then((freshChannel) => {
          setChannel(freshChannel);
          setIsAuthenticated(true);
        })
        .catch((err) => {
          console.warn('Failed to fetch channel with stored token', err);
        });
    }
  }, []);

  // Save history to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(uploadHistory));
    } catch (e) {
      console.error('Failed to save history', e);
    }
  }, [uploadHistory]);

  // Handle Google OAuth Sign In
  const handleGoogleConnect = async () => {
    setIsLoadingAuth(true);
    setAuthNotice(null);
    try {
      const { token } = await initiateGoogleOAuth();
      const channelData = await fetchYouTubeChannel(token);
      setChannel(channelData);
      setIsAuthenticated(true);
      setAuthNotice({
        type: 'info',
        message: `Connected to YouTube Channel "${channelData.title}"!`,
      });
      setTimeout(() => setAuthNotice(null), 5000);
    } catch (error: any) {
      const msg: string = error?.message || 'Authentication failed';
      if (msg.includes('closed') || msg.includes('denied') || msg.includes('cancelled')) {
        setAuthNotice({
          type: 'warning',
          message: 'Google Sign-In popup was closed. Ensure your Google OAuth Client has this origin in Authorized JavaScript Origins, or connect with an Access Token.',
          actionText: 'Open Settings',
          onAction: () => setIsSettingsOpen(true),
        });
      } else {
        setAuthNotice({
          type: 'error',
          message: msg,
          actionText: 'Check OAuth Settings',
          onAction: () => setIsSettingsOpen(true),
        });
      }
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleDisconnect = () => {
    disconnectYouTube();
    setChannel(null);
    setIsAuthenticated(false);
  };

  const handleRefreshChannel = async () => {
    const auth = getStoredAuth();
    if (!auth) {
      handleGoogleConnect();
      return;
    }
    setIsLoadingAuth(true);
    try {
      const channelData = await fetchYouTubeChannel(auth.accessToken);
      setChannel(channelData);
      setIsAuthenticated(true);
    } catch (error: any) {
      alert(error.message || 'Failed to refresh channel statistics.');
    } finally {
      setIsLoadingAuth(false);
    }
  };

  // Studio Reel Generation
  const handleIgnite = async () => {
    try {
      setIsGenerating(true);
      setAutoProductionMode(false);
      
      // Revoke old URLs to save memory
      tracks.forEach(t => { 
        if (t.videoUrl) URL.revokeObjectURL(t.videoUrl); 
        if (t.sceneImageUrl) URL.revokeObjectURL(t.sceneImageUrl);
      });
      
      const generatedScripts = await generateScripts(language, duration, videoCount);
      
      setTracks(generatedScripts.map(s => ({
        ...s,
        progress: 0,
        isGeneratingVideo: false,
        youtubeUploadStatus: 'idle'
      })));
      
      // Auto-trigger the production pipeline for all tracks
      setTimeout(() => setAutoProductionMode(true), 500);
    } catch (error: any) {
      console.error(error);
      alert("System Ignition Failed. Please check your internet connection.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateTrack = (id: number, data: Partial<TrackData>) => {
    setTracks(prev => prev.map(t => t.id === id ? { ...t, ...data } : t));
  };

  const downloadAllAsZip = async () => {
    const readyTracks = tracks.filter(t => t.videoUrl);
    if (readyTracks.length === 0) return;
    
    setIsZipping(true);
    try {
      const JSZip = (window as any).JSZip;
      const zip = new JSZip();
      readyTracks.forEach((track) => {
        if (track.videoBlob) {
          const cleanHashtags = track.hashtags.replace(/#/g, '').split(' ').filter(Boolean).join('_');
          const filename = `${track.title}_${cleanHashtags}_HD.webm`;
          zip.file(filename, track.videoBlob);
        }
      });
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CHIMP_STUDIO_HD_PACK_${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Packaging failed.");
    } finally {
      setIsZipping(false);
    }
  };

  // Direct Upload Trigger from Modal
  const handleUploadNow = async (
    track: TrackData,
    metadata: YouTubeMetadata,
    visibility: VisibilityOption,
    schedule?: UploadSchedule
  ) => {
    if (!track.videoBlob) {
      alert('Video render not finished yet. Please wait for HD video assembly.');
      return;
    }

    if (!isAuthenticated) {
      await handleGoogleConnect();
      if (!getStoredAuth()) return;
    }

    // Update track state
    handleUpdateTrack(track.id, { 
      youtubeUploadStatus: 'uploading',
      youtubeMetadata: metadata,
    });

    try {
      const result = await uploadVideoToYouTube(
        track.videoBlob,
        metadata,
        visibility,
        schedule,
        undefined,
        (percent, msg) => {
          handleUpdateTrack(track.id, { statusMessage: msg });
        }
      );

      handleUpdateTrack(track.id, {
        youtubeUploadStatus: result.status,
        youtubeVideoId: result.videoId,
        statusMessage: result.status === 'scheduled' ? 'Scheduled on YouTube' : 'Published on YouTube',
      });

      // Add to upload history
      const historyItem: UploadHistoryItem = {
        id: `hist-${Date.now()}`,
        videoId: result.videoId,
        title: metadata.title,
        description: metadata.description,
        visibility,
        status: result.status,
        publishedAt: result.status === 'published' ? Date.now() : undefined,
        scheduledFor: schedule?.isScheduled ? `${schedule.publishDate} ${schedule.publishTime}` : undefined,
        tags: metadata.tags,
        channelTitle: channel?.title,
      };

      setUploadHistory(prev => [historyItem, ...prev]);
      alert(`Success! Your Short "${metadata.title}" was ${result.status === 'scheduled' ? 'scheduled' : 'published'} to YouTube!`);
    } catch (err: any) {
      console.error('Upload failed', err);
      handleUpdateTrack(track.id, {
        youtubeUploadStatus: 'error',
        error: err.message || 'YouTube Upload Failed',
      });
      alert(`Upload Error: ${err.message || 'Failed to upload video to YouTube.'}`);
    }
  };

  // Add to Queue Trigger from Modal
  const handleAddToQueue = (
    track: TrackData,
    metadata: YouTubeMetadata,
    visibility: VisibilityOption,
    schedule?: UploadSchedule
  ) => {
    if (!track.videoBlob) {
      alert('Video render not finished yet.');
      return;
    }

    const newItem: QueueItem = {
      id: `queue-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      trackId: track.id,
      title: metadata.title,
      hook: track.hook,
      videoBlob: track.videoBlob,
      metadata,
      visibility,
      schedule,
      status: 'queued',
      progress: 0,
      retryCount: 0,
      addedAt: Date.now(),
    };

    setUploadQueue(prev => [...prev, newItem]);
    handleUpdateTrack(track.id, { youtubeUploadStatus: 'queued', youtubeMetadata: metadata });
    
    // Switch to queue view to let user see
    setActiveTab('queue');
  };

  // Queue Processing Loop
  const startQueueProcessing = async () => {
    if (processingRef.current) return;
    if (!isAuthenticated) {
      await handleGoogleConnect();
      if (!getStoredAuth()) return;
    }

    processingRef.current = true;
    setIsQueueProcessing(true);

    try {
      while (processingRef.current) {
        // Find next queued or retry item
        const nextItem = uploadQueue.find(q => q.status === 'queued' || (q.status === 'failed' && q.retryCount < 3));
        if (!nextItem) break;

        // Mark item as uploading
        setUploadQueue(prev => prev.map(q => q.id === nextItem.id ? { ...q, status: 'uploading', progress: 5 } : q));

        try {
          const result = await uploadVideoToYouTube(
            nextItem.videoBlob,
            nextItem.metadata,
            nextItem.visibility,
            nextItem.schedule,
            undefined,
            (percent, msg) => {
              setUploadQueue(prev => prev.map(q => q.id === nextItem.id ? { ...q, progress: percent, statusMessage: msg } : q));
            }
          );

          // Mark completed
          setUploadQueue(prev => prev.map(q => q.id === nextItem.id ? {
            ...q,
            status: result.status === 'scheduled' ? 'scheduled' : 'completed',
            progress: 100,
            videoId: result.videoId,
            videoUrl: result.videoUrl,
            uploadedAt: Date.now()
          } : q));

          // Update source track if present
          handleUpdateTrack(nextItem.trackId, {
            youtubeUploadStatus: result.status,
            youtubeVideoId: result.videoId
          });

          // Add to History
          const histItem: UploadHistoryItem = {
            id: `hist-${Date.now()}`,
            videoId: result.videoId,
            title: nextItem.metadata.title,
            description: nextItem.metadata.description,
            visibility: nextItem.visibility,
            status: result.status,
            publishedAt: result.status === 'published' ? Date.now() : undefined,
            scheduledFor: nextItem.schedule?.isScheduled ? `${nextItem.schedule.publishDate} ${nextItem.schedule.publishTime}` : undefined,
            tags: nextItem.metadata.tags,
            channelTitle: channel?.title,
          };
          setUploadHistory(prev => [histItem, ...prev]);

          // Rate-limit breather: wait 3 seconds before next upload
          await new Promise(r => setTimeout(r, 3000));
        } catch (err: any) {
          console.error('Queue item failed:', err);
          setUploadQueue(prev => prev.map(q => q.id === nextItem.id ? {
            ...q,
            status: 'failed',
            error: err.message || 'Upload failed',
            retryCount: q.retryCount + 1
          } : q));
        }
      }
    } finally {
      processingRef.current = false;
      setIsQueueProcessing(false);
    }
  };

  const pauseQueueProcessing = () => {
    processingRef.current = false;
    setIsQueueProcessing(false);
  };

  const handleClearCompletedQueue = () => {
    setUploadQueue(prev => prev.filter(q => q.status !== 'completed' && q.status !== 'scheduled'));
  };

  const handleRetryQueueItem = (id: string) => {
    setUploadQueue(prev => prev.map(q => q.id === id ? { ...q, status: 'queued', progress: 0, error: undefined } : q));
    if (!isQueueProcessing) {
      setTimeout(() => startQueueProcessing(), 300);
    }
  };

  const handleRemoveQueueItem = (id: string) => {
    setUploadQueue(prev => prev.filter(q => q.id !== id));
  };

  const handleRetryAllFailed = () => {
    setUploadQueue(prev => prev.map(q => q.status === 'failed' ? { ...q, status: 'queued', progress: 0, error: undefined } : q));
    if (!isQueueProcessing) {
      setTimeout(() => startQueueProcessing(), 300);
    }
  };

  // Queue and history counts
  const activeQueueCount = uploadQueue.filter(q => q.status === 'queued' || q.status === 'uploading').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-10 overflow-x-hidden selection:bg-yellow-500">
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-yellow-500/5 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-red-600/5 blur-[140px] rounded-full"></div>
      </div>

      {/* Top Navbar & YouTube Channel Quick Status */}
      <header className="max-w-7xl mx-auto mb-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-white/5">
          {/* Logo */}
          <div className="flex items-center gap-4 cursor-pointer" onClick={() => setActiveTab('studio')}>
            <span className="text-4xl md:text-5xl animate-bounce">🦧</span>
            <div>
              <h1 className="text-2xl md:text-4xl font-[1000] bg-gradient-to-r from-white via-yellow-400 to-yellow-600 bg-clip-text text-transparent uppercase tracking-tighter italic">
                CHIMP STUDIO
              </h1>
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] flex items-center gap-1.5">
                <span>AI Reel Engine</span>
                <span className="text-red-500">•</span>
                <span className="text-red-400">YouTube Automation Suite</span>
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center bg-slate-900/80 backdrop-blur-xl p-1.5 rounded-2xl border border-white/5 flex-wrap justify-center">
            <button
              onClick={() => setActiveTab('studio')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeTab === 'studio'
                  ? 'bg-yellow-500 text-slate-950 shadow-lg shadow-yellow-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Film size={14} />
              Studio Engine
            </button>

            <button
              onClick={() => setActiveTab('youtube')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeTab === 'youtube'
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <YouTubeIcon size={14} className="fill-current" />
              YouTube Hub
            </button>

            <button
              onClick={() => setActiveTab('queue')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeTab === 'queue'
                  ? 'bg-yellow-500 text-slate-950 shadow-lg shadow-yellow-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers size={14} />
              Upload Queue
              {activeQueueCount > 0 && (
                <span className="px-1.5 py-0.2 bg-red-600 text-white text-[9px] font-black rounded-full">
                  {activeQueueCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History size={14} />
              History ({uploadHistory.length})
            </button>
          </div>

          {/* User / Settings Quick Trigger */}
          <div className="flex items-center gap-3">
            {/* Gemini API Key Vault Quick Indicator */}
            {(() => {
              const activeKey = getActiveApiKey();
              const allKeys = getApiKeys();
              return (
                <button
                  type="button"
                  onClick={() => openSettings('gemini')}
                  className="flex items-center gap-2 px-3.5 py-2 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/30 rounded-2xl transition-all group"
                  title="Manage Gemini API Keys & Automatic Failover"
                >
                  <KeyRound size={14} className="text-yellow-400 group-hover:scale-110 transition-transform" />
                  <div className="text-left hidden md:block">
                    <div className="text-[10px] font-black text-yellow-400 leading-none">
                      {activeKey ? activeKey.name : (allKeys.length > 0 ? `${allKeys.length} Keys` : 'API Vault')}
                    </div>
                    <div className="text-[8px] text-slate-400 font-mono">
                      {activeKey ? activeKey.projectName : 'Add Gemini Key'}
                    </div>
                  </div>
                </button>
              );
            })()}

            {isAuthenticated && channel ? (
              <div 
                onClick={() => setActiveTab('youtube')}
                className="flex items-center gap-3 bg-slate-900/60 hover:bg-slate-900 border border-red-500/30 p-2 pr-4 rounded-2xl cursor-pointer transition-all group"
              >
                <img
                  src={channel.avatarUrl}
                  alt={channel.title}
                  className="w-8 h-8 rounded-xl object-cover border border-red-500"
                  referrerPolicy="no-referrer"
                />
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-white leading-none">{channel.title}</div>
                  <div className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Live Channel
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={handleGoogleConnect}
                disabled={isLoadingAuth}
                className="px-4 py-2 bg-red-600/20 hover:bg-red-600 border border-red-500/30 text-red-300 hover:text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all"
              >
                <YouTubeIcon size={14} className="fill-current" />
                {isLoadingAuth ? 'Connecting...' : 'Connect YouTube'}
              </button>
            )}

            <button
              onClick={() => openSettings('gemini')}
              title="Open Settings"
              className="p-2.5 bg-slate-900/80 hover:bg-slate-800 border border-white/5 rounded-2xl text-slate-400 hover:text-white transition-all"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>

        {/* Global OAuth Notification Banner */}
        <AnimatePresence>
          {authNotice && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mt-4 p-4 rounded-2xl border text-xs font-medium flex items-center justify-between gap-4 ${
                authNotice.type === 'info'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : authNotice.type === 'warning'
                  ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
              }`}
            >
              <div className="flex items-center gap-3">
                {authNotice.type === 'info' ? (
                  <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle size={16} className="text-yellow-400 shrink-0" />
                )}
                <span>{authNotice.message}</span>
              </div>
              <div className="flex items-center gap-2">
                {authNotice.actionText && authNotice.onAction && (
                  <button
                    onClick={authNotice.onAction}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors shrink-0"
                  >
                    {authNotice.actionText}
                  </button>
                )}
                <button
                  onClick={() => setAuthNotice(null)}
                  className="p-1 text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Tab Views */}
      <main className="max-w-7xl mx-auto space-y-12 pb-24">
        {/* VIEW 1: STUDIO REEL ENGINE */}
        {activeTab === 'studio' && (
          <div>
            {/* Top YouTube Channel Banner if not connected */}
            {!isAuthenticated && (
              <div className="mb-10">
                <YouTubeChannelCard
                  channel={channel}
                  isAuthenticated={isAuthenticated}
                  isLoading={isLoadingAuth}
                  onConnect={handleGoogleConnect}
                  onDisconnect={handleDisconnect}
                  onRefresh={handleRefreshChannel}
                  onOpenSettings={() => openSettings('youtube')}
                />
              </div>
            )}

            {/* Studio Generator Control Panel */}
            <motion.div 
              layout
              className="max-w-4xl mx-auto bg-slate-900/40 backdrop-blur-3xl border border-white/10 rounded-[3.5rem] p-8 md:p-14 mb-16 shadow-2xl overflow-hidden relative"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-[0.4em]">
                    <Languages size={12} /> Output Language
                  </label>
                  <div className="flex bg-black/60 p-2 rounded-3xl border border-white/5">
                    <button 
                      onClick={() => setLanguage('english')} 
                      className={`flex-1 py-3.5 rounded-2xl text-xs font-black transition-all ${
                        language === 'english' ? 'bg-yellow-500 text-slate-950 shadow-lg shadow-yellow-500/20' : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      ENGLISH
                    </button>
                    <button 
                      onClick={() => setLanguage('urdu')} 
                      className={`flex-1 py-3.5 rounded-2xl text-2xl urdu-font transition-all ${
                        language === 'urdu' ? 'bg-yellow-500 text-slate-950 shadow-lg shadow-yellow-500/20' : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      اردو
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-[0.4em]">
                    <Clock size={12} /> Video Duration
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DURATIONS.map(d => (
                      <button 
                        key={d} 
                        onClick={() => setDuration(d)} 
                        className={`px-4 py-3 rounded-2xl border-2 text-[10px] font-black transition-all ${
                          duration === d ? 'border-yellow-500 text-yellow-500 bg-yellow-500/10 shadow-lg shadow-yellow-500/10' : 'border-white/5 text-slate-500 hover:border-white/10 hover:text-slate-300'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Number of Videos Selector (1 to 10) */}
              <div className="mb-10 p-6 bg-black/40 border border-white/5 rounded-3xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
                    <Film size={13} className="text-yellow-400" />
                    <span>Number of Videos to Generate</span>
                  </label>
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-400 text-xs font-black self-start sm:self-auto">
                    <span>{videoCount} {videoCount === 1 ? 'Video' : 'Videos'} Selected</span>
                  </div>
                </div>

                {/* 1-10 Pill Selector Grid */}
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setVideoCount(num)}
                      className={`h-11 rounded-2xl font-black text-xs transition-all flex flex-col items-center justify-center border-2 ${
                        videoCount === num
                          ? 'bg-yellow-500 text-slate-950 border-yellow-400 shadow-lg shadow-yellow-500/25 scale-105 z-10'
                          : 'bg-black/60 text-slate-400 border-white/5 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <span>{num}</span>
                    </button>
                  ))}
                </div>

                {/* Quick Selection Presets & Stepper */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVideoCount(Math.max(1, videoCount - 1))}
                      disabled={videoCount <= 1}
                      className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 text-white font-bold flex items-center justify-center text-sm transition-colors"
                      title="Decrease by 1"
                    >
                      -
                    </button>
                    <span className="text-xs font-mono font-bold text-white px-2">{videoCount}</span>
                    <button
                      type="button"
                      onClick={() => setVideoCount(Math.min(10, videoCount + 1))}
                      disabled={videoCount >= 10}
                      className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 text-white font-bold flex items-center justify-center text-sm transition-colors"
                      title="Increase by 1"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
                    <span className="text-slate-500 mr-1 hidden sm:inline">Presets:</span>
                    {[
                      { label: '1 Single', count: 1 },
                      { label: '3 Fast', count: 3 },
                      { label: '6 Standard', count: 6 },
                      { label: '10 Max Batch', count: 10 },
                    ].map((preset) => (
                      <button
                        key={preset.count}
                        type="button"
                        onClick={() => setVideoCount(preset.count)}
                        className={`px-3 py-1.5 rounded-xl border text-[10px] font-black transition-all ${
                          videoCount === preset.count
                            ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
                            : 'bg-white/5 text-slate-400 border-white/5 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col md:flex-row gap-6 justify-center">
                <Button 
                  onClick={handleIgnite} 
                  isLoading={isGenerating} 
                  className="flex-1 px-12 py-8 text-xl font-[1000] rounded-[2.5rem] shadow-2xl uppercase tracking-tighter hover:scale-[1.02] active:scale-95 transition-transform group"
                >
                  <Zap className="mr-3 group-hover:animate-pulse" />
                  {tracks.length > 0
                    ? `Regenerate Batch (${videoCount} ${videoCount === 1 ? 'Video' : 'Videos'})`
                    : `Ignite Reel Engine (${videoCount} ${videoCount === 1 ? 'Video' : 'Videos'})`}
                </Button>

                {tracks.length > 0 && (
                  <Button 
                    onClick={downloadAllAsZip} 
                    isLoading={isZipping} 
                    disabled={tracks.filter(t => t.videoUrl).length === 0} 
                    variant="secondary" 
                    className="flex-1 px-12 py-8 text-xl font-[1000] rounded-[2.5rem] uppercase tracking-tighter group border border-white/10"
                  >
                    <Download className="mr-3 group-hover:bounce" />
                    Download All HD (.ZIP)
                  </Button>
                )}
              </div>
            </motion.div>

            {/* Generated Reels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
              <AnimatePresence mode="popLayout">
                {tracks.length > 0 ? (
                  tracks.map((track, idx) => (
                    <motion.div
                      key={track.id}
                      initial={{ opacity: 0, scale: 0.9, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                    >
                      <TrackCard 
                        track={track} 
                        language={language} 
                        onUpdate={handleUpdateTrack}
                        onOpenYouTubeModal={(t) => setActiveModalTrack(t)}
                        autoStart={autoProductionMode}
                      />
                    </motion.div>
                  ))
                ) : !isGenerating && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="col-span-full py-40 text-center rounded-[4rem] border-4 border-dashed border-white/5 bg-white/[0.01]"
                  >
                    <span className="text-8xl block mb-6 opacity-20 animate-float">🎬</span>
                    <h2 className="text-xl font-black text-slate-800 uppercase tracking-[0.4em]">Engine Ready For Production</h2>
                    <p className="text-xs text-slate-600 mt-2">Click "Ignite Reel Engine" to generate 6 viral chimpanzee short scripts & HD video tracks.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* VIEW 2: YOUTUBE HUB DASHBOARD */}
        {activeTab === 'youtube' && (
          <div className="space-y-10">
            {/* Channel Card */}
            <YouTubeChannelCard
              channel={channel}
              isAuthenticated={isAuthenticated}
              isLoading={isLoadingAuth}
              onConnect={handleGoogleConnect}
              onDisconnect={handleDisconnect}
              onRefresh={handleRefreshChannel}
              onOpenSettings={() => openSettings('youtube')}
            />

            {/* Quick Actions & Automation Pipeline Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div 
                onClick={() => setActiveTab('studio')}
                className="bg-slate-900/60 border border-white/10 hover:border-yellow-500/40 p-6 rounded-3xl cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 text-yellow-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Film size={22} />
                </div>
                <h4 className="text-base font-black text-white uppercase tracking-tight mb-1">Create New Reels</h4>
                <p className="text-xs text-slate-400">Generate viral scripts and render 1080x1920 HD video clips with audio voiceover.</p>
              </div>

              <div 
                onClick={() => setActiveTab('queue')}
                className="bg-slate-900/60 border border-white/10 hover:border-red-500/40 p-6 rounded-3xl cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-red-600/10 text-red-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Layers size={22} />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-base font-black text-white uppercase tracking-tight">Upload Queue</h4>
                  <span className="text-xs font-mono font-bold text-yellow-400">{uploadQueue.length} items</span>
                </div>
                <p className="text-xs text-slate-400">Sequential background video uploading with automatic retry and rate-limiting.</p>
              </div>

              <div 
                onClick={() => setActiveTab('history')}
                className="bg-slate-900/60 border border-white/10 hover:border-emerald-500/40 p-6 rounded-3xl cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <History size={22} />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-base font-black text-white uppercase tracking-tight">Published Reels</h4>
                  <span className="text-xs font-mono font-bold text-emerald-400">{uploadHistory.length} total</span>
                </div>
                <p className="text-xs text-slate-400">Inspect uploaded videos, copy direct Shorts links, and manage scheduled drops.</p>
              </div>
            </div>

            {/* Recent Uploads Preview */}
            <UploadHistoryView history={uploadHistory} />
          </div>
        )}

        {/* VIEW 3: UPLOAD QUEUE */}
        {activeTab === 'queue' && (
          <UploadQueueView
            queue={uploadQueue}
            isProcessing={isQueueProcessing}
            onStartQueue={startQueueProcessing}
            onPauseQueue={pauseQueueProcessing}
            onClearCompleted={handleClearCompletedQueue}
            onRetryItem={handleRetryQueueItem}
            onRemoveItem={handleRemoveQueueItem}
            onRetryAllFailed={handleRetryAllFailed}
          />
        )}

        {/* VIEW 4: HISTORY & SCHEDULED DROPS */}
        {activeTab === 'history' && (
          <UploadHistoryView history={uploadHistory} />
        )}
      </main>

      {/* YouTube Metadata & Scheduling Modal */}
      <YouTubeMetadataModal
        isOpen={!!activeModalTrack}
        track={activeModalTrack}
        language={language}
        onClose={() => setActiveModalTrack(null)}
        onUploadNow={handleUploadNow}
        onAddToQueue={handleAddToQueue}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        channel={channel}
        initialTab={settingsTab}
        onClose={() => setIsSettingsOpen(false)}
        onChannelDisconnected={handleDisconnect}
        onChannelConnected={(ch) => {
          setChannel(ch);
          setIsAuthenticated(true);
          setAuthNotice({
            type: 'info',
            message: `Connected to YouTube Channel "${ch.title}"!`,
          });
        }}
        onSettingsUpdated={(settings) => {
          console.log('Settings updated:', settings);
        }}
      />

      <footer className="text-center py-16 border-t border-white/5 max-w-7xl mx-auto">
        <p className="text-slate-500 font-black text-[10px] uppercase tracking-[0.8em]">
          Chimp Studio Autonomous YouTube Production Engine
        </p>
      </footer>
    </div>
  );
};

export default App;
