
'use client';

import React from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { BookText, PenTool, Network, Search, GaugeCircle, Wand2, Replace } from 'lucide-react';

const FeatureCard = ({ title, description, icon: Icon }: { title: string; description: string; icon: React.ElementType }) => (
    <div className="p-4 border rounded-lg flex items-start gap-4 bg-background/50 hover:bg-background transition-colors duration-200">
        <Icon className="h-6 w-6 text-primary mt-1 flex-shrink-0" />
        <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
        </div>
    </div>
);

export default function DocsPage() {
  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <Card className="max-w-4xl mx-auto shadow-lg">
        <CardHeader>
          <CardTitle className="text-3xl font-bold flex items-center gap-3">
            <BookText className="h-8 w-8 text-primary" />
            Application Documentation
          </CardTitle>
          <CardDescription>
            A comprehensive guide to all features, how they work, and best practices for success.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full space-y-4">

            <AccordionItem value="ai-blog-writer">
              <AccordionTrigger className="text-lg font-semibold hover:no-underline"><PenTool className="mr-2 h-5 w-5" />AI Blog Writer</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">The core of the application. This tool generates complete, SEO-friendly blog posts from your inputs.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FeatureCard
                        title="Core Inputs"
                        description="Provide a Blog Title, Primary/Secondary Keywords, Tone, and Target Word Count to guide the AI."
                        icon={PenTool}
                    />
                    <FeatureCard
                        title="Reference URLs"
                        description="Input up to 3 competitor URLs. The AI analyzes their structure and key topics to create a superior, more comprehensive outline."
                        icon={PenTool}
                    />
                    <FeatureCard
                        title="Branded Voice"
                        description="Provide your product's URL to have the AI write from your company's perspective, subtly positioning your solution."
                        icon={PenTool}
                    />
                    <FeatureCard
                        title="Comparison Tables"
                        description="Automatically generate a feature comparison table between your product and competitor URLs."
                        icon={PenTool}
                    />
                </div>
                <h4 className="font-semibold pt-2">Best Practices:</h4>
                <ul className="list-disc list-outside pl-5 space-y-2 text-sm text-muted-foreground">
                    <li>
                        <strong>Choose the Right Tone:</strong> For better SEO and engagement (E-E-A-T signals), use 'Storytelling' or 'Casual' tones. These tones encourage the AI to write with a more personal voice, including anecdotes and a clear point of view, which search engines value.
                    </li>
                    <li>
                        <strong>Be Specific with Keywords:</strong> Long-tail keywords often yield better results. For example, 'how to start an online boutique for vintage clothing' is much more effective and targeted than a broad keyword like 'ecommerce'.
                    </li>
                    <li>
                        <strong>Leverage Reference URLs:</strong> Always use the "Reference URLs" feature with the top 3 ranking articles for your target keyword. The AI doesn't just read the text; it analyzes the content's structure, heading hierarchy, and key themes to create a strategically superior article outline.
                    </li>
                     <li>
                        <strong>Use Branded Voice for Authority:</strong> If you're writing for your company blog, always include your product or homepage URL in the "Your Product URL" field. This prompts the AI to adopt your brand's voice and frame the article from an expert's perspective, positioning your solution naturally.
                    </li>
                </ul>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="strategy-builder">
              <AccordionTrigger className="text-lg font-semibold hover:no-underline"><Network className="mr-2 h-5 w-5" />Strategy Builder</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                 <p className="text-muted-foreground">Your secret weapon for search engine dominance. This tool creates a complete "Pillar and Cluster" content model to build topical authority.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FeatureCard
                        title="Pillar & Cluster Model"
                        description="Generates one main 'Pillar' article and several supporting 'Cluster' articles to cover a topic exhaustively."
                        icon={Network}
                    />
                    <FeatureCard
                        title="Dynamic Difficulty Analysis"
                        description="The AI assesses keyword competition to recommend an appropriate number of cluster topics needed to rank effectively."
                        icon={Network}
                    />
                    <FeatureCard
                        title="Ranking Probability"
                        description="Get an initial estimate of your chances to rank based on the generated strategy and the assessed keyword competition."
                        icon={Network}
                    />
                    <FeatureCard
                        title="Increase Probability"
                        description="On paid plans, use this to have the AI add more in-depth topics and specific on-page/off-page SEO actions, boosting your ranking chance to over 90%."
                        icon={Network}
                    />
                </div>
                 <h4 className="font-semibold pt-2">How it Works & Best Practices:</h4>
                 <ul className="list-disc list-outside pl-5 space-y-2 text-sm text-muted-foreground">
                    <li>
                        <strong>Topical Authority is Key:</strong> The "Pillar and Cluster" model works because it signals to Google that you are an authority on a specific topic. By covering a subject from multiple angles, you build trust and are more likely to rank for many related keywords.
                    </li>
                     <li>
                        <strong>Always Start Here for New Topics:</strong> Before writing a single blog post on a new topic, use the Strategy Builder first. It provides the roadmap for your entire content effort, ensuring every article you write serves a strategic purpose.
                    </li>
                    <li>
                        <strong>Use "Increase Probability":</strong> Even if you don't write every suggested article, the on-page and off-page SEO ideas provided by this feature are invaluable. They provide a checklist of expert-level actions to make your content stand out.
                    </li>
                </ul>
                 <h4 className="font-semibold pt-2">Technical Note:</h4>
                <p className="text-sm text-muted-foreground">The AI simulates a SERP analysis for your keyword, identifying user intent and common themes from top-ranking content to build the initial plan. The "Increase Probability" button triggers a second, more intensive AI flow that acts as an expert consultant to find gaps and opportunities, adding more depth and actionable SEO tasks to your strategy.</p>
              </AccordionContent>
            </AccordionItem>
            
            <AccordionItem value="keyword-tools">
              <AccordionTrigger className="text-lg font-semibold hover:no-underline"><Search className="mr-2 h-5 w-5" />Keyword Tools</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">Find content opportunities and manage your best ideas.</p>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FeatureCard
                        title="Discover Keywords"
                        description="Enter a topic to get a list of 15-20 related keywords, with estimated monthly search volume and competition level."
                        icon={Search}
                    />
                    <FeatureCard
                        title="Saved Keywords"
                        description="Save your best keywords for later. From your saved list, you can instantly generate blog ideas to send to the AI Blog Writer."
                        icon={Search}
                    />
                </div>
                <h4 className="font-semibold pt-2">Best Practices:</h4>
                <ul className="list-disc list-outside pl-5 space-y-2 text-sm text-muted-foreground">
                    <li>
                        <strong>Focus on 'Low' and 'Medium' Competition:</strong> When starting out, target keywords with lower competition. It's easier to rank and build momentum before tackling more difficult, high-volume keywords.
                    </li>
                    <li>
                        <strong>Use Saved Keywords as an Idea Bank:</strong> Save any promising keyword you find. When you're ready for new content, use the "Generate Ideas" feature in your saved list. It's a powerful way to brainstorm titles and angles you might not have considered.
                    </li>
                </ul>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="analysis-tools">
              <AccordionTrigger className="text-lg font-semibold hover:no-underline"><GaugeCircle className="mr-2 h-5 w-5" />Content Analysis Tools</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">Before you publish, run these checks to ensure your content is high-quality, original, and optimized.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FeatureCard
                        title="Check AI Score"
                        description="Estimates the likelihood (0-100%) that the content was AI-generated. Lower scores are better. It also highlights specific AI-like phrases."
                        icon={GaugeCircle}
                    />
                    <FeatureCard
                        title="Check Plagiarism Score"
                        description="Scans the text for potential plagiarism against its knowledge base, providing a score and highlighting copied segments."
                        icon={GaugeCircle}
                    />
                    <FeatureCard
                        title="Check On-Page SEO Score"
                        description="Analyzes the content against the primary keyword, checking for its presence in the title, headings, and body. Provides positive points and areas for improvement."
                        icon={GaugeCircle}
                    />
                </div>
                 <h4 className="font-semibold pt-2">Best Practices:</h4>
                <ul className="list-disc list-outside pl-5 space-y-2 text-sm text-muted-foreground">
                    <li>
                        <strong>Aim for an AI Score Below 30%:</strong> While not a perfect science, a lower AI score generally correlates with more natural, engaging writing. Use the highlighted suggestions and the "Humanize It" tool to lower your score.
                    </li>
                    <li>
                        <strong>Treat a High Plagiarism Score Seriously:</strong> Anything above 10-15% should be reviewed. Use the "Rewrite (Plagiarism-Free)" tool to fix any problematic sections to protect your site's reputation.
                    </li>
                     <li>
                        <strong>Use the SEO Score as a Checklist:</strong> Don't just look at the number. Read the "Areas for Improvement" and manually edit your content to address them. This simple step can significantly boost your on-page optimization.
                    </li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            
            <AccordionItem value="refinement-tools">
              <AccordionTrigger className="text-lg font-semibold hover:no-underline"><Wand2 className="mr-2 h-5 w-5" />Content Refinement Tools</AccordionTrigger>

              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">Improve your generated or edited content with a single click.</p>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FeatureCard
                        title="Humanize It"
                        description="This is your most powerful tool against AI detection. It rewrites the text to have more varied sentence structure and vocabulary, significantly lowering the AI score."
                        icon={Wand2}
                    />
                    <FeatureCard
                        title="Rewrite (Plagiarism-Free)"
                        description="If the plagiarism score is high, this tool rewrites the entire article to be original while preserving the core meaning and keywords."
                        icon={Replace}
                    />
                </div>
                <h4 className="font-semibold pt-2">How It Works & Best Practices:</h4>
                <ul className="list-disc list-outside pl-5 space-y-2 text-sm text-muted-foreground">
                    <li>
                        <strong>Use "Humanize It" as the Final Step:</strong> After you are happy with the content's substance and structure, use the "Humanize It" button. It focuses purely on style, making it the perfect finishing touch before running a final AI score check.
                    </li>
                     <li>
                        <strong>Use "Rewrite" for Substantial Changes:</strong> The plagiarism rewriter is designed for significant overhauls. It's best used when the plagiarism score is high, as it will fundamentally change sentence structures across the entire article.
                    </li>
                </ul>
                <h4 className="font-semibold pt-2">Technical Note:</h4>
                <p className="text-sm text-muted-foreground">The 'Humanize It' button uses an advanced AI flow with specific instructions to increase perplexity and burstiness—key metrics used by AI detectors. The 'Rewrite' flow uses a multi-step process to first convert HTML to text, perform a deep rewrite, and then convert it back to structured HTML.</p>
              </AccordionContent>
            </AccordionItem>

          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
