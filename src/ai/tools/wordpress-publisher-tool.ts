
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to WordPress.
 *
 * This tool handles connecting to the REST API and creating a new post
 * using the provided credentials.
 */

import { ai } from '@/ai/genkit';
import {
    WordPressPublisherInputSchema,
    type WordPressPublisherInput,
    WordPressPublisherOutputSchema,
    type WordPressPublisherOutput
} from '@/ai/types';

export const wordpressPublisherTool = ai.defineTool(
  {
    name: 'wordpressPublisherTool',
    description: 'Publishes a blog post to a WordPress site.',
    inputSchema: WordPressPublisherInputSchema,
    outputSchema: WordPressPublisherOutputSchema,
  },
  async (input): Promise<WordPressPublisherOutput> => {
    try {
      const { siteUrl, username, applicationPassword } = input.credentials;
      if (!siteUrl || !username || !applicationPassword) {
        throw new Error('WordPress Site URL, Username, or Application Password missing from credentials.');
      }

      // 1. Prepare the authorization header
      const encodedAuth = Buffer.from(`${username}:${applicationPassword}`).toString('base64');
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${encodedAuth}`,
      };

      // 2. Prepare the post payload
      const payload: any = {
        title: input.title,
        content: input.content,
        status: input.status, // 'draft', 'publish', or 'future'
      };

      // Add excerpt if it exists
      if(input.excerpt) {
        payload.excerpt = input.excerpt;
      }
      
      // Add date if it exists (for scheduling)
      if (input.date) {
        payload.date = input.date;
      }
      
      // 3. Create the new post using the WordPress REST API
      const response = await fetch(`${siteUrl}/wp-json/wp/v2/posts`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.message || `WordPress API Error (${response.status}): An unknown error occurred.`;
        throw new Error(errorMessage);
      }

      const newPost = await response.json();

      if (!newPost || !newPost.id) {
          throw new Error('Failed to create post in WordPress, no post data returned from API.');
      }

      return {
        success: true,
        postId: newPost.id,
        postUrl: newPost.link,
      };

    } catch (error: any) {
      console.error('Error publishing to WordPress:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing to WordPress.',
      };
    }
  }
);
