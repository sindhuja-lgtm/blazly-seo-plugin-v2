
'use server';
/**
 * @fileOverview An AI agent that takes a full content strategy, generates all blog posts,
 * analyzes them, humanizes them, and saves them to the database.
 *
 * - initiateStrategy - The main function to call the flow.
 * - InitiateStrategyInput - The input type.
 * - InitiateStrategyOutput - The output type.
 */

import { ai } from '@/ai/genkit';
import { 
    GenerateContentStrategyOutputSchema, 
    type GenerateContentStrategyOutput,
    InitiateStrategyInputSchema,
    type InitiateStrategyInput,
    InitiateStrategyOutputSchema,
    type InitiateStrategyOutput,
} from '@/ai/types';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { addBlogPost } from '@/lib/firebase/firestoreService';
import { convertHtmlToText } from '@/lib/utils';


export async function initiateStrategy(input: InitiateStrategyInput): Promise<InitiateStrategyOutput> {
  return initiateStrategyFlow(input);
}


const initiateStrategyFlow = ai.defineFlow(
  {
    name: 'initiateStrategyFlow',
    inputSchema: InitiateStrategyInputSchema,
    outputSchema: InitiateStrategyOutputSchema,
  },
  async (input) => {
    const { strategy, userId } = input;
    const allTopics = [strategy.pillarTopic, ...strategy.clusterTopics];
    const generatedBlogIds: string[] = [];

    for (const topic of allTopics) {
        // Step 1: Generate the initial blog post
        let generatedResult = await generateBlogPost({
            blogTitle: topic.title,
            primaryKeyword: topic.primaryKeyword,
            secondaryKeyword: topic.secondaryKeywords.join(', '),
            tone: 'Storytelling', // Defaulting to a good tone for E-E-A-T
            targetWordCount: topic.wordCount,
            generateComparisonTable: 'no',
        });
        
        let blogPostContent = generatedResult.blogPost;

        // Step 2: Analyze the AI score
        const textContent = convertHtmlToText(blogPostContent);
        const analysisResult = await analyzeContentAuthenticity({ textContent });
        const aiScore = analysisResult.aiLikelihoodScore;

        // Step 3: Conditionally humanize the content
        let humanizationPasses = 0;
        if (aiScore < 20) {
            // Humanize once
            const humanizedResult = await advancedHumanizeText({ htmlContent: blogPostContent, blogTitle: topic.title, humanizationLevel: 2 });
            if (humanizedResult.humanizedHtmlContent) {
                blogPostContent = humanizedResult.humanizedHtmlContent;
                humanizationPasses = 1;
            }
        } else {
            // Humanize twice
            let tempContent = blogPostContent;
            for (let i = 0; i < 2; i++) {
                const humanizedResult = await advancedHumanizeText({ htmlContent: tempContent, blogTitle: topic.title, humanizationLevel: i + 2 });
                if (humanizedResult.humanizedHtmlContent) {
                    tempContent = humanizedResult.humanizedHtmlContent;
                    humanizationPasses = i + 1;
                }
            }
            blogPostContent = tempContent;
        }

        // Re-analyze the final score
        const finalAnalysis = await analyzeContentAuthenticity({ textContent: convertHtmlToText(blogPostContent) });
        const finalAiScore = finalAnalysis.aiLikelihoodScore;

        // Step 4: Save the final blog post to Firestore
        const blogId = await addBlogPost({
            userId: userId,
            title: topic.title,
            content: blogPostContent,
            primaryKeyword: topic.primaryKeyword,
            secondaryKeywords: topic.secondaryKeywords,
            aiScore: finalAiScore,
            humanizationCount: 1 + humanizationPasses, // 1 from initial generation + extra passes
            tone: 'Storytelling',
            status: 'Not Published',
        });

        generatedBlogIds.push(blogId);
    }

    return { generatedBlogIds };
  }
);
