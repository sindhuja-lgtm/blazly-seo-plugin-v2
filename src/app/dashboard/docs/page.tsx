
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
import { BookText, PenTool, Network, Search, GaugeCircle, Wand2, Lightbulb, Workflow, CheckCircle, BrainCircuit, LayoutList, FolderClock, Share2 } from 'lucide-react';

const docsContent = [
  {
    icon: PenTool,
    title: "AI Blog Writer",
    description: "The core of the application. This tool generates complete, SEO-friendly blog posts from your inputs. It's designed to create content that is not just written, but strategically crafted to outperform competitors.",
    features: [
      {
        title: "Core Inputs",
        description: "Provide a Blog Title, Primary/Secondary Keywords, Tone, and Target Word Count to guide the AI."
      },
      {
        title: "Reference URLs",
        description: "Input competitor URLs. The AI analyzes their structure, key topics, and headings to find content gaps and create a superior outline."
      },
      {
        title: "Branded Voice (Your Product URL)",
        description: "Provide your product's URL to have the AI write from your company's perspective, subtly positioning your solution within a thought-leadership context."
      },
      {
        title: "Knowledge Base (Brain) Integration",
        description: "Upload internal documents or guidelines as a .txt file to give the AI specific knowledge about your products or services, ensuring factual accuracy and brand alignment."
      }
    ],
    bestPractices: [
      "Use 'Storytelling' or 'Casual' tones to improve E-E-A-T (Experience, Expertise, Authoritativeness, Trust) signals, which search engines value.",
      "Be specific with your keywords. 'How to start a boutique for vintage clothing' is far more effective than just 'ecommerce'.",
      "Always use Reference URLs with the top-ranking articles for your keyword. The AI uses them to build a strategically superior article.",
      "If writing for your company, use the 'Your Product URL' and 'Knowledge Base' features to create truly unique, on-brand content."
    ],
    howItWorks: "The AI performs a multi-step process: it analyzes competitor content to formulate a winning outline, infers your brand voice from your URL and knowledge base, writes the full article following SEO best practices, and then runs a humanization pass to improve flow and reduce AI-like patterns."
  },
  {
    icon: BrainCircuit,
    title: "The Brain: Your Knowledge Base",
    description: "Your personal content repository. Scrape, format, and edit content from any URL to build a centralized knowledge base that powers your AI-generated content.",
    features: [
      {
        title: "Web Content Scraper",
        description: "Enter any URL to automatically fetch the main content from the page, stripping away ads, navigation, and other clutter."
      },
      {
        title: "AI-Powered Formatting",
        description: "The scraped HTML is passed through an AI flow that cleans, formats, and restructures it into clean, readable, and semantically correct HTML."
      },
      {
        title: "Rich Text Editor",
        description: "Edit the scraped content directly in a familiar, Google Docs-like interface."
      },
      {
        title: "Save & Load Knowledge",
        description: "Save the refined content to your personal knowledge base. You can then load, view, and delete saved items directly from the Brain interface."
      }
    ],
    bestPractices: [
      "Use the Brain to save information about your products, services, company history, and key differentiators.",
      "Scrape and save key industry articles, statistics, or research papers to create a repository of facts you can easily reference.",
      "Before starting a new blog post, check your Brain for relevant content that can be used as context for the AI writer."
    ],
    howItWorks: "The Brain uses a two-step process. First, a server-side function scrapes the raw HTML from a URL. Second, that HTML is passed to a dedicated Genkit AI flow that is prompted to act as an expert HTML formatter, returning clean, structured content to the editor."
  },
   {
    icon: LayoutList,
    title: "My Blogs: Your Content Hub",
    description: "This is where all your generated and saved blog posts live. It's your central hub for editing, managing, and publishing your content.",
    features: [
      {
        title: "View All Blogs",
        description: "See a card-based view of all your saved posts, with details like title, creation date, and tone."
      },
      {
        title: "Full-Featured Editor",
        description: "Clicking 'Edit' opens a dedicated page where you can modify the title, meta tags, and the full HTML content of your blog."
      },
      {
        title: "Download as Word",
        description: "Export any blog post as a .doc file for offline editing, sharing with team members, or archiving."
      },
      {
        title: "Direct Publishing",
        description: "If you have CMS integrations set up, you can publish your posts directly to Webflow or WordPress from the editor page."
      }
    ],
    bestPractices: [
      "After generating a blog, always save it. This moves it to 'My Blogs' where you can refine it further before publishing.",
      "Use the editor to manually tweak the AI's output. While powerful, the AI's content is a starting point—your personal touch makes it unique.",
      "Regularly review your saved blogs to see what content you have on hand, which can inspire new ideas or updates."
    ],
    howItWorks: "'My Blogs' is powered by Firestore. Each blog post is a document in a secure 'blogs' collection, queryable only by the user who created it. The editor page allows for direct updates to these documents."
  },
  {
    icon: Search,
    title: "Keyword & Strategy Tools",
    description: "Get a comprehensive SEO analysis, discover content opportunities, build strategic content plans, and manage your best ideas.",
    features: [
      {
        title: "Detailed Keyword Analysis",
        description: "Enter a topic to receive a full breakdown including Keyword Difficulty, Search Intent, and Global Search Volume."
      },
      {
        title: "Saved Keywords & Idea Generation",
        description: "Save your best ideas to a dedicated list. From there, instantly generate 7 unique blog titles for any keyword."
      },
      {
        title: "Pillar & Cluster Strategy Builder",
        description: "Generates a full content plan with one main 'Pillar' guide and several supporting 'Cluster' articles to build topical authority."
      },
      {
        title: "Enhance Strategy to 90%+",
        description: "Turn a basic plan into an expert-level strategy. The AI adds more in-depth topics and actionable on-page/off-page SEO tasks."
      }
    ],
    bestPractices: [
      "Start with 'Discover Keywords' to find low-competition opportunities (difficulty < 40).",
      "Use the 'Strategy Builder' for your most important keywords to create a roadmap for dominating that topic.",
      "Always use the 'Enhance Strategy' button. The expert-level suggestions it provides are invaluable for ranking in competitive niches.",
      "Use the 'Saved Keywords' list as your content idea bank. When you need inspiration, generate ideas from a saved term."
    ],
    howItWorks: "The 'Discover Keywords' and 'Strategy Builder' features use specialized AI flows that are prompted to act as expert SEO tools (like Ahrefs or SEMrush), returning structured data. Enhancing a strategy triggers a second, more intensive AI flow that acts as a consultant to find gaps and add depth."
  },
    {
    icon: FolderClock,
    title: "Saved & Deployable Strategies",
    description: "Save your content blueprints and execute them with a powerful, automated workflow. This is where strategy turns into action.",
    features: [
      {
        title: "Save & View Strategies",
        description: "All strategies you create are saved to this page, allowing you to review your content plans at any time."
      },
      {
        title: "One-Click Execution",
        description: "Click 'Execute Strategy' to move a saved plan to the Deploy page, preparing it for automated content generation."
      },
      {
        title: "The Deploy Page",
        description: "This is your mission control center for a specific strategy. It lists every planned article (pillar and cluster) with its status."
      },
      {
        title: "Automated Generation Workflow",
        description: "Click 'Generate All' to have the AI write every pending article in the strategy, one by one. The AI automatically humanizes, optimizes for SEO, and saves each post."
      }
    ],
    bestPractices: [
      "After building and enhancing a strategy, save it. Then, navigate here to begin the content creation process.",
      "Before clicking 'Generate All', use the 'Use Brain' feature on the Deploy page. This provides crucial context to the AI, making the entire batch of articles more accurate and on-brand.",
      "Once an article is generated, you can click 'View' to be taken to its dedicated editor page in 'My Blogs' for final review."
    ],
    howItWorks: "Executing a strategy creates a 'deploy' document in Firestore. The 'Generate All' button iterates through the topics in this document, triggering a comprehensive, multi-step AI mutation for each one that includes generation, humanization, and SEO enhancement before saving the final result."
  },
  {
    icon: Wand2,
    title: "Content Quality Suite",
    description: "A suite of powerful analysis and refinement tools to ensure your content is high-quality, original, and optimized to perform before you publish.",
    features: [
      {
        title: "Check AI Score",
        description: "Estimates the likelihood (0-100%) that the content was AI-generated, highlighting specific AI-like phrases. A lower score is better."
      },
      {
        title: "Check Plagiarism Score",
        description: "Scans the text for potential plagiarism, providing a score and highlighting any segments that appear to be copied."
      },
      {
        title: "Check On-Page SEO Score",
        description: "Analyzes the content against its primary keyword, checking for presence in the title, headings, and body, and provides actionable feedback."
      },
      {
        title: "One-Click Refinement Tools",
        description: "'Humanize It' rewrites text to sound less robotic. 'Rewrite (Plagiarism-Free)' fixes copied content. 'Enhance SEO' automatically applies the SEO tool's suggestions."
      }
    ],
    bestPractices: [
      "Run 'Humanize It' as your final step. After the content is factually and structurally correct, use this as a finishing touch. You can run it multiple times for better results.",
      "Use 'Rewrite (Plagiarism-Free)' only if the plagiarism score is high, as it will fundamentally change sentences.",
      "For SEO, always run the 'Check On-Page SEO' analysis first, then use 'Enhance SEO' to get an automated first pass at fixing optimization issues."
    ],
    howItWorks: "Each check and refinement tool is a dedicated AI flow with a specialized prompt. The AI is instructed to act as an expert (e.g., an SEO analyst) and return a structured analysis or a rewritten version of the text based on a set of predefined rules."
  },
  {
    icon: Share2,
    title: "CMS Integrations",
    description: "Connect directly to your Webflow or WordPress site to streamline your publishing workflow, sending content from your editor to your live site in just a few clicks.",
    features: [
      {
        title: "Webflow Integration",
        description: "Connect using your Webflow API Key and Site ID. Publish content directly to any of your CMS collections."
      },
      {
        title: "WordPress Integration",
        description: "Connect using your Site URL, WordPress Username, and an Application Password. Publish content as a 'Draft' or 'Published' post."
      },
      {
        title: "Dynamic Field Mapping (Webflow)",
        description: "When publishing to Webflow, you can map your blog's content, meta title, and meta description to the specific fields in your collection."
      },
      {
        title: "Secure Credential Verification",
        description: "Before saving, the application makes a lightweight API call to your CMS to verify that the provided credentials are valid and have the correct permissions."
      }
    ],
    bestPractices: [
      "For WordPress, it's highly recommended to create a dedicated user with an 'Editor' role specifically for this integration, rather than using your main admin account.",
      "Always generate an 'Application Password' in WordPress for authentication. Do not use your main login password.",
      "When publishing to Webflow, always map the 'Main Content' field to a Rich Text field in your collection for the best results.",
      "Publishing content creates it as a 'Draft' in your CMS by default. This gives you a chance for a final review on your site before making it live."
    ],
    howItWorks: "Integrations are handled by server-side Genkit flows that make secure API calls to the respective CMS platforms (Webflow REST API or WordPress REST API). Your credentials are saved securely in Firestore and are only accessible by you."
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
                  <CardContent className="space-y-6 px-8 pb-8">
                    
                    <div>
                      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Workflow className="h-5 w-5 text-primary"/> Key Features</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {doc.features.map((feature, fIndex) => (
                           <FeatureDetailCard key={fIndex} title={feature.title} description={feature.description} />
                        ))}
                      </div>
                    </div>
                    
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
                    
                    <div>
                      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><BookText className="h-5 w-5 text-blue-400"/> How It Works</h3>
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
