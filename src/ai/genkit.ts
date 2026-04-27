import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';
import {
  GEMINI_PERPLEXITY_FALLBACK_MODEL,
  registerGeminiPerplexityFallbackModel,
} from '@/ai/gemini-perplexity-fallback-model';

export const ai = genkit({
  plugins: [googleAI()],
  model: GEMINI_PERPLEXITY_FALLBACK_MODEL,
});

registerGeminiPerplexityFallbackModel(ai);
