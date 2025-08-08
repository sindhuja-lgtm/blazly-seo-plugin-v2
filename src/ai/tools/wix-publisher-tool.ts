
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to Wix.
 *
 * This tool handles connecting to the Wix Velo API and creating a new blog post.
 */

import { ai } from '@/ai/genkit';
import {
    WixPublisherInputSchema,
    type WixPublisherInput,
    WixPublisherOutputSchema,
    type WixPublisherOutput
} from '@/ai/types';
import { parse } from 'node-html-parser';

// Helper function to convert HTML to Wix's DraftJS-like format
const htmlToWixDocument = (html: string) => {
    const root = parse(html);
    const nodes: any[] = [];
    let keyCounter = 0;
  
    root.childNodes.forEach(node => {
      if (node.nodeType === 3) { // Text node
        if (node.text.trim()) {
          nodes.push({
            type: 'PARAGRAPH',
            id: (keyCounter++).toString(),
            nodes: [{
              type: 'TEXT',
              id: (keyCounter++).toString(),
              nodes: [],
              textData: { text: node.text, decorations: [] }
            }],
            paragraphData: { textStyle: { textAlignment: 'AUTO' }, indentation: 0 }
          });
        }
      } else if (node.nodeType === 1) { // Element node
        const element = node as import('node-html-parser').HTMLElement;
        const text = element.text;
        if (!text.trim()) return;

        let type = 'PARAGRAPH';
        if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(element.tagName.toLowerCase())) {
            type = `HEADING_${element.tagName.charAt(1)}`;
        }
  
        nodes.push({
          type: type,
          id: (keyCounter++).toString(),
          nodes: [{
            type: 'TEXT',
            id: (keyCounter++).toString(),
            nodes: [],
            textData: { text: text, decorations: [] }
          }],
          headingData: type.startsWith('HEADING') ? { level: parseInt(element.tagName.charAt(1), 10) } : undefined,
          paragraphData: type === 'PARAGRAPH' ? { textStyle: { textAlignment: 'AUTO' }, indentation: 0 } : undefined,
        });
      }
    });
  
    return {
      type: 'RICH_CONTENT',
      nodes: nodes,
      metadata: {
        version: 1,
        createdTimestamp: new Date().toISOString(),
        updatedTimestamp: new Date().toISOString(),
      },
    };
  };

export const wixPublisherTool = ai.defineTool(
  {
    name: 'wixPublisherTool',
    description: 'Publishes a blog post to a Wix site.',
    inputSchema: WixPublisherInputSchema,
    outputSchema: WixPublisherOutputSchema,
  },
  async (input): Promise<WixPublisherOutput> => {
    try {
      const { apiKey, siteId, title, content, excerpt } = input;
      if (!apiKey || !siteId || !title || !content) {
        throw new Error('Wix API Key, Site ID, Title, and Content are required.');
      }

      // 1. Prepare the authorization header
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': apiKey,
        'wix-site-id': siteId,
      };

      // 2. Prepare the post payload for Wix Blog API
      const payload = {
        draftPost: {
          title: title,
          richContent: htmlToWixDocument(content),
          excerpt: excerpt,
        },
        publish: false, // Always create as a draft first
      };
      
      // 3. Create the new post using the Wix REST API
      const response = await fetch(`https://www.wixapis.com/blog/v3/posts`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload),
      });

      const responseData = await response.json();

      if (!response.ok) {
        const errorMessage = responseData.message || `Wix API Error (${response.status}): An unknown error occurred.`;
        throw new Error(errorMessage);
      }

      const newPost = responseData.post;
      if (!newPost || !newPost.id) {
          throw new Error('Failed to create post in Wix, no post data returned from API.');
      }

      return {
        success: true,
        postId: newPost.id,
      };

    } catch (error: any) {
      console.error('Error publishing to Wix:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing to Wix.',
      };
    }
  }
);
