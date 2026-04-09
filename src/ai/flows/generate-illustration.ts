
'use server';
/**
 * @fileOverview An AI flow for generating illustrations from a text prompt.
 *
 * - generateIllustration - A function that takes a prompt and returns an image data URI.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateIllustrationInputSchema = z.object({
  prompt: z.string().describe('A descriptive prompt for the image to be generated.'),
  width: z.number().optional().describe('The desired width of the image in pixels.'),
  height: z.number().optional().describe('The desired height of the image in pixels.'),
});
type GenerateIllustrationInput = z.infer<typeof GenerateIllustrationInputSchema>;

const GenerateIllustrationOutputSchema = z.object({
  imageUrl: z.string().url().describe('The data URI of the generated image.'),
  error: z.string().optional().describe('An error message if generation failed.'),
});
type GenerateIllustrationOutput = z.infer<typeof GenerateIllustrationOutputSchema>;

export async function generateIllustration(input: GenerateIllustrationInput): Promise<GenerateIllustrationOutput> {
  return generateIllustrationFlow(input);
}

const generateIllustrationFlow = ai.defineFlow(
  {
    name: 'generateIllustrationFlow',
    inputSchema: GenerateIllustrationInputSchema,
    outputSchema: GenerateIllustrationOutputSchema,
  },
  async ({ prompt, width, height }) => {
    try {
      let fullPrompt = `Create a visually engaging, high-quality blog post illustration based on the following prompt: "${prompt}". The style should be modern, clean, and suitable for a professional tech or marketing blog. Avoid including any text in the image.`;

      if (width && height) {
        fullPrompt += ` The image should have an aspect ratio of ${width} by ${height}.`;
      }

      const { media } = await ai.generate({
        model: 'googleai/imagen-4.0-fast-generate-001',
        prompt: fullPrompt,
      });
      
      if (!media?.url) {
        throw new Error('Image generation failed to return a valid image URL.');
      }
      
      return { imageUrl: media.url };

    } catch (error: any) {
      console.error('Error in generateIllustrationFlow:', error);
      return {
        imageUrl: '',
        error: error.message || 'An unknown error occurred during image generation.',
      };
    }
  }
);
    
