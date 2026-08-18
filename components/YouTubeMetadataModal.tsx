import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Sparkles, 
  Upload, 
  Calendar, 
  Clock, 
  Globe, 
  Lock, 
  EyeOff, 
  Plus, 
  Trash2, 
  Layers, 
  Film,
  Tag,
  Hash,
  AlertTriangle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { TrackData, YouTubeMetadata, VisibilityOption, UploadSchedule, Language } from '../types';
import { generateYouTubeMetadata } from '../services/geminiService';
import { Button } from './Button';

interface YouTubeMetadataModalProps {
  isOpen: boolean;
  track: TrackData | null;
  language: Language;
  onClose: () => void;
  onUploadNow: (track: TrackData, metadata: YouTubeMetadata, visibility: VisibilityOption, schedule?: UploadSchedule) => void;
  onAddToQueue: (track: TrackData, metadata: YouTubeMetadata, visibility: VisibilityOption, schedule?: UploadSchedule) => void;
}

const COMMON_TIMEZONES = [
  { label: 'Local Device Timezone', value: Intl.DateTimeFormat().resolvedOptions().timeZone },
  { label: 'US Eastern Time (New York)', value: 'America/New_York' },
  { label: 'US Central Time (Chicago)', value: 'America/Chicago' },
  { label: 'US Mountain Time (Denver)', value: 'America/Denver' },
  { label: 'US Pacific Time (Los Angeles)', value: 'America/Los_Angeles' },
  { label: 'UTC (Coordinated Universal Time)', value: 'UTC' },
  { label: 'UK (London - GMT/BST)', value: 'Europe/London' },
  { label: 'Central European Time (Paris/Berlin)', value: 'Europe/Paris' },
  { label: 'Dubai / UAE (GST)', value: 'Asia/Dubai' },
  { label: 'Pakistan Standard Time (PKT)', value: 'Asia/Karachi' },
  { label: 'India Standard Time (IST)', value: 'Asia/Kolkata' },
  { label: 'Singapore / Malaysia (SGT)', value: 'Asia/Singapore' },
  { label: 'Japan / Tokyo (JST)', value: 'Asia/Tokyo' },
  { label: 'Australia Eastern (Sydney)', value: 'Australia/Sydney' },
];

