
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to WordPress.
 *
 * This tool handles fetching WordPress credentials, connecting to the REST API,
 * and creating a new post.
 */

import { ai } from '@/ai/genkit';
import { getIntegrations } from '@/lib/firebase/firestoreService';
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
      // 1. Fetch WordPress integration credentials for the user
      const integrations = await getIntegrations(input.userId);
      const wpIntegration = integrations.find(i => i.provider === 'WordPress');

      if (!wpIntegration) {
        throw new Error('No WordPress integration found for this user.');
      }
      
      const { siteUrl, username, appPassword } = wpIntegration.credentials;
      if (!siteUrl || !username || !appPassword) {
        throw new Error('WordPress Site URL, Username, or Application Password missing from credentials.');
      }

      // 2. Prepare the authorization header
      const encodedAuth = Buffer.from(`${username}:${appPassword}`).toString('base64');
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${encodedAuth}`,
      };

      // 3. Prepare the post payload
      const payload = {
        title: input.title,
        content: input.content,
        status: input.status, // 'draft' or 'publish'
      };
      
      // 4. Create the new post using the WordPress REST API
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
