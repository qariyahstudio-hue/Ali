import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Layers, 
  Play, 
  Pause, 
  Trash2, 
  RotateCw, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Calendar, 
  Globe, 
  Lock, 
  EyeOff, 
  ExternalLink,
  Loader2,
  Film,
  Sparkles
} from 'lucide-react';
import { QueueItem } from '../types';
import { Button } from './Button';

interface UploadQueueViewProps {
  queue: QueueItem[];
  isProcessing: boolean;
  onStartQueue: () => void;
  onPauseQueue: () => void;
  onClearCompleted: () => void;
  onRetryItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onRetryAllFailed: () => void;
}

export const UploadQueueView: React.FC<UploadQueueViewProps> = ({
  queue,
  isProcessing,
  onStartQueue,
  onPauseQueue,
  onClearCompleted,
  onRetryItem,
  onRemoveItem,
  onRetryAllFailed,
}) => {
  const queuedCount = queue.filter(q => q.status === 'queued').length;
  const uploadingCount = queue.filter(q => q.status === 'uploading').length;
  const completedCount = queue.filter(q => q.status === 'completed').length;
  const scheduledCount = queue.filter(q => q.status === 'scheduled').length;
  const failedCount = queue.filter(q => q.status === 'failed').length;

  if (queue.length === 0) {
    return (
      <div className="bg-slate-900/40 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-12 text-center shadow-2xl">
        <div className="w-20 h-20 rounded-3xl bg-slate-800/80 border border-white/5 mx-auto flex items-center justify-center text-slate-500 mb-6">
          <Layers className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-black text-white uppercase tracking-tight mb-2">Upload Queue is Empty</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto mb-8">
          Render clips in Chimp Studio and click "Queue for YouTube" to batch publish or schedule your viral reels sequentially.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/60 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-6 md:p-10 shadow-2xl space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-white/5">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-[1000] text-white uppercase tracking-tight flex items-center gap-3">
              <Layers className="text-yellow-400" />
              Automated Upload Queue
            </h2>
            {isProcessing && (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                <Loader2 size={12} className="animate-spin" />
                PROCESSING PIPELINE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Automated sequential publishing with rate-limit protection & smart retry.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          {failedCount > 0 && (
            <Button
              onClick={onRetryAllFailed}
              variant="secondary"
              className="px-4 py-2.5 rounded-2xl text-xs font-black bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20"
            >
              <RotateCw size={14} className="mr-2" />
              Retry Failed ({failedCount})
            </Button>
          )}

          {completedCount > 0 && (
            <Button
              onClick={onClearCompleted}
              variant="secondary"
              className="px-4 py-2.5 rounded-2xl text-xs font-bold border border-white/5 text-slate-400 hover:text-white"
            >
              <Trash2 size={14} className="mr-2" />
              Clear Completed ({completedCount})
            </Button>
          )}

          {isProcessing ? (
            <Button
              onClick={onPauseQueue}
              variant="secondary"
              className="px-6 py-2.5 rounded-2xl text-xs font-black bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30"
            >
              <Pause size={14} className="mr-2" />
              Pause Queue
            </Button>
          ) : (
            <Button
              onClick={onStartQueue}
              disabled={queuedCount === 0 && failedCount === 0}
              className="px-6 py-2.5 rounded-2xl text-xs font-black bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-lg shadow-yellow-500/20"
            >
              <Play size={14} className="mr-2 fill-current" />
              Start Pipeline ({queuedCount + failedCount})
            </Button>
          )}
        </div>
      </div>

      {/* Queue Stat Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-black/40 p-3 rounded-2xl border border-white/5 text-center">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Queued</div>
          <div className="text-xl font-black text-white font-mono">{queuedCount}</div>
        </div>

        <div className="bg-black/40 p-3 rounded-2xl border border-white/5 text-center">
          <div className="text-[10px] font-bold text-yellow-400 uppercase tracking-wider mb-0.5">Uploading</div>
          <div className="text-xl font-black text-yellow-400 font-mono">{uploadingCount}</div>
        </div>

        <div className="bg-black/40 p-3 rounded-2xl border border-white/5 text-center">
          <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider mb-0.5">Published</div>
          <div className="text-xl font-black text-emerald-400 font-mono">{completedCount}</div>
        </div>

        <div className="bg-black/40 p-3 rounded-2xl border border-white/5 text-center">
          <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider mb-0.5">Scheduled</div>
          <div className="text-xl font-black text-blue-400 font-mono">{scheduledCount}</div>
        </div>

        <div className="bg-black/40 p-3 rounded-2xl border border-white/5 text-center col-span-2 sm:col-span-1">
          <div className="text-[10px] font-bold text-red-400 uppercase tracking-wider mb-0.5">Failed</div>
          <div className="text-xl font-black text-red-400 font-mono">{failedCount}</div>
        </div>
      </div>

      {/* Queue Items List */}
      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {queue.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: idx * 0.05 }}
              className={`p-5 rounded-3xl border transition-all ${
                item.status === 'uploading'
                  ? 'bg-yellow-500/5 border-yellow-500/40 shadow-xl shadow-yellow-500/5'
                  : item.status === 'completed' || item.status === 'scheduled'
                  ? 'bg-emerald-500/5 border-emerald-500/20'
                  : item.status === 'failed'
                  ? 'bg-red-500/5 border-red-500/30'
                  : 'bg-black/30 border-white/5'
              }`}
            >
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                {/* Left info */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 text-slate-400">
                    <Film size={20} className={item.status === 'uploading' ? 'text-yellow-400 animate-pulse' : ''} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h4 className="text-sm font-bold text-white truncate max-w-md">
                        {item.metadata.title}
                      </h4>

                      {/* Visibility Pill */}
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black bg-slate-800 text-slate-300 border border-white/5 uppercase">
                        {item.visibility === 'public' && <Globe size={10} className="text-emerald-400" />}
                        {item.visibility === 'unlisted' && <EyeOff size={10} className="text-blue-400" />}
                        {item.visibility === 'private' && <Lock size={10} className="text-yellow-400" />}
                        {item.visibility}
                      </span>

                      {/* Scheduled Pill */}
                      {item.schedule?.isScheduled && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          <Calendar size={10} />
                          {item.schedule.publishDate} @ {item.schedule.publishTime}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 truncate">
                      Hook: "{item.hook}" • {item.metadata.tags.slice(0, 3).map(t => `#${t}`).join(' ')}
                    </p>
                  </div>
                </div>

                {/* Right: Status & Actions */}
                <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                  {/* Status Badge */}
                  <div>
                    {item.status === 'queued' && (
                      <span className="px-3 py-1 rounded-xl text-xs font-bold bg-slate-800 text-slate-400 border border-white/5 flex items-center gap-1.5">
                        <Clock size={12} />
                        Queued
                      </span>
                    )}

                    {item.status === 'uploading' && (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-xl text-xs font-black bg-yellow-500 text-slate-950 flex items-center gap-1.5 animate-pulse">
                          <Loader2 size={12} className="animate-spin" />
                          Uploading {item.progress}%
                        </span>
                      </div>
                    )}

                    {item.status === 'completed' && (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-xl text-xs font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
                          <CheckCircle2 size={12} />
                          Published
                        </span>
                        {item.videoUrl && (
                          <a
                            href={item.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white transition-colors"
                            title="Watch on YouTube"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    )}

                    {item.status === 'scheduled' && (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-xl text-xs font-black bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1.5">
                          <Calendar size={12} />
                          Scheduled
                        </span>
                        {item.videoUrl && (
                          <a
                            href={item.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white transition-colors"
                            title="View on YouTube Studio"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    )}

                    {item.status === 'failed' && (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-xl text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/20 flex items-center gap-1.5" title={item.error}>
                          <AlertCircle size={12} />
                          Failed
                        </span>
                        <button
                          onClick={() => onRetryItem(item.id)}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white"
                          title="Retry Upload"
                        >
                          <RotateCw size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Remove Button */}
                  <button
                    onClick={() => onRemoveItem(item.id)}
                    className="p-2 rounded-xl hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors"
                    title="Remove from Queue"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Progress bar if uploading */}
              {item.status === 'uploading' && (
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span className="text-yellow-400 font-bold">{item.statusMessage || 'Transmitting to YouTube servers...'}</span>
                    <span>{item.progress}%</span>
                  </div>
                  <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden border border-white/5">
                    <motion.div
                      className="h-full bg-gradient-to-r from-yellow-500 to-amber-400 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.progress}%` }}
                      transition={{ ease: 'linear' }}
                    />
                  </div>
                </div>
              )}

              {/* Error explanation if failed */}
              {item.status === 'failed' && item.error && (
                <div className="mt-3 p-3 rounded-xl bg-red-950/40 border border-red-500/20 text-xs text-red-300 font-medium">
                  {item.error}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