export const YouTubeMetadataModal: React.FC<YouTubeMetadataModalProps> = ({
  isOpen,
  track,
  language,
  onClose,
  onUploadNow,
  onAddToQueue,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [newHashtagInput, setNewHashtagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [categoryId, setCategoryId] = useState('23'); // 23 = Comedy
  const [madeForKids, setMadeForKids] = useState(false);
  
  // Visibility & Scheduling
  const [visibility, setVisibility] = useState<VisibilityOption>('public');
  const [isScheduled, setIsScheduled] = useState(false);
  const [publishDate, setPublishDate] = useState('');
  const [publishTime, setPublishTime] = useState('18:00');
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  const [isGeneratingMetadata, setIsGeneratingMetadata] = useState(false);

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen && track) {
      // Default date to tomorrow if scheduling
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];
      setPublishDate(tomorrowStr);

      if (track.youtubeMetadata) {
        setTitle(track.youtubeMetadata.title);
        setDescription(track.youtubeMetadata.description);
        setHashtags(track.youtubeMetadata.hashtags || []);
        setTags(track.youtubeMetadata.tags || []);
        setCategoryId(track.youtubeMetadata.categoryId || '23');
        setMadeForKids(track.youtubeMetadata.madeForKids || false);
      } else {
        // Auto generate initial metadata with AI
        handleGenerateAIMetadata();
      }
    }
  }, [isOpen, track]);

  const handleGenerateAIMetadata = async () => {
    if (!track) return;
    setIsGeneratingMetadata(true);
    try {
      const generated = await generateYouTubeMetadata(track, language);
      setTitle(generated.title);
      setDescription(generated.description);
      setHashtags(generated.hashtags);
      setTags(generated.tags);
      setCategoryId(generated.categoryId);
      setMadeForKids(generated.madeForKids);
    } catch (err) {
      console.error('Failed to generate metadata:', err);
    } finally {
      setIsGeneratingMetadata(false);
    }
  };

  const handleAddHashtag = () => {
    const formatted = newHashtagInput.trim().replace(/^#/, '');
    if (formatted && !hashtags.includes(`#${formatted}`)) {
      setHashtags([...hashtags, `#${formatted}`]);
      setNewHashtagInput('');
    }
  };

  const handleRemoveHashtag = (tagToRemove: string) => {
    setHashtags(hashtags.filter(h => h !== tagToRemove));
  };

  const handleAddTag = () => {
    const formatted = newTagInput.trim();
    if (formatted && !tags.includes(formatted)) {
      setTags([...tags, formatted]);
      setNewTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const buildCurrentMetadata = (): YouTubeMetadata => ({
    title: title.trim() || `${track?.hook || 'Chimp Video'} 🦧 #Shorts`,
    description: description.trim(),
    hashtags,
    tags,
    categoryId,
    madeForKids,
  });

  const buildCurrentSchedule = (): UploadSchedule | undefined => {
    if (!isScheduled) return undefined;
    const combinedString = `${publishDate}T${publishTime}:00`;
    const scheduleDate = new Date(combinedString);
    return {
      isScheduled: true,
      publishDate,
      publishTime,
      timezone,
      isoString: !isNaN(scheduleDate.getTime()) ? scheduleDate.toISOString() : undefined,
    };
  };

  const handleSubmitUploadNow = () => {
    if (!track) return;
    onUploadNow(track, buildCurrentMetadata(), visibility, buildCurrentSchedule());
    onClose();
  };

  const handleSubmitAddToQueue = () => {
    if (!track) return;
    onAddToQueue(track, buildCurrentMetadata(), visibility, buildCurrentSchedule());
    onClose();
  };

  if (!isOpen || !track) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 overflow-y-auto bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-slate-900 border border-white/10 rounded-[2.5rem] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl relative"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-white/5 bg-slate-950/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500">
                <YouTubeIcon size={24} />
              </div>
              <div>
                <h2 className="text-xl font-[1000] text-white uppercase tracking-tight flex items-center gap-2">
                  YouTube Automation Studio
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  AI Metadata Optimization & Scheduling Engine
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body content with scroll */}
          <div className="p-8 space-y-8 overflow-y-auto flex-1 custom-scrollbar">
            {/* Top Toolbar: AI Metadata Generator */}
            <div className="bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-red-500/10 border border-yellow-500/20 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-yellow-400 shrink-0 animate-pulse" />
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wide">Gemini Viral Metadata Optimizer</h4>
                  <p className="text-xs text-slate-400">Generate high-CTR YouTube Shorts title, rich description, and trending tags.</p>
                </div>
              </div>
              <Button
                onClick={handleGenerateAIMetadata}
                isLoading={isGeneratingMetadata}
                variant="secondary"
                className="px-5 py-2.5 rounded-2xl text-xs font-black bg-yellow-500 text-slate-950 hover:bg-yellow-400 border-none shadow-lg shadow-yellow-500/20 shrink-0"
              >
                <Sparkles size={14} className="mr-2" />
                Regenerate with AI
              </Button>
            </div>

            {/* Video Title */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Film size={14} className="text-yellow-400" />
                  YouTube Video Title (Shorts Optimized)
                </label>
                <span className={`text-[10px] font-mono font-bold ${title.length > 90 ? 'text-red-400' : 'text-slate-500'}`}>
                  {title.length}/100 chars
                </span>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                placeholder="e.g. POV: When the coffee kicks in 🦧⚡ #Shorts"
                className="w-full px-5 py-3.5 bg-black/50 border border-white/10 rounded-2xl text-sm font-semibold text-white focus:outline-none focus:border-yellow-500 transition-colors"
              />
            </div>

            {/* Video Description */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Layers size={14} className="text-yellow-400" />
                  Video Description & Call To Action
                </label>
                <span className="text-[10px] font-mono text-slate-500">{description.length}/5000</span>
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Engaging summary, timestamps, subscribe CTA, and links..."
                className="w-full px-5 py-3.5 bg-black/50 border border-white/10 rounded-2xl text-xs font-medium text-white focus:outline-none focus:border-yellow-500 transition-colors resize-none leading-relaxed"
              />
            </div>

            {/* Hashtags & Tags Dual Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Hashtags */}
              <div className="space-y-3 bg-black/30 p-5 rounded-3xl border border-white/5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Hash size={14} className="text-yellow-400" />
                  Viral Hashtags ({hashtags.length})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newHashtagInput}
                    onChange={(e) => setNewHashtagInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddHashtag())}
                    placeholder="#AddHashtag"
                    className="flex-1 px-4 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-yellow-500"
                  />
                  <button
                    onClick={handleAddHashtag}
                    className="px-3 py-2 bg-yellow-500 text-slate-950 rounded-xl font-bold text-xs hover:bg-yellow-400"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {hashtags.map((h) => (
                    <span
                      key={h}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 text-xs font-semibold"
                    >
                      {h}
                      <button onClick={() => handleRemoveHashtag(h)} className="hover:text-red-400">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* SEO Search Tags */}
              <div className="space-y-3 bg-black/30 p-5 rounded-3xl border border-white/5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Tag size={14} className="text-red-400" />
                  YouTube SEO Keyword Tags ({tags.length})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                    placeholder="e.g. funny monkey video"
                    className="flex-1 px-4 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-red-500"
                  />
                  <button
                    onClick={handleAddTag}
                    className="px-3 py-2 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-500"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-500/10 text-red-300 border border-red-500/20 text-xs font-semibold"
                    >
                      {t}
                      <button onClick={() => handleRemoveTag(t)} className="hover:text-white">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Visibility & Category Settings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-black/40 p-6 rounded-3xl border border-white/5">
              {/* Visibility Selector */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block">
                  Publish Visibility
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => { setVisibility('public'); }}
                    className={`py-3 px-2 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-black transition-all border ${
                      visibility === 'public'
                        ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 shadow-lg shadow-emerald-500/10'
                        : 'border-white/5 text-slate-500 hover:border-white/10 hover:text-white'
                    }`}
                  >
                    <Globe size={16} />
                    <span>Public</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setVisibility('unlisted'); }}
                    className={`py-3 px-2 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-black transition-all border ${
                      visibility === 'unlisted'
                        ? 'bg-blue-500/10 border-blue-500 text-blue-400 shadow-lg shadow-blue-500/10'
                        : 'border-white/5 text-slate-500 hover:border-white/10 hover:text-white'
                    }`}
                  >
                    <EyeOff size={16} />
                    <span>Unlisted</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setVisibility('private'); }}
                    className={`py-3 px-2 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-black transition-all border ${
                      visibility === 'private'
                        ? 'bg-yellow-500/10 border-yellow-500 text-yellow-400 shadow-lg shadow-yellow-500/10'
                        : 'border-white/5 text-slate-500 hover:border-white/10 hover:text-white'
                    }`}
                  >
                    <Lock size={16} />
                    <span>Private</span>
                  </button>
                </div>
              </div>

              {/* YouTube Category & Kids Policy */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block">
                  Category & Audience
                </label>
                <div className="space-y-2">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-2xl text-xs font-semibold text-white focus:outline-none focus:border-yellow-500"
                  >
                    <option value="23">Comedy (Recommended)</option>
                    <option value="24">Entertainment</option>
                    <option value="15">Pets & Animals</option>
                    <option value="22">People & Blogs</option>
                    <option value="20">Gaming</option>
                  </select>

                  <label className="flex items-center gap-2 px-3 py-2 bg-slate-900/50 rounded-xl border border-white/5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={madeForKids}
                      onChange={(e) => setMadeForKids(e.target.checked)}
                      className="accent-yellow-500 rounded"
                    />
                    <span className="text-xs text-slate-400">Made for Kids policy declaration</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Scheduled Publishing Section */}
            <div className="bg-black/40 p-6 rounded-3xl border border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${isScheduled ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                    <Calendar size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Scheduled Publishing</h4>
                    <p className="text-[10px] text-slate-400">Schedule automatic release via YouTube Data API v3</p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isScheduled}
                    onChange={(e) => setIsScheduled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              {isScheduled && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/5"
                >
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Date</label>
                    <input
                      type="date"
                      value={publishDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setPublishDate(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Time (24h)</label>
                    <input
                      type="time"
                      value={publishTime}
                      onChange={(e) => setPublishTime(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Target Timezone</label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                    >
                      {COMMON_TIMEZONES.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="px-8 py-6 bg-slate-950 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <Button
              onClick={onClose}
              variant="secondary"
              className="w-full sm:w-auto px-6 py-3 rounded-2xl text-xs font-bold"
            >
              Cancel
            </Button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Button
                onClick={handleSubmitAddToQueue}
                variant="secondary"
                className="flex-1 sm:flex-initial px-6 py-3 rounded-2xl text-xs font-black bg-slate-800 hover:bg-slate-700 text-white border border-white/10"
              >
                <Layers size={14} className="mr-2" />
                Add to Upload Queue
              </Button>

              <Button
                onClick={handleSubmitUploadNow}
                className="flex-1 sm:flex-initial px-8 py-3 rounded-2xl text-xs font-black bg-red-600 hover:bg-red-500 text-white shadow-xl shadow-red-600/30"
              >
                <Upload size={14} className="mr-2" />
                {isScheduled ? 'Schedule Video Now' : 'Publish Directly Now'}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
