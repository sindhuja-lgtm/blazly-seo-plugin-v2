
'use client';

import React from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { BookText, PenTool, Network, Search, GaugeCircle, Wand2, Replace, Lightbulb, Workflow, CheckCircle, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const docsContent = [
  {
    icon: PenTool,
    title: "AI Blog Writer",
    description: "The core of the application. This tool generates complete, SEO-friendly blog posts from your inputs. It's designed to create content that is not just written, but strategically crafted.",
    features: [
      {
        title: "Core Inputs",
        description: "Provide a Blog Title, Primary/Secondary Keywords, Tone, and Target Word Count to guide the AI."
      },
      {
        title: "Reference URLs",
        description: "Input up to 3 competitor URLs. The AI analyzes their structure, key topics, and heading hierarchy to create a superior, more comprehensive outline."
      },
      {
        title: "Branded Voice",
        description: "Provide your product's URL to have the AI write from your company's perspective, subtly positioning your solution within a thought-leadership context."
      },
      {
        title: "Comparison Tables",
        description: "Automatically generate a feature comparison table between your product and competitor URLs, perfect for review-style posts."
      }
    ],
    bestPractices: [
      "For better SEO and engagement (E-E-A-T signals), use 'Storytelling' or 'Casual' tones. These encourage a personal voice, which search engines value.",
      "Be specific with keywords. 'How to start a boutique for vintage clothing' is far more effective than just 'ecommerce'.",
      "Always use Reference URLs with the top 3 ranking articles for your keyword. The AI uses them to find content gaps and create a strategically superior article.",
      "If writing for your company, always include your product URL. The AI will adopt your brand's voice and frame the article from an expert's perspective."
    ],
    howItWorks: "The AI performs a multi-step process: it analyzes competitor content to formulate a winning outline, infers your brand voice from your URL, writes the full article following SEO best practices, and then runs a humanization pass to improve flow and reduce AI-like patterns."
  },
  {
    icon: Network,
    title: "Strategy Builder",
    description: "Your secret weapon for search engine dominance. This tool creates a complete 'Pillar and Cluster' content model to build topical authority and own entire categories of keywords.",
    features: [
      {
        title: "Pillar & Cluster Model",
        description: "Generates one main 'Pillar' guide and several supporting 'Cluster' articles to cover a topic exhaustively."
      },
      {
        title: "Dynamic Difficulty Analysis",
        description: "The AI assesses keyword competition to recommend an appropriate number of cluster topics needed to rank effectively."
      },
      {
        title: "Ranking Probability",
        description: "Get an initial estimate of your chances to rank based on the generated strategy and the assessed keyword competition."
      },
      {
        title: "Increase Probability",
        description: "Use this to have the AI add more in-depth topics and specific on-page/off-page SEO actions, boosting your ranking chance to over 90%."
      }
    ],
    bestPractices: [
      "Always start here for new topics. It provides the roadmap for your entire content effort, ensuring every article serves a strategic purpose.",
      "The 'Pillar and Cluster' model signals to Google that you are an authority. By covering a subject from multiple angles, you build trust and rank for many keywords.",
      "Even if you don't write every suggested article, the on-page and off-page SEO ideas from the 'Increase Probability' feature are an invaluable expert checklist."
    ],
    howItWorks: "The AI simulates a SERP analysis for your keyword, identifying user intent and common themes from top-ranking content to build the initial plan. The 'Increase Probability' button triggers a second, more intensive AI flow that acts as an expert consultant to find gaps and opportunities, adding more depth and actionable SEO tasks."
  },
  {
    icon: Search,
    title: "Keyword Tools",
    description: "Get a comprehensive SEO analysis for any keyword, find high-potential content opportunities, and manage your best ideas.",
    features: [
      {
        title: "Detailed Keyword Analysis",
        description: "Enter a topic to receive a full breakdown including Keyword Difficulty, Search Intent, Global Search Volume, and a 12-month trend chart."
      },
      {
        title: "Country Volume Split",
        description: "See the estimated search volume for the top 5 countries, helping you tailor content to a global audience."
      },
      {
        title: "Related Keywords & Saved List",
        description: "Discover 10-15 related keywords with volume and competition data. Save your best ideas to a dedicated list for future use."
      },
      {
        title: "Generate Ideas & Write",
        description: "From your saved list, instantly generate 7 blog titles for any keyword and send your chosen title directly to the AI Blog Writer."
      }
    ],
    bestPractices: [
      "Use the Keyword Difficulty score to find opportunities. Targeting keywords with scores under 40 is a great way to gain initial traction.",
      "Check the Search Intent. If it's 'Informational', a how-to guide or explainer article is best. If it's 'Commercial', a product review or comparison post will perform better.",
      "Don't just look at search volume. A lower-volume, high-intent keyword can often be more valuable than a generic, high-volume one.",
      "Use the 'Saved Keywords' list as your content idea bank. When you need inspiration, generate ideas from a saved term to brainstorm angles you might not have considered."
    ],
    howItWorks: "The 'Discover Keywords' flow queries the AI to act as an expert SEO tool, returning a structured data object with difficulty, volume, intent, and trend data. The 'Generate Ideas' flow uses a creative prompt to brainstorm a variety of headline styles based on your chosen keyword."
  },
  {
    icon: GaugeCircle,
    title: "Content Analysis Tools",
    description: "Before you publish, run these checks to ensure your content is high-quality, original, and optimized to perform.",
    features: [
      {
        title: "Check AI Score",
        description: "Estimates the likelihood (0-100%) that the content was AI-generated, highlighting specific AI-like phrases. Lower scores are better."
      },
      {
        title: "Check Plagiarism Score",
        description: "Scans the text for potential plagiarism against its knowledge base, providing a score and highlighting copied segments."
      },
      {
        title: "Check On-Page SEO Score",
        description: "Analyzes the content against the primary keyword, checking for its presence in the title, headings, and body. Provides actionable feedback."
      },
      {
        title: "Detailed Feedback",
        description: "Each analysis tool provides not just a score, but a justification and a list of specific areas to improve."
      }
    ],
    bestPractices: [
      "Aim for an AI Score Below 30%. While not a perfect science, a lower score correlates with more natural, engaging writing. Use suggestions and the 'Humanize It' tool to improve.",
      "Treat a Plagiarism Score above 10-15% seriously. Use the 'Rewrite (Plagiarism-Free)' tool to fix any problematic sections and protect your site's reputation.",
      "Use the SEO Score as a checklist. Don't just look at the number. Read the 'Areas for Improvement' and manually edit your content to address them."
    ],
    howItWorks: "Each check is a dedicated AI flow with a specialized prompt. The AI is instructed to act as an expert in a specific domain (e.g., an SEO analyst or a plagiarism checker) and return a structured analysis based on a set of predefined rules and scoring guidelines."
  },
  {
    icon: Wand2,
    title: "Content Refinement Tools",
    description: "Improve your generated or edited content with powerful, one-click refinement tools that address specific quality issues.",
    features: [
      {
        title: "Humanize It",
        description: "Your most powerful tool against AI detection. It rewrites the text to have more varied sentence structure and vocabulary, significantly lowering the AI score."
      },
      {
        title: "Rewrite (Plagiarism-Free)",
        description: "If the plagiarism score is high, this tool rewrites the entire article to be original while preserving the core meaning and keywords."
      },
      {
        title: "Enhance SEO Score",
        description: "Takes the feedback from the SEO analysis and automatically rewrites the content to fix the issues and improve the score."
      },
      {
        title: "Iterative Improvement",
        description: "You can run tools like 'Humanize It' multiple times. Each pass makes the text more sophisticated."
      }
    ],
    bestPractices: [
      "Use 'Humanize It' as the final step. After you are happy with the content's substance and structure, use this as the perfect finishing touch.",
      "Use 'Rewrite (Plagiarism-Free)' for substantial overhauls. It's best used when the plagiarism score is high, as it will fundamentally change sentences.",
      "Always run an 'On-Page SEO' check first, then use 'Enhance SEO Score' to get an automated first-pass at fixing optimization issues."
    ],
    howItWorks: "The 'Humanize It' flow uses an advanced prompt with instructions to increase 'perplexity' and 'burstiness'—key metrics used by AI detectors. The 'Rewrite' and 'Enhance SEO' flows use multi-step processes to deconstruct, rewrite, and reconstruct content based on specific goals."
  }
];


const FeatureDetailCard = ({ title, description }: { title: string; description: string; }) => (
    <div className="p-4 rounded-lg bg-card/50 border border-border/50">
        <h4 className="font-semibold text-card-foreground">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
    </div>
);


export default function DocsPage() {
  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 flex items-center justify-center min-h-[calc(100vh-80px)]">
      <Carousel className="w-full max-w-4xl" opts={{ loop: true }}>
        <CarouselContent>
          {docsContent.map((doc, index) => (
            <CarouselItem key={index}>
              <div className="p-1">
                <Card className="shadow-2xl bg-gradient-to-br from-card to-background">
                  <CardHeader className="text-center p-8">
                    <doc.icon className="mx-auto h-12 w-12 text-primary mb-4" />
                    <CardTitle className="text-4xl font-extrabold tracking-tight">{doc.title}</CardTitle>
                    <CardDescription className="text-lg text-muted-foreground max-w-2xl mx-auto">{doc.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-8 px-8 pb-8">
                    
                    <div>
                      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Workflow className="h-5 w-5 text-primary"/> Key Features</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {doc.features.map((feature, fIndex) => (
                           <FeatureDetailCard key={fIndex} title={feature.title} description={feature.description} />
                        ))}
                      </div>
                    </div>

                    <Separator />
                    
                    <div>
                      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500"/> Best Practices</h3>
                      <ul className="space-y-3">
                        {doc.bestPractices.map((practice, pIndex) => (
                           <li key={pIndex} className="flex items-start gap-3">
                                <Lightbulb className="h-5 w-5 mt-1 text-yellow-400 flex-shrink-0"/>
                                <span className="text-muted-foreground">{practice}</span>
                           </li>
                        ))}
                      </ul>
                    </div>
                    
                    <Separator />

                    <div>
                      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-blue-400"/> How It Works</h3>
                       <p className="text-muted-foreground bg-card/50 p-4 rounded-lg border border-border/50">{doc.howItWorks}</p>
                    </div>

                  </CardContent>
                </Card>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="ml-[-50px] h-10 w-10" />
        <CarouselNext className="mr-[-50px] h-10 w-10" />
      </Carousel>
    </div>
  );
}
