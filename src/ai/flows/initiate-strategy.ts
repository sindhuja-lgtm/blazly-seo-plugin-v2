
'use server';
/**
 * @fileOverview An AI agent that takes a full content strategy, generates the next pending blog post,
 * analyzes it, humanizes it, and saves it to the database.
 *
 * - initiateStrategy - The main function to call the flow.
 * - InitiateStrategyInput - The input type.
 * - InitiateStrategyOutput - The output type.
 */

import { ai } from '@/ai/genkit';
import { 
    GenerateContentStrategyOutput, 
    type GenerateContentStrategyOutput as SavedStrategy,
    InitiateStrategyInputSchema,
    type InitiateStrategyInput,
    InitiateStrategyOutputSchema,
    type InitiateStrategyOutput,
} from '@/ai/types';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { addBlogPost, getUserBlogPosts } from '@/lib/firebase/firestoreService';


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
    
    // 1. Find the next topic to generate
    const allTopics = [strategy.pillarTopic, ...strategy.clusterTopics];
    const generatedBlogs = await getUserBlogPosts(userId);
    const generatedTitles = new Set(generatedBlogs.map(b => b.title));

    const nextTopic = allTopics.find(topic => !generatedTitles.has(topic.title));

    if (!nextTopic) {
        return { generatedBlogIds: [], message: 'All blog posts for this strategy have already been generated.' };
    }

    // 2. Generate the blog post for the next topic
    let generatedResult = await generateBlogPost({
        blogTitle: nextTopic.title,
        primaryKeyword: nextTopic.primaryKeyword,
        secondaryKeyword: nextTopic.secondaryKeywords.join(', '),
        tone: 'Storytelling', // Defaulting to a good tone for E-E-A-T
        targetWordCount: nextTopic.wordCount,
        generateComparisonTable: 'no',
    });
    
    let blogPostContent = generatedResult.blogPost;

    // 3. Analyze the AI score using the HTML content directly
    const analysisResult = await analyzeContentAuthenticity({ textContent: blogPostContent });
    const aiScore = analysisResult.aiLikelihoodScore;

    // 4. Conditionally humanize the content
    let humanizationPasses = 0;
    if (aiScore < 20) {
        const humanizedResult = await advancedHumanizeText({ htmlContent: blogPostContent, blogTitle: nextTopic.title, humanizationLevel: 2 });
        if (humanizedResult.humanizedHtmlContent) {
            blogPostContent = humanizedResult.humanizedHtmlContent;
            humanizationPasses = 1;
        }
    } else {
        let tempContent = blogPostContent;
        for (let i = 0; i < 2; i++) {
            const humanizedResult = await advancedHumanizeText({ htmlContent: tempContent, blogTitle: nextTopic.title, humanizationLevel: i + 2 });
            if (humanizedResult.humanizedHtmlContent) {
                tempContent = humanizedResult.humanizedHtmlContent;
                humanizationPasses = i + 1;
            }
        }
        blogPostContent = tempContent;
    }

    // 5. Re-analyze the final score
    const finalAnalysis = await analyzeContentAuthenticity({ textContent: blogPostContent });
    const finalAiScore = finalAnalysis.aiLikelihoodScore;

    // 6. Save the final blog post to Firestore
    const blogId = await addBlogPost({
        userId: userId,
        title: nextTopic.title,
        content: blogPostContent,
        primaryKeyword: nextTopic.primaryKeyword,
        secondaryKeywords: nextTopic.secondaryKeywords,
        aiScore: finalAiScore,
        humanizationCount: 1 + humanizationPasses,
        tone: 'Storytelling',
        status: 'Not Published',
    });

    return { generatedBlogIds: [blogId], message: `Successfully generated blog: ${nextTopic.title}` };
  }
);
