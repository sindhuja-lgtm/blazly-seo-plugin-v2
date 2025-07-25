
'use server';
/**
 * @fileOverview A Genkit flow to orchestrate publishing a blog post to Webflow.
 *
 * This flow fetches the blog content from Firestore and then uses the
 * webflowPublisherTool to send it to the Webflow CMS.
 */

import { ai } from '@/ai/genkit';
import { getBlogPost } from '@/lib/firebase/firestoreService';
import { webflowPublisherTool } from '@/ai/tools/webflow-publisher-tool';
import { 
  PublishToWebflowInputSchema, 
  type PublishToWebflowInput,
  PublishToWebflowOutputSchema,
  type PublishToWebflowOutput
} from '@/ai/types';

// Helper function to create a URL-friendly slug
const createSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/[^\w-]+/g, '');
};

export async function publishToWebflow(input: PublishToWebflowInput): Promise<PublishToWebflowOutput> {
  return publishToWebflowFlow(input);
}


const publishToWebflowFlow = ai.defineFlow(
  {
    name: 'publishToWebflowFlow',
    inputSchema: PublishToWebflowInputSchema,
    outputSchema: PublishToWebflowOutputSchema,
  },
  async (input): Promise<PublishToWebflowOutput> => {
    try {
      // 1. Fetch the full blog post from Firestore
      const blogPost = await getBlogPost(input.blogId);
      if (!blogPost) {
        throw new Error(`Blog post with ID "${input.blogId}" not found.`);
      }

      // 2. Generate a slug from the blog title
      const slug = createSlug(blogPost.title);

      // 3. Call the webflowPublisherTool with all the required data
      const result = await webflowPublisherTool({
        userId: input.userId,
        collectionId: input.collectionId,
        richTextFieldSlug: input.richTextFieldSlug,
        title: blogPost.title,
        content: blogPost.content,
        slug: slug,
      });

      if (result && !result.success) {
        // Pass the specific error from the tool back to the client
        return {
          success: false,
          error: result.error || 'The webflowPublisherTool failed without a specific error.',
        };
      }

      return {
        success: true,
        webflowItemId: result.webflowItemId,
      };

    } catch (error: any) {
      console.error('Error in publishToWebflowFlow:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing the blog.',
      };
    }
  }
);
