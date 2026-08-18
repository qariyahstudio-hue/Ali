import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Settings, 
  KeyRound, 
  ShieldCheck, 
  Copy, 
  Check, 
  ExternalLink, 
  RotateCw, 
  Sparkles,
  Info,
  LogOut,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { OAuthSettings, YouTubeChannel } from '../types';
import { getOAuthSettings, saveOAuthSettings, testYouTubeConnection, getStoredAuth, disconnectYouTube, connectWithManualToken } from '../services/youtubeService';
import { ApiKeyManager } from './ApiKeyManager';
import { Button } from './Button';

interface SettingsModalProps {
  isOpen: boolean;
  channel: YouTubeChannel | null;
  initialTab?: 'gemini' | 'youtube';
  onClose: () => void;
  onChannelDisconnected: () => void;
  onChannelConnected?: (channel: YouTubeChannel) => void;
  onSettingsUpdated: (settings: OAuthSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  channel,
  initialTab = 'gemini',
  onClose,
  onChannelDisconnected,
  onChannelConnected,
  onSettingsUpdated,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'gemini' | 'youtube'>(initialTab);
  const [clientId, setClientId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [isConnectingToken, setIsConnectingToken] = useState(false);
  const [autoUploadOnRender, setAutoUploadOnRender] = useState(false);
  const [defaultVisibility, setDefaultVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
  
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState(false);

  const devUrl = 'https://ais-dev-utxi4otneshae2j3yoygsy-106697075115.asia-east1.run.app';
  const sharedUrl = 'https://ais-pre-utxi4otneshae2j3yoygsy-106697075115.asia-east1.run.app';

  useEffect(() => {
    if (isOpen) {
      setActiveSubTab(initialTab);
      const s = getOAuthSettings();
      setClientId(s.clientId || '');
      setApiKey(s.apiKey || '');
      setAutoUploadOnRender(s.autoUploadOnRender || false);
      setDefaultVisibility(s.defaultVisibility || 'public');
      setTestResult(null);
    }
  }, [isOpen, initialTab]);

  const handleSave = () => {
    const updated = saveOAuthSettings({
      clientId: clientId.trim(),
      apiKey: apiKey.trim(),
      autoUploadOnRender,
      defaultVisibility,
    });
    onSettingsUpdated(updated);
    setSaveFeedback(true);
    setTimeout(() => setSaveFeedback(false), 2000);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const auth = getStoredAuth();
      if (!auth?.accessToken) {
        setTestResult({
          success: false,
          message: 'No active Google OAuth session. Please sign in first from the dashboard.',
        });
        return;
      }
      const success = await testYouTubeConnection(auth.accessToken);
      if (success) {
        setTestResult({
          success: true,
          message: 'Connection verified! YouTube Data API v3 upload & channel scopes are active and ready.',
        });
      } else {
        setTestResult({
          success: false,
          message: 'Could not communicate with YouTube API. Please reconnect your account.',
        });
      }
    } catch (e: any) {
      setTestResult({
        success: false,
        message: e?.message || 'Connection test failed.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleConnectManualToken = async () => {
    if (!manualToken.trim()) return;
    setIsConnectingToken(true);
    setTestResult(null);
    try {
      const ch = await connectWithManualToken(manualToken);
      onChannelConnected?.(ch);
      setTestResult({
        success: true,
        message: `Successfully connected to channel "${ch.title}" using Access Token!`,
      });
      setManualToken('');
    } catch (e: any) {
      setTestResult({
        success: false,
        message: e?.message || 'Failed to connect with provided Access Token.',
      });
    } finally {
      setIsConnectingToken(false);
    }
  };

  const handleDisconnect = () => {
    if (confirm('Are you sure you want to disconnect your YouTube Channel?')) {
      disconnectYouTube();
      onChannelDisconnected();
      onClose();
    }
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUrl(label);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 overflow-y-auto bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-slate-900 border border-white/10 rounded-[2.5rem] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl relative"
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-8 py-6 border-b border-white/5 bg-slate-950/60 gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
                <Settings className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-[1000] text-white uppercase tracking-tight flex items-center gap-2">
                  Chimp Studio Settings
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Gemini API Key Vault & YouTube Cloud Engine
                </p>
              </div>
            </div>

            {/* Sub Tabs */}
            <div className="flex items-center gap-2 bg-black/60 p-1.5 rounded-2xl border border-white/5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveSubTab('gemini')}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeSubTab === 'gemini'
                    ? 'bg-yellow-500 text-slate-950 shadow-md shadow-yellow-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles size={13} />
                Gemini API Keys
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('youtube')}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeSubTab === 'youtube'
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <YouTubeIcon className="w-3.5 h-3.5" />
                YouTube OAuth
              </button>
              <button
                onClick={onClose}
                className="p-2 ml-1 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-8 space-y-8 overflow-y-auto flex-1 custom-scrollbar">
            {/* SUB-TAB 1: GEMINI API KEY MANAGER */}
            {activeSubTab === 'gemini' && (
              <ApiKeyManager onKeyChanged={() => {}} />
            )}

            {/* SUB-TAB 2: YOUTUBE & GOOGLE OAUTH CONFIG */}
            {activeSubTab === 'youtube' && (
              <div className="space-y-8">
                {/* Google OAuth Client ID Input */}
                <div className="space-y-3">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <KeyRound size={14} className="text-yellow-400" />
                    Google OAuth 2.0 Web Client ID
                  </label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="e.g. 714879461793-22n4r4h36lfc59eakqiqv6r5cilmdl2o.apps.googleusercontent.com"
                    className="w-full px-5 py-3.5 bg-black/50 border border-white/10 rounded-2xl text-xs font-mono text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  />
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Created in the Google Cloud Console with the <strong className="text-slate-200">YouTube Data API v3</strong> enabled.
                  </p>
                </div>

                {/* Google Cloud Console Setup Helper Card */}
                <div className="bg-slate-950/70 border border-white/10 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">
                      Authorized Origins (Google Cloud Console)
                    </h4>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Add these exact domain URLs to your OAuth 2.0 Web Client's <strong className="text-white">Authorized JavaScript Origins</strong>:
                  </p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-3 bg-black/50 rounded-2xl border border-white/5">
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-bold text-yellow-400 uppercase tracking-wider block">Development URL</span>
                        <span className="text-xs font-mono text-slate-300">{devUrl}</span>
                      </div>
                      <button
                        onClick={() => handleCopy(devUrl, 'dev')}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
                        title="Copy URL"
                      >
                        {copiedUrl === 'dev' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-3 bg-black/50 rounded-2xl border border-white/5">
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-wider block">Shared Container URL</span>
                        <span className="text-xs font-mono text-slate-300">{sharedUrl}</span>
                      </div>
                      <button
                        onClick={() => handleCopy(sharedUrl, 'shared')}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
                        title="Copy URL"
                      >
                        {copiedUrl === 'shared' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">
                      Required Scopes: <code className="text-slate-400">youtube.upload, youtube.readonly, youtube</code>
                    </span>
                    <a
                      href="https://console.cloud.google.com/apis/credentials"
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-yellow-400 hover:underline inline-flex items-center gap-1"
                    >
                      Open Google Cloud Console <ExternalLink size={12} />
                    </a>
                  </div>
                </div>

                {/* Manual OAuth Access Token Fallback Option */}
                <div className="bg-slate-950/70 border border-white/10 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <KeyRound className="w-5 h-5 text-yellow-400 shrink-0" />
                      <div>
                        <h4 className="text-xs font-black text-white uppercase tracking-wider">
                          Quick Connect with Access Token (Alternative)
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          If your browser restricts popup windows inside iframes, paste a Google OAuth Access Token here.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="password"
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      placeholder="Paste Bearer Access Token (ya29....)"
                      className="flex-1 px-4 py-3 bg-black/50 border border-white/10 rounded-2xl text-xs font-mono text-white focus:outline-none focus:border-yellow-500 transition-colors"
                    />
                    <Button
                      onClick={handleConnectManualToken}
                      isLoading={isConnectingToken}
                      disabled={!manualToken.trim()}
                      className="px-6 py-3 rounded-2xl text-xs font-black bg-yellow-500 text-slate-950 hover:bg-yellow-400 shrink-0 shadow-lg shadow-yellow-500/20"
                    >
                      Connect Token
                    </Button>
                  </div>
                </div>

                {/* Test Connection & Test Upload */}
                <div className="bg-black/40 border border-white/5 rounded-3xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <RotateCw size={14} className="text-yellow-400" />
                        Diagnostics & Test Upload
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Verify that your OAuth token and YouTube Data API v3 write privileges are active.
                      </p>
                    </div>

                    <Button
                      onClick={handleTestConnection}
                      isLoading={isTesting}
                      variant="secondary"
                      className="px-5 py-2.5 rounded-2xl text-xs font-black bg-slate-800 hover:bg-slate-700 text-white border border-white/10 shrink-0"
                    >
                      <RotateCw size={14} className="mr-2" />
                      Test API Connection
                    </Button>
                  </div>

                  {testResult && (
                    <div className={`p-4 rounded-2xl text-xs font-medium flex items-center gap-3 ${
                      testResult.success ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border border-red-500/20 text-red-300'
                    }`}>
                      {testResult.success ? <CheckCircle2 size={16} className="text-emerald-400 shrink-0" /> : <AlertCircle size={16} className="text-red-400 shrink-0" />}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>

                {/* Connected Channel Session Controls */}
                {channel && (
                  <div className="bg-red-950/20 border border-red-500/20 rounded-3xl p-6 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={channel.avatarUrl}
                        alt={channel.title}
                        className="w-12 h-12 rounded-xl object-cover border border-red-500/40"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <h5 className="text-sm font-bold text-white">{channel.title}</h5>
                        <p className="text-xs text-slate-400">{channel.customUrl || channel.id}</p>
                      </div>
                    </div>

                    <button
                      onClick={handleDisconnect}
                      className="px-4 py-2.5 bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-2"
                    >
                      <LogOut size={14} />
                      Disconnect Channel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-8 py-6 bg-slate-950 border-t border-white/5 flex items-center justify-between">
            <Button
              onClick={onClose}
              variant="secondary"
              className="px-6 py-3 rounded-2xl text-xs font-bold"
            >
              Close
            </Button>

            {activeSubTab === 'youtube' && (
              <Button
                onClick={handleSave}
                className="px-8 py-3 rounded-2xl text-xs font-black bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-xl shadow-yellow-500/20"
              >
                {saveFeedback ? (
                  <>
                    <Check size={14} className="mr-2" />
                    Saved!
                  </>
                ) : (
                  'Save Settings'
                )}
              </Button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
