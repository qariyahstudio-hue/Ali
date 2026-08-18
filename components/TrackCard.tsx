
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, Download, RefreshCw, CheckCircle2, AlertCircle, Loader2, Send, ExternalLink, Calendar } from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { TrackData, Language } from '../types';
import { Button } from './Button';
import { generateVoiceover, generateSceneImages, decodePcm, assembleVideo } from '../services/geminiService';

interface TrackCardProps {
  track: TrackData;
  language: Language;
  onUpdate: (id: number, data: Partial<TrackData>) => void;
  onOpenYouTubeModal?: (track: TrackData) => void;
  autoStart?: boolean;
}

export const TrackCard: React.FC<TrackCardProps> = ({ 
  track, 
  language, 
  onUpdate, 
  onOpenYouTubeModal,
  autoStart 
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<AudioBufferSourceNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const startProduction = async () => {
    try {
      onUpdate(track.id, { isGeneratingVideo: true, error: undefined, statusMessage: 'Starting...', progress: 1 });

      // 1. Voice
      onUpdate(track.id, { statusMessage: 'Synthesizing Voice...', progress: 10 });
      const audioBlob = await generateVoiceover(`${track.hook}. ${track.body}`, language);
      onUpdate(track.id, { audioBlob });

      // 2. High Quality Frames
      onUpdate(track.id, { statusMessage: 'Generating HD Frames...', progress: 25 });
      const imageBlobs = await generateSceneImages(track, 3);
      const sceneImageUrl = URL.createObjectURL(imageBlobs[0]);
      onUpdate(track.id, { sceneImageUrl, progress: 65 });

      // 3. HD Assembly
      onUpdate(track.id, { statusMessage: 'Final HD Assembly...' });
      const videoBlob = await assembleVideo(track, imageBlobs, audioBlob, (p, msg) => {
        onUpdate(track.id, { progress: 65 + (p * 0.35), statusMessage: msg });
      });
      
      const videoUrl = URL.createObjectURL(videoBlob);
      onUpdate(track.id, { 
        videoBlob, 
        videoUrl, 
        isGeneratingVideo: false,
        statusMessage: 'HD Ready',
        progress: 100
      });
    } catch (error: any) {
      onUpdate(track.id, { 
        isGeneratingVideo: false, 
        error: error.message || 'Pipeline Stalled',
        progress: 0
      });
    }
  };

  useEffect(() => {
    if (autoStart && !track.videoUrl && !track.isGeneratingVideo && track.progress === 0) {
      startProduction();
    }
  }, [autoStart, track.videoUrl, track.isGeneratingVideo, track.progress]);

  const togglePlayback = async () => {
    if (!track.videoUrl || !track.audioBlob) return;
    const videoElement = document.getElementById(`vid-${track.id}`) as HTMLVideoElement;
    if (isPlaying) {
      videoElement?.pause();
      audioRef.current?.stop();
      setIsPlaying(false);
    } else {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const buffer = await decodePcm(track.audioBlob);
      const source = audioCtxRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioCtxRef.current.destination);
      videoElement.currentTime = 0;
      videoElement.play();
      source.start();
      audioRef.current = source;
      setIsPlaying(true);
      source.onended = () => { videoElement.pause(); setIsPlaying(false); };
    }
  };

  const handleDownload = () => {
    if (!track.videoUrl) return;
    const a = document.createElement('a');
    a.href = track.videoUrl;
    const cleanHashtags = track.hashtags.replace(/#/g, '').split(' ').filter(Boolean).join('_');
    const filename = `${track.title}_${cleanHashtags}_HD.webm`;
    a.download = filename;
    a.click();
  };

  return (
    <div className="bg-slate-900 border border-white/5 rounded-[3rem] overflow-hidden group hover:border-yellow-500/30 transition-all duration-700 flex flex-col h-full shadow-2xl relative">
      <div className="aspect-[9/16] bg-black relative overflow-hidden">
        {track.videoUrl ? (
          <>
            <video id={`vid-${track.id}`} src={track.videoUrl} className="w-full h-full object-cover" loop muted />
            
            {/* Top Badges */}
            <div className="absolute top-5 left-5 right-5 flex justify-between items-center pointer-events-none">
              <div className="bg-yellow-500 px-3 py-1 rounded-full shadow-lg">
                <span className="text-[8px] font-black text-slate-950 tracking-widest uppercase">FULL HD</span>
              </div>

              {/* YouTube Status Badge */}
              {track.youtubeUploadStatus === 'published' && (
                <a
                  href={`https://youtube.com/shorts/${track.youtubeVideoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="pointer-events-auto bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 px-3 py-1 rounded-full shadow-lg text-[9px] font-black uppercase flex items-center gap-1.5 transition-all"
                >
                  <CheckCircle2 size={11} />
                  Published
                  <ExternalLink size={10} />
                </a>
              )}

              {track.youtubeUploadStatus === 'scheduled' && (
                <div className="bg-blue-500/90 text-white px-3 py-1 rounded-full shadow-lg text-[9px] font-black uppercase flex items-center gap-1.5">
                  <Calendar size={11} />
                  Scheduled
                </div>
              )}

              {track.youtubeUploadStatus === 'uploading' && (
                <div className="bg-yellow-500 text-slate-950 px-3 py-1 rounded-full shadow-lg text-[9px] font-black uppercase flex items-center gap-1.5 animate-pulse">
                  <Loader2 size={11} className="animate-spin" />
                  Uploading...
                </div>
              )}

              {track.youtubeUploadStatus === 'queued' && (
                <div className="bg-slate-800/90 text-yellow-400 border border-yellow-500/20 px-3 py-1 rounded-full shadow-lg text-[9px] font-black uppercase flex items-center gap-1.5">
                  Queued
                </div>
              )}
            </div>

            <button onClick={togglePlayback} className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
              <motion.div 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className="w-16 h-16 bg-yellow-500 rounded-full flex items-center justify-center text-slate-950 shadow-2xl"
              >
                {isPlaying ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
              </motion.div>
            </button>
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-12 text-center bg-slate-950 relative">
            {track.sceneImageUrl && (
              <img src={track.sceneImageUrl} className="absolute inset-0 w-full h-full object-cover opacity-20 blur-lg" alt="Reference" />
            )}
            {track.isGeneratingVideo ? (
              <div className="relative z-10 flex flex-col items-center gap-6 w-full">
                <Loader2 className="w-16 h-16 text-yellow-500 animate-spin" />
                <div className="space-y-2">
                  <p className="text-yellow-500 font-black tracking-widest text-[9px] uppercase animate-pulse">{track.statusMessage}</p>
                  <p className="text-white text-xs font-black">{Math.round(track.progress || 0)}%</p>
                </div>
              </div>
            ) : track.error ? (
              <div className="p-6 relative z-10">
                 <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                 <p className="text-red-500 text-[10px] font-bold mb-4 uppercase">{track.error}</p>
                 <Button onClick={startProduction} variant="secondary" className="px-6 py-2 rounded-xl text-[10px]">Retry</Button>
              </div>
            ) : (
              <div className="opacity-20 text-center scale-75">
                <span className="text-7xl block mb-4 animate-float">🐒</span>
                <p className="text-white text-[9px] font-black tracking-[0.5em] uppercase">Engine Ready</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-5 bg-slate-900 border-t border-white/5 space-y-3">
        <div className="min-w-0">
          <h3 className="text-xs font-black text-white truncate lowercase mb-0.5 tracking-tight">{track.title}</h3>
          <p className="text-yellow-500/60 text-[9px] font-bold lowercase truncate">{track.hashtags}</p>
        </div>

        {track.videoUrl && (
          <div className="flex items-center gap-2 pt-1">
            <Button
              onClick={() => onOpenYouTubeModal?.(track)}
              className="flex-1 px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider font-black bg-red-600 hover:bg-red-500 text-white flex items-center justify-center gap-1.5 shadow-lg shadow-red-600/20"
            >
              <YouTubeIcon size={14} className="fill-white shrink-0" />
              <span>Publish Short</span>
            </Button>

            <button
              onClick={handleDownload}
              title="Download WEBM HD"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all border border-white/5"
            >
              <Download size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

