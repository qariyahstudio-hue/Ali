import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Language, Duration, ScriptData, YouTubeMetadata } from "../types";
import { SYSTEM_PROMPT } from "../constants";
import {
  getActiveApiKey,
  getNextAvailableApiKey,
  setActiveApiKey,
  recordKeyUsage,
  recordQuotaFailover,
} from "./apiKeyService";

/**
 * Executes a Gemini operation with automatic key failover on 429 RESOURCE_EXHAUSTED / Quota limits
 */
export const executeWithFailover = async <T>(
  operation: (ai: GoogleGenAI, apiKey: string) => Promise<T>,
  retryCount: number = 0,
  attemptedKeyIds: Set<string> = new Set()
): Promise<T> => {
  const currentKey = getActiveApiKey();
  const rawKey = currentKey?.key || process.env.API_KEY || (process.env as any).GEMINI_API_KEY || '';

  if (!rawKey) {
    throw new Error('No Gemini API Key available. Please add and activate an API key in Settings.');
  }

  if (currentKey) {
    attemptedKeyIds.add(currentKey.id);
  }

  const ai = new GoogleGenAI({ apiKey: rawKey });

  try {
    const result = await operation(ai, rawKey);
    if (currentKey) {
      recordKeyUsage(currentKey.id, true);
    }
    return result;
  } catch (error: any) {
    console.warn('Gemini API call failed:', error);
    const errString = String(error?.message || error || '').toLowerCase();
    const statusNumber = error?.status || error?.statusCode;

    const isQuotaOrRateLimit =
      statusNumber === 429 ||
      errString.includes('429') ||
      errString.includes('resource_exhausted') ||
      errString.includes('quota') ||
      errString.includes('rate limit');

    const isAuthError =
      statusNumber === 400 ||
      statusNumber === 401 ||
      statusNumber === 403 ||
      errString.includes('api_key_invalid') ||
      errString.includes('permission_denied');

    if (currentKey) {
      recordKeyUsage(currentKey.id, false, error?.message || 'Gemini API Error');
    }

    // Auto Failover to next key in pool
    if ((isQuotaOrRateLimit || isAuthError) && retryCount < 5) {
      const nextKey = getNextAvailableApiKey(currentKey?.id);

      if (nextKey && !attemptedKeyIds.has(nextKey.id)) {
        console.info(
          `[Auto Key Rotation] Key "${currentKey?.name || 'Active'}" encountered ${isQuotaOrRateLimit ? '429 Quota Limit' : 'Auth Error'}. Auto-switching to "${nextKey.name}" (Project: ${nextKey.projectName})...`
        );
        if (currentKey) {
          recordQuotaFailover(currentKey, nextKey, error);
        }
        setActiveApiKey(nextKey.id);

        // Small backoff before retry
        await new Promise((resolve) => setTimeout(resolve, 300 * (retryCount + 1)));
        return executeWithFailover(operation, retryCount + 1, attemptedKeyIds);
      }
    }

    throw error;
  }
};

/**
 * Generates viral scripts using Gemini 3 Flash with dynamic key & auto failover
 * Supports custom count (1 to 10)
 */
