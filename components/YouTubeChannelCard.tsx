import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  CheckCircle2, 
  AlertCircle, 
  LogOut, 
  RefreshCw, 
  ExternalLink, 
  Users, 
  Video, 
  Eye,
  KeyRound,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { YouTubeChannel } from '../types';
import { Button } from './Button';

interface YouTubeChannelCardProps {
  channel: YouTubeChannel | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

export const YouTubeChannelCard: React.FC<YouTubeChannelCardProps> = ({
  channel,
  isAuthenticated,
  isLoading,
  onConnect,
  onDisconnect,
  onRefresh,
  onOpenSettings
}) => {
  const [isHovered, setIsHovered] = useState(false);

  if (!isAuthenticated || !channel) {
    return (
      <div className="bg-slate-900/60 backdrop-blur-xl border border-red-500/20 rounded-3xl p-6 relative overflow-hidden shadow-2xl">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-red-600/10 blur-3xl rounded-full pointer-events-none"></div>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5 text-left w-full md:w-auto">
            <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/30 flex items-center justify-center shrink-0 text-red-500">
              <YouTubeIcon size={32} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white uppercase tracking-tight">YouTube Channel Integration</h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-slate-800 text-slate-400 border border-slate-700 uppercase">
                  Disconnected
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-md">
                Connect your YouTube channel with Google OAuth to enable 1-click video publishing, AI metadata tagging, and automated scheduling.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <Button
              onClick={onOpenSettings}
              variant="secondary"
              className="px-4 py-3 rounded-2xl text-xs font-bold border border-white/10"
            >
              <KeyRound size={14} className="mr-2" />
              OAuth Config
            </Button>
            <Button
              onClick={onConnect}
              isLoading={isLoading}
              className="px-6 py-3 rounded-2xl text-xs font-black bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/20"
            >
              <YouTubeIcon size={16} className="mr-2 fill-white" />
              Sign in with Google
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-900/70 backdrop-blur-2xl border border-red-500/30 rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-2xl"
    >
      {/* Background Red Accent */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-red-600/10 blur-[100px] rounded-full pointer-events-none"></div>

      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
        {/* Left: Avatar & Channel Details */}
        <div className="flex items-center gap-5">
          <div className="relative">
            <img 
              src={channel.avatarUrl} 
              alt={channel.title}
              className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover border-2 border-red-500 shadow-xl"
              referrerPolicy="no-referrer"
            />
            <div className="absolute -bottom-1 -right-1 bg-red-600 text-white p-1 rounded-full border-2 border-slate-900 shadow">
              <YouTubeIcon size={12} className="fill-current" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-xl font-[1000] text-white tracking-tight flex items-center gap-2">
                {channel.title}
                <ShieldCheck size={18} className="text-emerald-400" />
              </h3>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                ACTIVE PIPELINE
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-400 flex items-center gap-2">
              <span className="text-yellow-400 font-mono">{channel.customUrl || channel.id}</span>
              <a 
                href={`https://youtube.com/channel/${channel.id}`} 
                target="_blank" 
                rel="noreferrer"
                className="text-slate-500 hover:text-white transition-colors"
                title="View Channel on YouTube"
              >
                <ExternalLink size={12} />
              </a>
            </p>

            <p className="text-[10px] text-slate-500 font-medium">
              Connected via Google OAuth 2.0 • Token auto-renewed
            </p>
          </div>
        </div>

        {/* Middle: Channel Statistics */}
        <div className="grid grid-cols-3 gap-3 md:gap-4 w-full lg:w-auto bg-black/40 p-3 rounded-2xl border border-white/5">
          <div className="text-center px-3 py-1.5">
            <div className="flex items-center justify-center gap-1 text-slate-400 text-[10px] uppercase font-bold tracking-wider mb-0.5">
              <Users size={11} className="text-yellow-400" />
              <span>Subscribers</span>
            </div>
            <div className="text-base md:text-lg font-black text-white font-mono">{channel.subscriberCount || '0'}</div>
          </div>

          <div className="text-center px-3 py-1.5 border-x border-white/5">
            <div className="flex items-center justify-center gap-1 text-slate-400 text-[10px] uppercase font-bold tracking-wider mb-0.5">
              <Video size={11} className="text-red-400" />
              <span>Videos</span>
            </div>
            <div className="text-base md:text-lg font-black text-white font-mono">{channel.videoCount || '0'}</div>
          </div>

          <div className="text-center px-3 py-1.5">
            <div className="flex items-center justify-center gap-1 text-slate-400 text-[10px] uppercase font-bold tracking-wider mb-0.5">
              <Eye size={11} className="text-blue-400" />
              <span>Total Views</span>
            </div>
            <div className="text-base md:text-lg font-black text-white font-mono">{channel.viewCount || '0'}</div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 w-full lg:w-auto justify-end">
          <button
            onClick={onRefresh}
            title="Refresh channel statistics"
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all border border-white/5"
          >
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
          </button>
          
          <Button
            onClick={onOpenSettings}
            variant="secondary"
            className="px-4 py-3 rounded-2xl text-xs font-bold border border-white/10"
          >
            <KeyRound size={14} className="mr-2" />
            Settings
          </Button>

          <button
            onClick={onDisconnect}
            title="Disconnect Channel"
            className="px-4 py-3 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 transition-all border border-red-500/20 text-xs font-bold flex items-center gap-2"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Disconnect</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
};
