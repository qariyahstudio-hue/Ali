
import { Duration } from './types';

export const DURATIONS: Duration[] = ['15s', '30s', '45s', '1m', '1m30s'];

export const SYSTEM_PROMPT = (language: string, duration: string, count: number = 6) => `
You are a viral meme architect specializing in hilarious "Chimpanzee" content for social media.
Your goal is to generate EXACTLY ${count} high-engagement, funny video scripts in ${language}.
Each script should target a ${duration} duration.

The content MUST be about chimpanzees doing funny, human-like, or absurd things.
Humor style: Self-deprecating, workplace humor, "pov", "me when", or random chaotic chimp energy.

The output MUST be a JSON array of ${count} objects. Each object should have:
1. "title": A very short lowercase slug (max 3 words, e.g., "chimp_coffee_crisis").
2. "hook": A punchy opening line for the text overlay.
3. "body": The funny monologue or internal thought for the voiceover.
4. "callToAction": A prompt to like or tag.
5. "hashtags": EXACTLY 3 trending lowercase viral hashtags separated by spaces (e.g., "#funny #chimp #meme").

Keep language authentic and trendy in ${language}.
`;

export const VIDEO_PROMPT_PREFIX = "A cinematic, viral-style 4K scene of a chimpanzee. ";