export const generateScripts = async (
  language: Language,
  duration: Duration,
  count: number = 6
): Promise<ScriptData[]> => {
  const seed = Math.floor(Math.random() * 999999);
  const targetCount = Math.min(Math.max(count, 1), 10);

  return executeWithFailover(async (ai) => {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Create ${targetCount} unique viral chimpanzee meme scripts in ${language}. Ensure variety. Seed: ${seed}`,
      config: {
        systemInstruction: SYSTEM_PROMPT(language, duration, targetCount),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              hook: { type: Type.STRING },
              body: { type: Type.STRING },
              callToAction: { type: Type.STRING },
              hashtags: { type: Type.STRING },
            },
            required: ['title', 'hook', 'body', 'callToAction', 'hashtags'],
          },
        },
      },
    });

    const rawJson = JSON.parse(response.text || '[]');
    return rawJson.map((item: any, index: number) => ({
      ...item,
      id: Date.now() + index,
      title: item.title.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      hashtags: item.hashtags.toLowerCase(),
    }));
  });
};

/**
 * Generates storyboarded HD images using Gemini 2.5 Flash Image with auto failover
 */
export const generateSceneImages = async (script: ScriptData, count: number = 3): Promise<Blob[]> => {
  const images: Blob[] = [];

  const storyboard = [
    'Wide cinematic shot establishing the humorous situation: ',
    "Close-up of the chimpanzee's expressive reaction to: ",
    'Dynamic, hilarious action shot or peak moment of: ',
  ];

  for (let i = 0; i < count; i++) {
    const seed = Math.floor(Math.random() * 999999);
    const scenePrompt = `${storyboard[i % storyboard.length]} ${script.hook}. ${script.body}. Realistic fur textures, cinematic 4K lighting, expressive human-like primate, 9:16 aspect ratio. Seed: ${seed}`;

    const imageBlob = await executeWithFailover(async (ai) => {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: scenePrompt }] },
        config: { imageConfig: { aspectRatio: '9:16' } },
      });

      const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (part?.inlineData) {
        const binaryString = atob(part.inlineData.data);
        const bytes = new Uint8Array(binaryString.length);
        for (let j = 0; j < binaryString.length; j++) bytes[j] = binaryString.charCodeAt(j);
        return new Blob([bytes], { type: part.inlineData.mimeType || 'image/jpeg' });
      }
      throw new Error('Image generation yielded no valid data');
    });

    images.push(imageBlob);
  }
  return images;
};

/**
 * Generates sarcastic voiceover using Gemini 2.5 Flash TTS with auto failover
 */
export const generateVoiceover = async (text: string, language: Language): Promise<Blob> => {
  const voiceName = language === 'urdu' ? 'Kore' : 'Puck';

  return executeWithFailover(async (ai) => {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: [
        {
          parts: [
            {
              text: `Act as a hilarious narrator. Deliver this meme with high energy and perfect comedic timing: ${text}`,
            },
          ],
        },
      ],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error('TTS Generation Failed');

    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);

    return new Blob([bytes.buffer], { type: 'audio/pcm' });
  });
};

export async function decodePcm(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  const dataInt16 = new Int16Array(arrayBuffer);
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const buffer = audioCtx.createBuffer(1, dataInt16.length, 24000);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;
  return buffer;
}

/**
 * Local Canvas Engine: Assembles Full HD Video from images + audio with captions
 */
export const assembleVideo = async (
  script: ScriptData,
  imageBlobs: Blob[],
  audioBlob: Blob,
  onProgress?: (progress: number, msg: string) => void
): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const audioBuffer = await decodePcm(audioBlob);
  const duration = audioBuffer.duration;

  const images: HTMLImageElement[] = await Promise.all(
    imageBlobs.map(
      (blob) =>
        new Promise<HTMLImageElement>((resolve) => {
          const img = new Image();
          img.src = URL.createObjectURL(blob);
          img.onload = () => resolve(img);
        })
    )
  );

  const stream = canvas.captureStream(30);
  const mediaDest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(mediaDest);

  const combinedStream = new MediaStream([stream.getVideoTracks()[0], mediaDest.stream.getAudioTracks()[0]]);

  let mimeType = 'video/webm;codecs=vp9,opus';
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm';
  }

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 8000000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);

  return new Promise((resolve) => {
    recorder.onstop = () => {
      images.forEach((img) => URL.revokeObjectURL(img.src));
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };

    recorder.start();
    source.start();

    const startTime = performance.now();
    const totalMs = duration * 1000;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / totalMs, 1);

      if (onProgress) onProgress(progress * 100, `Rendering: ${Math.round(progress * 100)}%`);

      const imgIndex = Math.min(Math.floor(progress * images.length), images.length - 1);
      const img = images[imgIndex];

      const zoom = 1.0 + 0.1 * (progress % (1 / images.length)) * images.length;
      const panY = ((progress % (1 / images.length)) * images.length - 0.5) * 40;

      ctx.save();
      ctx.translate(540, 960);
      ctx.scale(zoom, zoom);
      ctx.translate(-540, -960 + panY);
      ctx.drawImage(img, 0, 0, 1080, 1920);
      ctx.restore();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, 0, 1080, 1920);

      // Captions
      ctx.textAlign = 'center';
      ctx.fillStyle = '#EAB308';
      ctx.font = '900 68px system-ui';
      ctx.shadowColor = 'black';
      ctx.shadowBlur = 24;

      const words = `${script.hook} ${script.body}`.split(' ');
      const wordProgress = Math.floor(progress * words.length);
      const currentChunk = words.slice(Math.max(0, wordProgress - 3), wordProgress + 2).join(' ');

      ctx.fillText(currentChunk, 540, 1550);

      if (progress < 1) {
        requestAnimationFrame(render);
      } else {
        recorder.stop();
        source.stop();
      }
    };

    requestAnimationFrame(render);
  });
};

/**
 * Generate YouTube Shorts SEO Metadata with Gemini
 */
export const generateYouTubeMetadata = async (
  script: ScriptData,
  language: Language
): Promise<YouTubeMetadata> => {
  try {
    const prompt = `You are a YouTube algorithm growth expert. Generate viral metadata for this YouTube Shorts reel:
Language: ${language}
Hook: "${script.hook}"
Body Story: "${script.body}"
Call to Action: "${script.callToAction}"
Theme: Hilarious Chimpanzee viral meme reel.

Requirements:
1. "title": High CTR, click-worthy, funny title with 1 emoji and #Shorts included. Max 80 characters.
2. "description": Engaging description formatted for YouTube. Include an eye-catching hook paragraph, 2-3 funny lines, a call-to-subscribe CTA, and viral hashtags.
3. "hashtags": Array of 5-7 viral hashtags (e.g. ["#Shorts", "#Chimp", "#Viral", "#Comedy", "#Meme", "#FunnyAnimals"]).
4. "tags": Array of 15-20 SEO search keyword tags (e.g. ["chimp meme", "funny chimpanzee", "viral shorts", "youtube shorts", "comedy reel", "funny monkey", "primate humor", "pov meme"]).
5. "categoryId": "23" (Comedy).
6. "madeForKids": false.`;

    return await executeWithFailover(async (ai) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              categoryId: { type: Type.STRING },
              madeForKids: { type: Type.BOOLEAN },
            },
            required: ['title', 'description', 'hashtags', 'tags'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return {
        title: parsed.title || `${script.hook} 🦧 #Shorts`,
        description:
          parsed.description ||
          `${script.hook}\n\n${script.body}\n\n👉 Subscribe for more daily viral chimp humor!\n\n#Shorts #Chimp #ViralMeme`,
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : ['#Shorts', '#ChimpMeme', '#Funny', '#Viral', '#Comedy'],
        tags:
          Array.isArray(parsed.tags) && parsed.tags.length > 0
            ? parsed.tags
            : ['chimp meme', 'funny monkey', 'viral shorts', 'comedy', 'primate humor', 'meme reels'],
        categoryId: parsed.categoryId || '23',
        madeForKids: parsed.madeForKids !== undefined ? parsed.madeForKids : false,
      };
    });
  } catch (err) {
    console.error('AI Metadata generation fallback', err);
    return {
      title: `${script.hook.slice(0, 60)} 🦧 #Shorts`,
      description: `POV: ${script.hook}\n\n${script.body}\n\n${script.callToAction}\n\n🔔 Don't forget to Like & Subscribe!\n\n#Shorts #Chimp #Meme #Viral #Funny`,
      hashtags: ['#Shorts', '#ChimpMeme', '#Viral', '#Comedy', '#FunnyAnimals'],
      tags: ['chimp meme', 'funny monkey', 'viral shorts', 'youtube shorts', 'comedy reel', 'funny animal', 'pov memes'],
      categoryId: '23',
      madeForKids: false,
    };
  }
};
