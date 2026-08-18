import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  ExternalLink, 
  Copy, 
  Check, 
  Calendar, 
  Globe, 
  Lock, 
  EyeOff, 
  Clock, 
  Sparkles, 
  Search,
  Filter,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { UploadHistoryItem, VisibilityOption } from '../types';

interface UploadHistoryViewProps {
  history: UploadHistoryItem[];
  onClearHistory?: () => void;
}

export const UploadHistoryView: React.FC<UploadHistoryViewProps> = ({
  history,
  onClearHistory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'scheduled' | 'failed'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLink = (videoId: string) => {
    const url = `https://youtube.com/shorts/${videoId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(videoId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filtered = history.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const publishedCount = history.filter(h => h.status === 'published').length;
  const scheduledCount = history.filter(h => h.status === 'scheduled').length;

  if (history.length === 0) {
    return (
      <div className="bg-slate-900/40 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-12 text-center shadow-2xl">
        <div className="w-20 h-20 rounded-3xl bg-slate-800/80 border border-white/5 mx-auto flex items-center justify-center text-slate-500 mb-6">
          <History className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-black text-white uppercase tracking-tight mb-2">No Upload History Yet</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Videos published or scheduled through Chimp Studio will appear here with direct YouTube playback links, tags, and analytics summaries.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/60 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-6 md:p-10 shadow-2xl space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-white/5">
        <div>
          <h2 className="text-2xl font-[1000] text-white uppercase tracking-tight flex items-center gap-3">
            <History className="text-red-500" />
            Channel Publishing History & Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Tracking {publishedCount} published reels and {scheduledCount} scheduled drops.
          </p>
        </div>

        {/* Search & Status Filters */}
        <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
          <div className="relative flex-1 md:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search uploaded reels..."
              className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-2xl text-xs text-white focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex bg-black/40 p-1 rounded-2xl border border-white/5">
            {(['all', 'published', 'scheduled'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all ${
                  filterStatus === status
                    ? 'bg-red-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid of history cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {filtered.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-black/40 border border-white/5 hover:border-red-500/30 rounded-3xl p-6 flex flex-col justify-between space-y-5 transition-all group relative overflow-hidden"
            >
              <div className="space-y-3">
                {/* Status & Privacy Header */}
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase ${
                    item.status === 'published'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : item.status === 'scheduled'
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                  }`}>
                    {item.status === 'published' && <CheckCircle2 size={11} />}
                    {item.status === 'scheduled' && <Calendar size={11} />}
                    {item.status === 'failed' && <AlertCircle size={11} />}
                    {item.status}
                  </span>

                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-slate-800 text-slate-400 border border-white/5 uppercase">
                    {item.visibility === 'public' && <Globe size={10} className="text-emerald-400" />}
                    {item.visibility === 'unlisted' && <EyeOff size={10} className="text-blue-400" />}
                    {item.visibility === 'private' && <Lock size={10} className="text-yellow-400" />}
                    {item.visibility}
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
                  {item.title}
                </h3>

                {/* Description Snippet */}
                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                  {item.description}
                </p>

                {/* Tags */}
                {item.tags && item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="text-[9px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded-md border border-white/5">
                        #{tag}
                      </span>
                    ))}
                    {item.tags.length > 4 && (
                      <span className="text-[9px] font-mono text-slate-600">
                        +{item.tags.length - 4} more
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Details & Links */}
              <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                <div className="text-[10px] font-mono text-slate-500">
                  {item.publishedAt ? (
                    <span>Published {new Date(item.publishedAt).toLocaleDateString()}</span>
                  ) : item.scheduledFor ? (
                    <span className="text-blue-400 font-bold">Drop: {item.scheduledFor}</span>
                  ) : (
                    <span>Video ID: {item.videoId}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopyLink(item.videoId)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    title="Copy Shorts Link"
                  >
                    {copiedId === item.videoId ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>

                  <a
                    href={`https://youtube.com/shorts/${item.videoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all shadow-lg shadow-red-600/20"
                  >
                    <YouTubeIcon size={14} className="fill-white" />
                    <span>Watch</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
