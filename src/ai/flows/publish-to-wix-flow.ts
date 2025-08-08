
'use server';
/**
 * @fileOverview A Genkit flow to orchestrate publishing a blog post to Wix.
 *
 * This flow takes the blog content and credentials directly and uses the
 * wixPublisherTool to send it to the Wix API.
 */

import { ai } from '@/ai/genkit';
import { wixPublisherTool } from '@/ai/tools/wix-publisher-tool';
import { 
  PublishToWixInputSchema, 
  type PublishToWixInput,
  PublishToWixOutputSchema,
  type PublishToWixOutput
} from '@/ai/types';


export async function publishToWix(input: PublishToWixInput): Promise<PublishToWixOutput> {
  return publishToWixFlow(input);
}

const publishToWixFlow = ai.defineFlow(
  {
    name: 'publishToWixFlow',
    inputSchema: PublishToWixInputSchema,
    outputSchema: PublishToWixOutputSchema,
  },
  async (input): Promise<PublishToWixOutput> => {
    try {
      const result = await wixPublisherTool(input);

      if (result && !result.success) {
        return {
          success: false,
          error: result.error || 'The wixPublisherTool failed without a specific error.',
        };
      }

      return {
        success: true,
        postId: result.postId,
      };

    } catch (error: any) {
      console.error('Error in publishToWixFlow:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing to Wix.',
      };
    }
  }
);
