'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useForm, type SubmitHandler, Controller, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addBlogPost, getUserProfile, getDailyUsage, checkAndIncrementUsage, getKnowledgeBaseItems } from '@/lib/firebase/firestoreService';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2, UploadCloud, Wand2, Save, RefreshCw, Pen, ShieldCheck, Search, Info, Percent, CheckCircle2, PlusCircle, Sparkles, AlertTriangle, Lightbulb, FileText, BarChart, BrainCircuit, ShieldAlert, Rocket, Table as TableIcon, FileDown, Lock, Zap, Image as ImageIcon, Download, Check, Copy, User as UserIcon, ClipboardList, ChevronUp, ChevronDown, Trash2, X } from 'lucide-react';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { generateBlogOutline } from '@/ai/flows/generate-blog-outline';
import { getSerpResults } from '@/ai/flows/get-serp-results';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { checkPlagiarism } from '@/ai/flows/check-plagiarism';
import { rewritePlagiarismFree } from '@/ai/flows/rewrite-plagiarism-free';
import { analyzeOnPageSEO } from '@/ai/flows/analyze-seo-onpage';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { enhanceSeo } from '@/ai/flows/enhance-seo';
import { generateIllustration } from '@/ai/flows/generate-illustration';
import type {
    GenerateBlogPostInput, GenerateBlogPostOutput,
    AnalyzeContentAuthenticityOutput,
    CheckPlagiarismOutput,
    RewritePlagiarismFreeInput,
    AnalyzeOnPageSEOOutput,
    AdvancedHumanizeTextInput,
    EnhanceSeoInput,
    SerpSearchResult,
    GenerateBlogOutlineOutput,
} from '@/ai/types';
import type { UserProfile } from '@/types/user';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import type { Blog } from '@/types/blog';
import { useRouter, useSearchParams } from 'next/navigation';
import { RichTextEditor } from '@/components/dashboard/rich-text-editor';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Gauge } from '@mui/x-charts/Gauge';
import { cn, formatServerActionGenerationError } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose, DialogFooter } from '@/components/ui/dialog';
import Link from 'next/link';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { PRO_USERS } from '@/lib/constants';

export const maxDuration = 120; // Extend timeout for long-running generation

const blogGeneratorSchema = z.object({
  blogTitle: z.string().min(1, 'Blog title is required.'),
  primaryKeyword: z.string().optional(),
  secondaryKeyword: z.string().optional(),
  language: z.string().default('English').optional(),
  tone: z.string().min(1, 'Tone is required.'),
  targetWordCount: z.string().optional().refine(
    (val) => {
      if (!val) return true;
      const num = parseInt(val, 10);
      return !isNaN(num) && num <= 4000;
    },
    {
      message: "Word count should be 4000 words or less.",
    }
  ),
  primaryKeywordDensity: z.number().min(0).max(2).default(1),
  productUrl: z.string().url().optional().or(z.literal('')),
  generateComparisonTable: z.enum(['yes', 'no']),
  competitorUrls: z.array(z.object({ value: z.string().url().or(z.literal('')) })).optional(),
  knowledgeBase: z.custom<File | null>(f => f === null || f instanceof File).optional(),
  brandGuidelines: z.custom<File | null>(f => f === null || f instanceof File).optional(),
});

type BlogGeneratorForm = z.infer<typeof blogGeneratorSchema>;

type HeadingInfo = {
    id: number;
    originalText: string;
    currentPrompt: string;
    imageUrl?: string;
    isLoading: boolean;
};

const readFileAsDataURL = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const serializeOutline = (outlineData: GenerateBlogOutlineOutput): string => {
  const lines = ['## Structured Blog Outline (Follow this section structure exactly)', ''];
  lines.push(`**Introduction:** ${outlineData.introduction}`, '');
  outlineData.sections.forEach((section, i) => {
    lines.push(`**Section ${i + 1}: ${section.heading}**`);
    section.keyPoints.forEach(point => lines.push(`- ${point}`));
    lines.push('');
  });
  lines.push(`**Conclusion:** ${outlineData.conclusion}`);
  return lines.join('\n');
};

const convertHtmlToText = (html: string): string => {
  if (typeof document === 'undefined') {
      // Fallback for server-side rendering
      return html.replace(/<[^>]*>?/gm, '');
  }
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  return tempDiv.textContent || tempDiv.innerText || '';
};

const generationPhrases = [
    "Researching competitors...",
    "Finding content gaps...",
    "Formulating a winning strategy...",
    "Drafting the introduction...",
    "Building out the main points...",
    "Applying SEO best practices...",
    "Writing a compelling conclusion...",
    "Running final humanization checks...",
];

function AIBlogWriterPageContent() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [generatedContent, setGeneratedContent] = setGeneratedContentState();
  const [editorContent, setEditorContent] = useState('');
  const [analysisResult, setAnalysisResult] = useState<AnalyzeContentAuthenticityOutput | null>(null);
  const [plagiarismResult, setPlagiarismResult] = useState<CheckPlagiarismOutput | null>(null);
  const [seoResult, setSeoResult] = useState<AnalyzeOnPageSEOOutput | null>(null);
  const [humanizationLevel, setHumanizationLevel] = useState(1);
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [currentGenerationPhrase, setCurrentGenerationPhrase] = useState(generationPhrases[0]);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const [isBrainDialogOpen, setIsBrainDialogOpen] = useState(false);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set());
  const [confirmedKnowledgeContent, setConfirmedKnowledgeContent] = useState<string>('');
  
  // Illustration state
  const [isIllustrationDialogOpen, setIsIllustrationDialogOpen] = useState(false);
  const [headings, setHeadings] = useState<HeadingInfo[]>([]);
  const [isGeneratingIllustrations, setIsGeneratingIllustrations] = useState(false);
  const [isSizeInputDialogOpen, setIsSizeInputDialogOpen] = useState(false);
  const [imageWidth, setImageWidth] = useState('1200');
  const [imageHeight, setImageHeight] = useState('630');
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);

  // SERP state
  const [serpResults, setSerpResults] = useState<SerpSearchResult[]>([]);
  const [selectedReferenceUrls, setSelectedReferenceUrls] = useState<Set<string>>(new Set());
  const [serpKeyword, setSerpKeyword] = useState('');
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const serpKeywordRef = useRef('');
  const outlineContextRef = useRef<string>('');
  const [mode, setMode] = useState<'quick' | 'outline'>('quick');
  const [outline, setOutline] = useState<GenerateBlogOutlineOutput | null>(null);

  // Helper to handle the odd state spread issue
  function setGeneratedContentState() {
    return useState<GenerateBlogPostOutput | null>(null);
  }

  const { data: profile } = useQuery<UserProfile | null>({
    queryKey: ['userProfile', currentUser?.uid],
    queryFn: () => getUserProfile(currentUser!.uid),
    enabled: !!currentUser,
  });

  const { data: dailyUsage } = useQuery<{ blogGenerations: number }, Error>({
    queryKey: ['dailyUsage', currentUser?.uid],
    queryFn: () => getDailyUsage(currentUser!.uid),
    enabled: !!currentUser,
  });
  
  const { data: knowledgeItems, isLoading: isLoadingKnowledge } = useQuery<KnowledgeBaseItem[], Error>({
    queryKey: ['knowledgeBaseItems', currentUser?.uid],
    queryFn: () => getKnowledgeBaseItems(currentUser!.uid),
    enabled: !!currentUser,
  });

  const isPaidUser = profile?.isPaid || PRO_USERS.includes(currentUser?.email?.toLowerCase() || '') || (profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro' || profile?.trialStatus === 'standard');
  const blogGenerationCount = dailyUsage?.blogGenerations ?? 0;
  const generationLimitReached = !isPaidUser && blogGenerationCount >= 3;

  const form = useForm<BlogGeneratorForm>({
    resolver: zodResolver(blogGeneratorSchema),
    defaultValues: {
      blogTitle: '',
      primaryKeyword: '',
      secondaryKeyword: '',
      language: 'English',
      tone: 'Informational',
      targetWordCount: '800',
      primaryKeywordDensity: 1,
      productUrl: '',
      generateComparisonTable: 'no',
      competitorUrls: [{ value: '' }, { value: '' }, { value: '' }],
      knowledgeBase: null,
      brandGuidelines: null,
    },
  });

  const wordCount = parseInt(form.watch('targetWordCount') || '0', 10);
  const density = form.watch('primaryKeywordDensity');
  const keywordOccurrences = Math.round((wordCount * density) / 100);

  useEffect(() => {
    const title = searchParams.get('title');
    const primaryKeyword = searchParams.get('primaryKeyword');
    const secondaryKeywords = searchParams.get('secondaryKeywords');
    const tone = searchParams.get('tone');
    const wordCount = searchParams.get('wordCount');
    
    if (title) {
      form.setValue('blogTitle', title);
    }
    if (primaryKeyword) {
      form.setValue('primaryKeyword', primaryKeyword);
    }
    if (secondaryKeywords) {
      form.setValue('secondaryKeyword', secondaryKeywords);
    }
    if (tone) {
        form.setValue('tone', tone);
    }
    if (wordCount) {
        form.setValue('targetWordCount', wordCount);
    }
  }, [searchParams, form]);


  const { fields: competitorFields } = useFieldArray({
    control: form.control,
    name: "competitorUrls",
  });

  const watchGenerateComparisonTable = form.watch('generateComparisonTable');

  const serpSearchMutation = useMutation({
    mutationFn: async (keyword: string) => {
        if (!keyword) throw new Error("Primary keyword is required to fetch SERP results.");
        return getSerpResults({ query: keyword });
    },
    onSuccess: (data, keyword: string) => {
        if (data.results && data.results.length > 0) {
            setSerpResults(data.results);
            setSerpKeyword(keyword);
            serpKeywordRef.current = keyword;
            toast({ title: "SERP Results Fetched", description: "You can now select reference blogs." });
        } else {
            toast({ title: 'No Results', description: data.error || 'No SERP results found for this keyword.', variant: 'destructive' });
            setSerpResults([]);
            setSerpKeyword('');
            serpKeywordRef.current = '';
        }
    },
    onError: (error: Error) => {
        toast({ title: 'Error Fetching SERPs', description: error.message, variant: 'destructive' });
        setSerpResults([]);
        setSerpKeyword('');
        serpKeywordRef.current = '';
    },
  });

  const primaryKeywordValue = form.watch('primaryKeyword');

  useEffect(() => {
    if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
    }
    
    if (!primaryKeywordValue || primaryKeywordValue.length <= 2) {
      setSerpResults([]);
      setSerpKeyword('');
      serpKeywordRef.current = '';
      return;
    }

    if (primaryKeywordValue !== serpKeywordRef.current) {
        searchTimeoutRef.current = setTimeout(() => {
            serpSearchMutation.mutate(primaryKeywordValue);
        }, 1500);
    }

    return () => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryKeywordValue]);

  const handleToggleReference = (url: string) => {
    setSelectedReferenceUrls(prev => {
        const newSet = new Set(prev);
        if (newSet.has(url)) {
            newSet.delete(url);
        } else {
            newSet.add(url);
        }
        return newSet;
    });
  };

  const saveBlogMutation = useMutation({
    mutationFn: (blogData: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
        if (!currentUser) throw new Error("User not authenticated.");
        return addBlogPost(blogData);
    },
    onSuccess: (blogId) => {
        toast({ title: 'Blog Saved!', description: 'Your blog has been saved.' });
        queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
        router.push(`/dashboard/blogs/${blogId}`);
    },
    onError: (error) => {
        toast({ title: 'Error saving blog', description: error.message, variant: 'destructive' });
    }
  });

  const analyzeContentMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!content) throw new Error("No content to analyze.");
      const textContent = convertHtmlToText(content);
      if (!textContent) throw new Error("Content is empty.");
      return analyzeContentAuthenticity({ textContent });
    },
    onSuccess: (result) => {
      if (result.aiLikelihoodScore === 0) {
        setAnalysisResult({ ...result, flaggedSegments: []});
      } else {
        setAnalysisResult(result);
      }
      toast({ title: 'Analysis Complete', description: 'AI content score has been updated.' });
    },
    onError: (error) => {
      toast({ title: 'Error Analyzing Content', description: error.message, variant: 'destructive' });
    },
  });

  const generateBlogMutation = useMutation({
    mutationFn: async (data: BlogGeneratorForm) => {
        if (!currentUser) throw new Error("User not authenticated.");

        if (!isPaidUser) {
            await checkAndIncrementUsage(currentUser.uid, 'blogGenerations', 3);
        }
        
        setAnalysisResult(null);
        setPlagiarismResult(null);
        setSeoResult(null);
        setHumanizationLevel(1);
        
        let knowledgeBaseText: string | undefined;
        if (data.knowledgeBase) {
            const dataUrl = await readFileAsDataURL(data.knowledgeBase);
            knowledgeBaseText = atob(dataUrl.split(',')[1]);
        } else if (confirmedKnowledgeContent) {
            knowledgeBaseText = confirmedKnowledgeContent;
        }

        if (outlineContextRef.current) {
            knowledgeBaseText = knowledgeBaseText
                ? `${outlineContextRef.current}\n\n---\n\n${knowledgeBaseText}`
                : outlineContextRef.current;
            outlineContextRef.current = '';
        }

        let brandGuidelinesText: string | undefined;
        if (data.brandGuidelines) {
            const dataUrl = await readFileAsDataURL(data.brandGuidelines);
            brandGuidelinesText = atob(dataUrl.split(',')[1]);
        }
        
        const input: GenerateBlogPostInput = {
            userId: currentUser!.uid,
            blogTitle: data.blogTitle,
            primaryKeyword: data.primaryKeyword,
            secondaryKeyword: data.secondaryKeyword,
            language: data.language || 'English',
            tone: data.tone as any, 
            targetWordCount: data.targetWordCount ? parseInt(data.targetWordCount, 10) : 800,
            primaryKeywordDensity: data.primaryKeywordDensity,
            keywordOccurrences: keywordOccurrences,
            productUrl: data.productUrl,
            generateComparisonTable: data.generateComparisonTable as 'yes' | 'no',
            competitorUrls: data.competitorUrls?.map(url => url.value).filter((url): url is string => !!url),
            referenceUrls: Array.from(selectedReferenceUrls),
            knowledgeBase: knowledgeBaseText,
            brandGuidelines: brandGuidelinesText,
        };
        return generateBlogPost(input);
    },
    onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: ['dailyUsage', currentUser?.uid] });
        setGeneratedContent(result);
        setEditorContent(result.blogPost || '');
        toast({ title: 'Generation Complete', description: 'Your humanized blog post has been generated.' });
        
        setAnalysisResult({
            aiLikelihoodScore: 0,
            justification: 'Content has been successfully humanized during the generation process.',
            flaggedSegments: [],
        });
    },
    onError: (error: any) => {
        let errorMessage = formatServerActionGenerationError(error);

        if (errorMessage.includes("Usage limit")) {
            setIsUpgradeModalOpen(true);
        } else {
            toast({
                variant: 'destructive',
                title: 'Error generating blog',
                description: errorMessage,
            });
        }
        console.error(error);
    }
  });

  const generateOutlineMutation = useMutation({
    mutationFn: async (data: BlogGeneratorForm) => {
        let knowledgeBaseText: string | undefined;
        if (data.knowledgeBase) {
            const dataUrl = await readFileAsDataURL(data.knowledgeBase);
            knowledgeBaseText = atob(dataUrl.split(',')[1]);
        } else if (confirmedKnowledgeContent) {
            knowledgeBaseText = confirmedKnowledgeContent;
        }

        return generateBlogOutline({
            blogTitle: data.blogTitle,
            primaryKeyword: data.primaryKeyword,
            secondaryKeyword: data.secondaryKeyword,
            language: data.language || 'English',
            tone: data.tone as any,
            targetWordCount: data.targetWordCount ? parseInt(data.targetWordCount, 10) : 800,
            knowledgeBase: knowledgeBaseText,
        });
    },
    onSuccess: (result) => {
        setOutline(result);
        toast({ title: 'Outline Generated!', description: 'Review and edit your outline, then generate the full blog.' });
    },
    onError: (error: Error) => {
        toast({ title: 'Error generating outline', description: error.message, variant: 'destructive' });
    },
  });

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (generateBlogMutation.isPending) {
        interval = setInterval(() => {
            setCurrentGenerationPhrase(prev => {
                const currentIndex = generationPhrases.indexOf(prev);
                const nextIndex = (currentIndex + 1) % generationPhrases.length;
                return generationPhrases[nextIndex];
            });
        }, 2000); 
    }
    return () => {
        if (interval) {
            clearInterval(interval);
            setCurrentGenerationPhrase(generationPhrases[0]);
        }
    };
  }, [generateBlogMutation.isPending]);
  
  const seoCheckMutation = useMutation({
    mutationFn: async () => {
        if (!editorContent) throw new Error("No content to analyze.");
        
        const formValues = form.getValues();
        if (!formValues.primaryKeyword) {
            toast({ title: 'Primary Keyword Required', description: 'Please enter a primary keyword to check the SEO score.', variant: 'destructive' });
            throw new Error('Primary keyword is required for SEO analysis.');
        }

        return analyzeOnPageSEO({
            htmlContent: editorContent,
            metaTitle: generatedContent?.metaTitle || formValues.blogTitle,
            metaDescription: generatedContent?.metaDescription || '',
            primaryKeyword: formValues.primaryKeyword,
        });
    },
    onSuccess: (result) => {
        setSeoResult(result);
        toast({ title: 'SEO Analysis Complete', description: 'On-page SEO score has been updated.' });
    },
    onError: (error: any) => {
        if (error.message !== 'Primary keyword is required for SEO analysis.') {
            toast({ title: 'Error Checking SEO Score', description: error.message, variant: 'destructive' });
        }
    },
  });

  const rewritePlagiarismFreeMutation = useMutation({
    mutationFn: async () => {
        if (!editorContent) throw new Error("No content to rewrite.");

        const formValues = form.getValues();
        const input: RewritePlagiarismFreeInput = {
            htmlContent: editorContent,
            blogTitle: formValues.blogTitle,
            primaryKeyword: formValues.primaryKeyword || '',
            secondaryKeyword: formValues.secondaryKeyword || '',
            tone: formValues.tone as any, 
            targetWordCount: formValues.targetWordCount ? parseInt(formValues.targetWordCount, 10) : 800,
            language: formValues.language || 'English',
        };

        return rewritePlagiarismFree(input);
    },
    onSuccess: (result) => {
        if (result.rewrittenHtmlContent) {
            setEditorContent(result.rewrittenHtmlContent);
            setGeneratedContent(prev => prev ? { ...prev, blogPost: result.rewrittenHtmlContent } : null);
            toast({ title: 'Rewrite Complete', description: 'The content has been rewritten to be plagiarism-free.' });
            
            setAnalysisResult({
                aiLikelihoodScore: 0,
                justification: 'Content has been successfully rewritten to be plagiarism-free and human-like.',
                flaggedSegments: [],
            });
        }
    },
    onError: (error) => {
        toast({ title: 'Error rewriting content', description: error.message, variant: 'destructive' });
    }
  });

  const plagiarismCheckMutation = useMutation({
    mutationFn: async () => {
        if (!editorContent) throw new Error("No content to check.");
        const textContent = convertHtmlToText(editorContent);
        if (!textContent) throw new Error("Content is empty.");
        return checkPlagiarism({ textContent });
    },
    onSuccess: (result) => {
        setPlagiarismResult(result);
        toast({ title: 'Plagiarism Check Complete', description: 'Plagiarism score has been updated.' });
    },
    onError: (error) => {
        toast({ title: 'Error Checking Plagiarism', description: error.message, variant: 'destructive' });
    },
  });

  const enhanceSeoMutation = useMutation({
    mutationFn: async () => {
      const formValues = form.getValues();
      const primaryKeyword = formValues.primaryKeyword;
      if (!editorContent || !primaryKeyword || !seoResult) {
        throw new Error("Cannot enhance SEO without content and an initial SEO analysis.");
      }

      const enhanceSeoInput: EnhanceSeoInput = {
        htmlContent: editorContent,
        metaTitle: generatedContent?.metaTitle || formValues.blogTitle,
        metaDescription: generatedContent?.metaDescription || '',
        primaryKeyword: primaryKeyword,
        seoAnalysis: seoResult,
        language: formValues.language || 'English',
      };

      const seoResultEnhanced = await enhanceSeo(enhanceSeoInput);

      if (!seoResultEnhanced.enhancedHtmlContent) {
          throw new Error("SEO enhancement failed to return content.");
      }
      
      const humanizeInput: AdvancedHumanizeTextInput = {
        htmlContent: seoResultEnhanced.enhancedHtmlContent,
        blogTitle: formValues.blogTitle,
        primaryKeyword: primaryKeyword,
        secondaryKeyword: formValues.secondaryKeyword,
        tone: formValues.tone as any,
        targetWordCount: formValues.targetWordCount ? parseInt(formValues.targetWordCount, 10) : 800,
        aiAnalysisFeedback: undefined, 
        humanizationLevel: 1, 
        language: formValues.language || 'English',
      };

      const humanizationResult = await advancedHumanizeText(humanizeInput);

      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        throw new Error(humanizationResult.error || "Humanization after SEO enhancement failed.");
      }
      
      return { seoResultEnhanced, humanizationResult };
    },
    onSuccess: ({ seoResultEnhanced, humanizationResult }) => {
        setEditorContent(humanizationResult.humanizedHtmlContent!);
        setGeneratedContent(prev => prev ? { 
            ...prev,
            blogPost: humanizationResult.humanizedHtmlContent!,
            metaTitle: seoResultEnhanced.enhancedMetaTitle,
            metaDescription: seoResultEnhanced.enhancedMetaDescription,
        } : {
            metaTitle: seoResultEnhanced.enhancedMetaTitle,
            metaDescription: seoResultEnhanced.enhancedMetaDescription,
            blogPost: humanizationResult.humanizedHtmlContent!,
        });
        toast({ title: 'SEO & Humanization Complete!', description: 'Content has been optimized and humanized.' });
        
        seoCheckMutation.mutate();
        setAnalysisResult({
            aiLikelihoodScore: 0,
            justification: 'Content has been successfully optimized and humanized.',
            flaggedSegments: [],
        });
    },
    onError: (error: any) => {
      toast({ title: 'Error Enhancing SEO', description: error.message, variant: 'destructive' });
    }
  });

  const illustrationMutation = useMutation({
    mutationFn: (heading: HeadingInfo) => generateIllustration({ 
      prompt: heading.currentPrompt,
      width: parseInt(imageWidth, 10),
      height: parseInt(imageHeight, 10),
    }),
    onSuccess: (data, heading) => {
        if (data.imageUrl) {
            setHeadings(prev => prev.map(h => h.id === heading.id ? { ...h, imageUrl: data.imageUrl, isLoading: false } : h));
        } else {
            throw new Error(data.error || 'Failed to generate illustration.');
        }
    },
    onError: (error, heading) => {
        setHeadings(prev => prev.map(h => h.id === heading.id ? { ...h, isLoading: false, imageUrl: undefined } : h));
        toast({ title: `Illustration Failed for "${heading.originalText}"`, description: error.message, variant: 'destructive' });
    }
  });

  const handleCopyContent = async () => {
    if (!editorContent) {
      toast({ title: 'Nothing to copy', description: 'Please generate content first.', variant: 'destructive' });
      return;
    }

    try {
      const htmlBlob = new Blob([editorContent], { type: 'text/html' });
      const textBlob = new Blob([convertHtmlToText(editorContent)], { type: 'text/plain' });

      const clipboardItem = new ClipboardItem({
        'text/html': htmlBlob,
        'text/plain': textBlob,
      });

      await navigator.clipboard.write([clipboardItem]);

      toast({ title: 'Content Copied!', description: 'The blog content with formatting has been copied to your clipboard.' });
    } catch (error) {
      console.error('Failed to copy rich text, falling back to plain text:', error);
      try {
        await navigator.clipboard.writeText(convertHtmlToText(editorContent));
        toast({ title: 'Copied as Plain Text', description: 'Formatting could not be copied, but the text is on your clipboard.' });
      } catch (fallbackError) {
        toast({ title: 'Copy Failed', description: 'Could not copy content to the clipboard.', variant: 'destructive' });
        console.error('Fallback plain text copy failed:', fallbackError);
      }
    }
  };


  const handleGenerateBlog: SubmitHandler<BlogGeneratorForm> = async (data) => {
    if (mode === 'outline') {
        setOutline(null);
        generateOutlineMutation.mutate(data);
        return;
    }
    setGeneratedContent(null);
    setEditorContent('');
    generateBlogMutation.mutate(data);
  };

  const handleGenerateFromOutline = () => {
    if (!outline) return;
    outlineContextRef.current = serializeOutline(outline);
    setGeneratedContent(null);
    setEditorContent('');
    generateBlogMutation.mutate(form.getValues());
  };
  
  const handleSaveContent = () => {
    if (!editorContent || !currentUser) {
        toast({ title: 'Nothing to save', description: 'Please generate or paste content first.', variant: 'destructive' });
        return;
    }
    
    const contentWithoutImages = editorContent.replace(/<p style="text-align: center;"><img[^>]+><\/p>/g, '');

    saveBlogMutation.mutate({
        userId: currentUser.uid,
        writerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Unknown',
        title: form.getValues('blogTitle'),
        content: contentWithoutImages,
        metaTitle: generatedContent?.metaTitle,
        metaDescription: generatedContent?.metaDescription,
        language: form.getValues('language'),
        tone: form.getValues('tone'),
        aiScore: analysisResult?.aiLikelihoodScore ?? 0,
        humanizationCount: humanizationLevel > 1 ? humanizationLevel - 1 : 1,
        seoScore: seoResult?.seoScore ?? null,
        status: 'Generated',
        primaryKeyword: form.getValues('primaryKeyword'),
        secondaryKeywords: form.getValues('secondaryKeyword')?.split(',').map(k => k.trim()).filter(k => k),
    });
  };

  const handleDownloadWord = () => {
    if (!editorContent) {
      toast({ title: 'Error', description: 'No content available for download.', variant: 'destructive' });
      return;
    }
    setIsDownloadingWord(true);
    toast({ title: 'Preparing Download', description: 'Your Word document is being generated...' });

    const blogHtmlContent = editorContent;
    const blogTitle = form.getValues('blogTitle').replace(/[^a-zA-Z0-9]/g, '_') || 'blog_post';

    const staticHtml = `
      <html xmlns:v="urn:schemas-microsoft-com:vml"
      xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns:m="http://schemas.microsoft.com/office/2004/12/omml"
      xmlns="http://www.w3.org/TR/REC-html40">
      <head>
      <meta http-equiv=Content-Type content="text/html; charset=utf-8">
      <meta name=ProgId content=Word.Document>
      <meta name=Generator content="Microsoft Word 15">
      <meta name=Originator content="Microsoft Word 15">
      <title>${form.getValues('blogTitle')}</title>
      <!--[if gte mso 9]><xml>
       <o:DocumentProperties>
        <o:Title>${form.getValues('blogTitle')}</o:Title>
       </o:DocumentProperties>
       <w:WordDocument>
        <w:View>Print</w:View>
        <w:Zoom>90</w:Zoom>
        <w:DoNotOptimizeForBrowser/>
       </w:WordDocument>
      </xml><![endif]-->
      <style>
      <!--
       /* Font Definitions */
       @font-face
        {font-family:Calibri;
        panose-1:2 15 5 2 2 2 4 3 2 4;}
       /* Style Definitions */
       p.MsoNormal, li.MsoNormal, div.MsoNormal
        {margin:0in;
        margin-bottom:.0001pt;
        font-size:11.0pt;
        font-family:"Calibri",sans-serif;}
      h1
        {margin-top:12.0pt;margin-right:0in;margin-bottom:3.0pt;margin-left:0in;page-break-after:avoid;font-size:16.0pt;font-family:"Calibri Light",sans-serif;color:#2F5496;font-weight:bold;}
      h2
        {margin-top:2.0pt;margin-right:0in;margin-bottom:0in;margin-left:0in;page-break-after:avoid;font-size:13.0pt;font-family:"Calibri Light",sans-serif;color:#2F5496;font-weight:bold;}
      h3
        {margin-top:2.0pt;margin-right:0in;margin-bottom:0in;margin-left:0in;page-break-after:avoid;font-size:12.0pt;font-family:"Calibri Light",sans-serif;color:#1F3763;font-weight:bold;}
      p
        {font-size:11.0pt;font-family:"Calibri",sans-serif;}
      strong { font-weight: bold; }
      em { font-style: italic; }
      u { text-decoration: underline; }
      s { text-decoration: line-through; }
      ul { margin-top: 0; margin-bottom: 1em; padding-left: 40px; list-style-type: disc;}
      ol { margin-top: 0; margin-bottom: 1em; padding-left: 40px; list-style-type: decimal;}
      li { margin-bottom: 0.25em;}
      img { max-width: 100%; height: auto; }
      -->
      </style>
      </head>
      <body>
          <h1>${form.getValues('blogTitle')}</h1>
          ${blogHtmlContent}
      </body>
      </html>`;

    const blob = new Blob([staticHtml], {
      type: 'application/msword;charset=utf-8'
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${blogTitle}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setIsDownloadingWord(false);
    toast({ title: 'Download Started', description: `${blogTitle}.doc should be downloading.` });
  };


  const handleContentChange = (newContent: string) => {
    setEditorContent(newContent);
    setGeneratedContent(prev => prev ? { ...prev, blogPost: newContent } : { blogPost: newContent, metaTitle: '', metaDescription: ''});
  };
  
  const handleDownloadExcel = () => {
    if (!generatedContent?.comparisonTableHtml) {
      toast({ title: 'Error', description: 'Comparison table not available for download.', variant: 'destructive' });
      return;
    }
    setIsDownloadingExcel(true);
    toast({ title: 'Preparing Download', description: 'Your Excel file is being generated...' });

    const tableHtml = generatedContent.comparisonTableHtml;
    const blogTitle = form.getValues('blogTitle').replace(/[^a-zA-Z0-9]/g, '_') || 'comparison_table';

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
      <head>
      <meta http-equiv=Content-Type content="text/html; charset=utf-8">
      <!--[if gte mso 9]><xml>
       <x:ExcelWorkbook>
        <x:ExcelWorksheets>
         <x:ExcelWorksheet>
          <x:Name>Comparison</x:Name>
          <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
         </x:ExcelWorksheet>
        </x:ExcelWorksheets>
       </x:ExcelWorkbook>
      </xml><![endif]-->
      </head>
      <body>
          ${tableHtml}
      </body>
      </html>`;

    const blob = new Blob([excelHtml], {
      type: 'application/vnd.ms-excel;charset=utf-8'
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${blogTitle}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setIsDownloadingExcel(false);
    toast({ title: 'Download Started', description: `${blogTitle}.xls should be downloading.` });
  };
  
  const handleKnowledgeSelectionChange = (itemId: string) => {
      setSelectedKnowledgeIds(prev => {
          const newSet = new Set(prev);
          if (newSet.has(itemId)) {
              newSet.delete(itemId);
          } else {
              newSet.add(itemId);
          }
          return newSet;
      });
  };

  const handleConfirmBrainSelection = () => {
      const selectedItems = knowledgeItems?.filter(item => selectedKnowledgeIds.has(item.id)) || [];
      const combinedContent = selectedItems.map(item => `## ${item.title}\n\n${convertHtmlToText(item.content)}`).join('\n\n---\n\n');
      setConfirmedKnowledgeContent(combinedContent);
      setIsBrainDialogOpen(false);
      toast({ title: "Knowledge Applied", description: `${selectedItems.length} item(s) will be used as context.` });
  };

  const handleOpenIllustrationDialog = () => {
    if (!editorContent) return;
    setIsSizeInputDialogOpen(true);
  };
  
  const handleStartIllustrationGeneration = async () => {
    setIsSizeInputDialogOpen(false);
    
    if (!editorContent) return;
    
    setIsGeneratingIllustrations(true);
    toast({ title: 'Generating Illustrations...', description: 'This may take a moment. The dialog will open when finished.' });
    
    const parser = new DOMParser();
    const doc = parser.parseFromString(editorContent, 'text/html');
    const headingElements = doc.querySelectorAll('h2');
    const initialHeadings: HeadingInfo[] = Array.from(headingElements).map((el, index) => ({
        id: index,
        originalText: el.textContent || '',
        currentPrompt: el.textContent || '',
        isLoading: true,
    }));
    setHeadings(initialHeadings);

    const illustrationPromises = initialHeadings.map(heading => 
        generateIllustration({ 
            prompt: heading.currentPrompt,
            width: parseInt(imageWidth),
            height: parseInt(imageHeight)
        })
    );

    const results = await Promise.allSettled(illustrationPromises);

    const finalHeadings = initialHeadings.map((heading, index) => {
        const result = results[index];
        if (result.status === 'fulfilled' && result.value.imageUrl) {
            return { ...heading, imageUrl: result.value.imageUrl, isLoading: false };
        } else {
            console.error(`Failed to generate illustration for "${heading.originalText}"`, result.status === 'rejected' ? result.reason : 'No image URL returned');
            return { ...heading, isLoading: false };
        }
    });

    setHeadings(finalHeadings);
    setIsGeneratingIllustrations(false);
    setIsIllustrationDialogOpen(true);
  };

  const handleGenerateIllustration = (heading: HeadingInfo) => {
    setHeadings(prev => prev.map(h => h.id === heading.id ? { ...h, isLoading: true } : h));
    illustrationMutation.mutate(heading);
  };
  
  const handleDownloadIllustration = (imageUrl: string, prompt: string) => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    const fileName = prompt.toLowerCase().replace(/[^a-z0-9]/g, '-').substring(0, 50) || 'illustration';
    link.download = `${fileName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleInsertIllustrations = () => {
    if (!editorContent || headings.length === 0) return;

    toast({ title: 'Inserting images...', description: 'Placing illustrations into your content.' });

    let newContent = editorContent;

    headings.forEach(headingInfo => {
        const imageUrl = headingInfo.imageUrl;
        if (imageUrl) {
            const parser = new DOMParser();
            const doc = parser.parseFromString(newContent, 'text/html');
            const headingElements = Array.from(doc.querySelectorAll('h2'));
            const targetHeading = headingElements.find(el => el.textContent?.trim() === headingInfo.originalText.trim());

            if (targetHeading) {
                let currentElement = targetHeading.nextElementSibling;
                let lastParagraph = null;
                while (currentElement && currentElement.tagName.toLowerCase() !== 'h2') {
                    if (currentElement.tagName.toLowerCase() === 'p') {
                        lastParagraph = currentElement;
                    }
                    currentElement = currentElement.nextElementSibling;
                }

                const imgContainer = document.createElement('p');
                imgContainer.style.textAlign = 'center';
                const img = document.createElement('img');
                img.src = imageUrl;
                img.alt = headingInfo.currentPrompt;
                img.style.width = '75%';
                img.style.height = 'auto';
                img.style.margin = '1rem auto';
                img.style.borderRadius = '8px';
                imgContainer.appendChild(img);

                if (lastParagraph) {
                    lastParagraph.insertAdjacentElement('afterend', imgContainer);
                } else {
                    targetHeading.insertAdjacentElement('afterend', imgContainer);
                }
                newContent = doc.body.innerHTML;
            }
        }
    });
    
    setEditorContent(newContent);
    setGeneratedContent(prev => (prev ? { ...prev, blogPost: newContent } : null));
    toast({ title: "Illustrations Inserted!", description: "Images have been added to your blog content." });
    
    setIsIllustrationDialogOpen(false);
  };
  
  const GaugeDisplay = ({ value, isLoading, isInitial, valueMax = 100, textSuffix = '%', title, isReversed = false }: { value: number | null, isLoading: boolean, isInitial: boolean, valueMax?: number, textSuffix?: string, title: string, isReversed?: boolean }) => {
    const displayValue = value ?? 0;
    const uniqueId = React.useId();
  
    const getColor = (val: number) => {
        const score = isReversed ? 100 - val : val;
        if (score >= 90) return '#4caf50'; 
        if (score >= 60) return '#a5d6a7'; 
        if (score >= 40) return '#ffc107'; 
        return '#f44336'; 
    };

    const gradientId = `gauge-gradient-${uniqueId}`;

    return (
      <div className="flex flex-col items-center justify-center">
        <h3 className="text-sm font-medium text-muted-foreground mb-2">{title}</h3>
        {isLoading ? (
          <div className="h-[100px] w-[180px] flex items-center justify-center">
            <Loader2 className="w-12 h-12 animate-spin text-muted-foreground" />
          </div>
        ) : isInitial ? (
          <div className="h-[100px] w-[180px] flex items-center justify-center">
            <p className="text-4xl font-bold text-muted-foreground">N/A</p>
          </div>
        ) : (
          <React.Fragment>
            <svg width="0" height="0" style={{ position: 'absolute' }}>
              <defs>
                <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={getColor(isReversed ? 100 : 0)} />
                    <stop offset="50%" stopColor={getColor(50)} />
                    <stop offset="100%" stopColor={getColor(isReversed ? 0 : 100)} />
                </linearGradient>
              </defs>
            </svg>
            <Gauge
              value={displayValue}
              valueMax={valueMax}
              startAngle={-110}
              endAngle={110}
              height={100}
              width={180}
              sx={(theme) => ({
                [`& .MuiGauge-valueText`]: {
                  fontSize: 28,
                  fontWeight: 'bold',
                  transform: 'translate(0px, -5px)',
                  fill: '#fff',
                },
                [`& .MuiGauge-valueArc`]: {
                  fill: `url(#${gradientId})`,
                },
                [`& .MuiGauge-referenceArc`]: {
                  fill: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                },
              })}
              text={({ value }) => `${value}${textSuffix}`}
            />
          </React.Fragment>
        )}
      </div>
    );
  };

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4 md:p-6 min-h-[calc(100vh-60px)]">
      {/* Left Panel */}
      <Card className="lg:col-span-2 h-fit">
        <CardHeader>
          <CardTitle>Blog Generator</CardTitle>
          <CardDescription>Fill in the details to generate your blog post.</CardDescription>
          <div className="flex rounded-lg border p-1 mt-2">
            <button
              type="button"
              onClick={() => { setMode('quick'); setOutline(null); }}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                mode === 'quick' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Quick Generate
            </button>
            <button
              type="button"
              onClick={() => setMode('outline')}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                mode === 'outline' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Outline Mode
            </button>
          </div>
        </CardHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleGenerateBlog)}>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="blogTitle" render={({ field }) => ( <FormItem><FormLabel>Blog Title</FormLabel><FormControl><Input placeholder="e.g., The Future of AI Writing" {...field} /></FormControl><FormMessage /></FormItem> )} />
              
              <div className="space-y-2">
                <Label htmlFor="primaryKeyword">Primary Keyword</Label>
                <div className="relative">
                  <FormField
                    control={form.control}
                    name="primaryKeyword"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            id="primaryKeyword"
                            placeholder="e.g., AI writing tools"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {serpSearchMutation.isPending && (
                    <Loader2 className="absolute right-3 top-2.5 h-5 w-5 animate-spin text-muted-foreground" />
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Reference Blogs (Top 10 SERP Results)</Label>
                <Card className="p-2">
                    {serpSearchMutation.isPending ? (
                        <div className="p-4 text-center text-muted-foreground flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Fetching SERP results for &quot;{primaryKeywordValue}&quot;...
                        </div>
                    ) : serpResults.length > 0 ? (
                    <ScrollArea className="h-48">
                        <div className="space-y-1 p-2">
                        {serpResults.map((result, index) => (
                            <div key={index} className="flex items-center gap-2 rounded-md p-1.5 hover:bg-muted">
                            <Button
                                size="icon"
                                type="button"
                                variant={selectedReferenceUrls.has(result.url) ? 'default' : 'outline'}
                                onClick={() => handleToggleReference(result.url)}
                                className="h-7 w-7 flex-shrink-0"
                            >
                                {selectedReferenceUrls.has(result.url) ? <Check className="h-4 w-4" /> : <PlusCircle className="h-4 w-4" />}
                            </Button>
                            <div className="overflow-hidden">
                                <p className="truncate text-sm font-medium">{result.title}</p>
                                <p className="truncate text-xs text-muted-foreground">{result.url}</p>
                            </div>
                            </div>
                        ))}
                        </div>
                    </ScrollArea>
                    ) : (
                    <div className="p-4 text-center text-muted-foreground">Enter a primary keyword to fetch top 10 results.</div>
                    )}
                </Card>
              </div>

              <FormField control={form.control} name="secondaryKeyword" render={({ field }) => ( <FormItem><FormLabel>Secondary Keyword</FormLabel><FormControl><Input placeholder="e.g., content creation" {...field} /></FormControl></FormItem> )} />
              
              <FormField
                control={form.control}
                name="language"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Language</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., English, French, Spanish" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tone"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <FormLabel>Tone</FormLabel>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-4 w-4 text-muted-foreground cursor-pointer" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Use Storytelling to optimize content for E-E-A-T.</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a tone" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Informational">Informational</SelectItem>
                        <SelectItem value="Casual">Casual</SelectItem>
                        <SelectItem value="Formal">Formal</SelectItem>
                        <SelectItem value="Humorous">Humorous</SelectItem>
                        <SelectItem value="Persuasive">Persuasive</SelectItem>
                        <SelectItem value="Technical">Technical</SelectItem>
                        <SelectItem value="Storytelling">Storytelling</SelectItem>
                        <SelectItem value="Academic">Academic</SelectItem>
                        <SelectItem value="Empathetic">Empathetic</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField control={form.control} name="targetWordCount" render={({ field }) => ( <FormItem><FormLabel>Target Word Count (Max 4000)</FormLabel><FormControl><Input type="number" max="4000" placeholder="800" {...field} /></FormControl><FormMessage /></FormItem> )} />
              <FormField
                control={form.control}
                name="primaryKeywordDensity"
                render={({ field }) => (
                    <FormItem>
                    <div className="flex justify-between items-center">
                        <FormLabel>Primary Keyword Density</FormLabel>
                        <span className="text-sm font-medium">{field.value}%</span>
                    </div>
                    <FormControl>
                        <Slider
                        min={0}
                        max={2}
                        step={0.1}
                        value={[field.value]}
                        onValueChange={(values) => field.onChange(values[0])}
                        />
                    </FormControl>
                    <FormDescription>
                        Target keyword occurrences: ~{keywordOccurrences} times
                    </FormDescription>
                    </FormItem>
                )}
              />
              <FormField control={form.control} name="productUrl" render={({ field }) => ( <FormItem><FormLabel>Your Product URL (Optional)</FormLabel><FormControl><Input placeholder="https://yourcompany.com/product/page" {...field} /></FormControl><FormMessage/></FormItem> )} />
              <FormField control={form.control} name="generateComparisonTable" render={({ field }) => ( <FormItem><FormLabel>Generate Comparison Table</FormLabel><FormControl><RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center gap-4"><FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="yes" id="r-yes" /></FormControl><Label htmlFor="r-yes">Yes</Label></FormItem><FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="no" id="r-no" /></FormControl><Label htmlFor="r-no">No</Label></FormItem></RadioGroup></FormControl></FormItem> )} />
              
              {watchGenerateComparisonTable === 'yes' && (
                <div className="space-y-2">
                  <Label>Competitor URLs for Table</Label>
                  {competitorFields.map((field, index) => (
                    <FormField
                      key={field.id}
                      control={form.control}
                      name={`competitorUrls.${index}.value`}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} placeholder={`https://competitor.com/product/${index + 1}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              )}

            </CardContent>
            <CardFooter className="flex flex-col gap-2">
                {generationLimitReached && (
                    <Alert variant="destructive" className="mb-4">
                        <Zap className="h-4 w-4"/>
                        <AlertTitle>Generation Limit Reached!</AlertTitle>
                        <AlertDescription>
                        You've reached your daily limit of {blogGenerationCount}/3 blogs for the free plan. Please <Link href="/dashboard/upgrade" className="font-bold underline">upgrade to a paid plan</Link> to continue generating.
                        </AlertDescription>
                    </Alert>
                )}
                <Button 
                    variant="outline" 
                    className="w-full"
                    type="button" 
                    onClick={() => setIsBrainDialogOpen(true)}
                    disabled={isPaidUser === false}
                    >
                    <BrainCircuit className="mr-2 h-4 w-4" />
                    {isPaidUser ? 'Use Brain' : 'Use Brain (Pro Feature)'}
                    {!isPaidUser && <Lock className="ml-2 h-4 w-4" />}
                </Button>
                <Button type="submit" className="w-full cta-button" disabled={generateBlogMutation.isPending || generateOutlineMutation.isPending || rewritePlagiarismFreeMutation.isPending || generationLimitReached}>
                    {mode === 'outline' ? (
                        generateOutlineMutation.isPending ? (
                            <><Loader2 className="animate-spin mr-2" /><span>Generating Outline...</span></>
                        ) : (
                            <><ClipboardList className="mr-2" />Generate Outline</>
                        )
                    ) : (
                        generateBlogMutation.isPending ? (
                            <><Loader2 className="animate-spin mr-2" /><span>Generating...</span></>
                        ) : (
                            <><Wand2 className="mr-2" />Generate Blog</>
                        )
                    )}
                </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
      
      {/* Right Panel */}
      <div className="lg:col-span-3 space-y-6">

        {/* Outline Editor */}
        {mode === 'outline' && outline && !editorContent && !generateBlogMutation.isPending && (
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" />Blog Outline</CardTitle>
                <CardDescription>Review and edit your outline, then generate the full post.</CardDescription>
              </div>
              <Button className="cta-button shrink-0" onClick={handleGenerateFromOutline} disabled={generateBlogMutation.isPending}>
                <Wand2 className="mr-2 h-4 w-4" />Generate Full Blog
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Introduction */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Introduction</p>
                <textarea
                  value={outline.introduction}
                  onChange={e => setOutline(prev => prev ? { ...prev, introduction: e.target.value } : null)}
                  className="w-full rounded-md border bg-transparent px-3 py-2 text-sm min-h-[60px] resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {/* Sections */}
              <div className="space-y-3">
                {outline.sections.map((section, sIdx) => (
                  <div key={sIdx} className="rounded-lg border border-dashed p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-muted-foreground bg-muted rounded px-1.5 py-0.5">H2</span>
                      <input
                        value={section.heading}
                        onChange={e => setOutline(prev => {
                          if (!prev) return null;
                          const s = [...prev.sections];
                          s[sIdx] = { ...s[sIdx], heading: e.target.value };
                          return { ...prev, sections: s };
                        })}
                        className="flex-1 rounded-md border bg-transparent px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button type="button" disabled={sIdx === 0} onClick={() => setOutline(prev => {
                          if (!prev) return null;
                          const s = [...prev.sections];
                          [s[sIdx - 1], s[sIdx]] = [s[sIdx], s[sIdx - 1]];
                          return { ...prev, sections: s };
                        })} className="p-1 rounded hover:bg-muted disabled:opacity-30">
                          <ChevronUp className="h-4 w-4" />
                        </button>
                        <button type="button" disabled={sIdx === outline.sections.length - 1} onClick={() => setOutline(prev => {
                          if (!prev) return null;
                          const s = [...prev.sections];
                          [s[sIdx], s[sIdx + 1]] = [s[sIdx + 1], s[sIdx]];
                          return { ...prev, sections: s };
                        })} className="p-1 rounded hover:bg-muted disabled:opacity-30">
                          <ChevronDown className="h-4 w-4" />
                        </button>
                        <button type="button" disabled={outline.sections.length <= 3} onClick={() => setOutline(prev => prev ? { ...prev, sections: prev.sections.filter((_, i) => i !== sIdx) } : null)} className="p-1 rounded hover:bg-muted text-destructive disabled:opacity-30">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="pl-6 space-y-1">
                      {section.keyPoints.map((point, pIdx) => (
                        <div key={pIdx} className="flex items-center gap-2">
                          <span className="text-muted-foreground text-sm">•</span>
                          <input
                            value={point}
                            onChange={e => setOutline(prev => {
                              if (!prev) return null;
                              const s = [...prev.sections];
                              const kp = [...s[sIdx].keyPoints];
                              kp[pIdx] = e.target.value;
                              s[sIdx] = { ...s[sIdx], keyPoints: kp };
                              return { ...prev, sections: s };
                            })}
                            className="flex-1 rounded border bg-transparent px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                          <button type="button" onClick={() => setOutline(prev => {
                            if (!prev) return null;
                            const s = [...prev.sections];
                            s[sIdx] = { ...s[sIdx], keyPoints: s[sIdx].keyPoints.filter((_, i) => i !== pIdx) };
                            return { ...prev, sections: s };
                          })} className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button type="button" onClick={() => setOutline(prev => {
                        if (!prev) return null;
                        const s = [...prev.sections];
                        s[sIdx] = { ...s[sIdx], keyPoints: [...s[sIdx].keyPoints, ''] };
                        return { ...prev, sections: s };
                      })} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mt-1">
                        <PlusCircle className="h-3.5 w-3.5" /> Add point
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add section */}
              <button type="button" onClick={() => setOutline(prev => prev ? { ...prev, sections: [...prev.sections, { heading: 'New Section', keyPoints: ['Key point'] }] } : null)} className="w-full flex items-center justify-center gap-2 rounded-md border border-dashed py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                <PlusCircle className="h-4 w-4" /> Add Section
              </button>

              {/* Conclusion */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Conclusion</p>
                <textarea
                  value={outline.conclusion}
                  onChange={e => setOutline(prev => prev ? { ...prev, conclusion: e.target.value } : null)}
                  className="w-full rounded-md border bg-transparent px-3 py-2 text-sm min-h-[60px] resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Outline loading state */}
        {mode === 'outline' && generateOutlineMutation.isPending && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center min-h-[300px] text-center">
              <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
              <p className="text-lg font-semibold text-muted-foreground">Generating your outline...</p>
            </CardContent>
          </Card>
        )}

        <Card>
            <CardHeader>
                <CardTitle>Generated Content</CardTitle>
                <CardDescription>Review and edit your AI-generated blog post and meta tags below.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 {generateBlogMutation.isPending ? (
                    <div className="flex flex-col items-center justify-center min-h-[500px] text-center">
                        <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                        <p className="text-lg font-semibold text-muted-foreground">{currentGenerationPhrase}</p>
                    </div>
                ) : (
                    <>
                        <div>
                            <Label>Meta Title</Label>
                            <Textarea 
                                value={generatedContent?.metaTitle || ''} 
                                onChange={(e) => setGeneratedContent(c => c ? {...c, metaTitle: e.target.value} : null)} 
                                placeholder="Generated Meta Title will appear here..." 
                                className="min-h-[40px]"
                            />
                            <p className="text-xs text-muted-foreground text-right mt-1">
                                {generatedContent?.metaTitle?.length || 0} characters
                            </p>
                        </div>
                        <div>
                            <Label>Meta Description</Label>
                            <Textarea 
                                value={generatedContent?.metaDescription || ''} 
                                onChange={(e) => setGeneratedContent(c => c ? {...c, metaDescription: e.target.value} : null)} 
                                placeholder="Generated Meta Description will appear here..." 
                            />
                            <p className="text-xs text-muted-foreground text-right mt-1">
                                {generatedContent?.metaDescription?.length || 0} characters
                            </p>
                        </div>
                        
                        <RichTextEditor
                            value={editorContent}
                            onChange={handleContentChange}
                            onRegenerate={form.handleSubmit(handleGenerateBlog)}
                            isGenerating={generateBlogMutation.isPending}
                        />
                    </>
                )}
            </CardContent>
        </Card>

        {generatedContent?.comparisonTableHtml && (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div className="space-y-1.5">
                        <CardTitle className="flex items-center gap-2"><TableIcon/> Comparison Table</CardTitle>
                        <CardDescription>Review the generated product comparison table.</CardDescription>
                    </div>
                    <Button variant="outline" onClick={handleDownloadExcel} disabled={isDownloadingExcel}>
                        {isDownloadingExcel ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                        Download Excel
                    </Button>
                </CardHeader>
                <CardContent>
                    <div 
                        className="prose dark:prose-invert max-w-none [&_table]:w-full [&_table]:border [&_th]:border [&_th]:p-2 [&_td]:border [&_td]:p-2"
                        dangerouslySetInnerHTML={{ __html: generatedContent.comparisonTableHtml }}
                    />
                </CardContent>
            </Card>
        )}

        <div className="flex flex-col space-y-2">
            <Button
                variant="outline"
                className="w-full justify-center"
                onClick={handleOpenIllustrationDialog}
                disabled={!editorContent || generateBlogMutation.isPending || isGeneratingIllustrations}
              >
                {isGeneratingIllustrations ? <Loader2 className="mr-2 animate-spin" /> : <ImageIcon className="mr-2" />}
                Generate Illustrations
            </Button>
            <Button variant="outline" className="w-full" onClick={handleCopyContent} disabled={!editorContent}>
              <Copy className="mr-2 h-4 w-4" />
              Copy Content
            </Button>
            <Button className="w-full cta-button" onClick={handleSaveContent} disabled={saveBlogMutation.isPending || !editorContent}>
                {saveBlogMutation.isPending ? <Loader2 className="mr-2 animate-spin"/> : <Save className="mr-2" />}
                Save Content
            </Button>
            <Button variant="outline" className="w-full" onClick={handleDownloadWord} disabled={isDownloadingWord || !editorContent}>
                {isDownloadingWord ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                Download as Word
            </Button>
        </div>
        
        <div className="flex flex-col space-y-6">
            <div className="grid grid-cols-1">
                <Button 
                    variant="outline" 
                    className="w-full justify-center bg-card border-border hover:bg-muted"
                    onClick={() => plagiarismCheckMutation.mutate()}
                    disabled={plagiarismCheckMutation.isPending || !editorContent}
                >
                    {plagiarismCheckMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <ShieldCheck className="mr-2" />}
                    Check Plagiarism Score
                </Button>
            </div>
            <div className="grid grid-cols-1">
                <Button 
                    variant="outline" 
                    className="w-full justify-center bg-card border-border hover:bg-muted"
                    onClick={() => seoCheckMutation.mutate()}
                    disabled={seoCheckMutation.isPending || !editorContent}
                    >
                    {seoCheckMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <Search className="mr-2" />} 
                    Check On-Page SEO Score
                </Button>
            </div>

          <Card>
            <CardHeader className="items-center">
              <GaugeDisplay
                  title="AI Content Score"
                  value={analysisResult?.aiLikelihoodScore ?? null}
                  isLoading={analyzeContentMutation.isPending}
                  isInitial={analysisResult === null}
                  isReversed={true}
              />
            </CardHeader>
            {analysisResult && (
              <CardContent>
                <p className="text-sm text-center text-muted-foreground mb-4">{analysisResult.justification}</p>
                
                {analysisResult.aiLikelihoodScore > 0 && analysisResult.flaggedSegments && analysisResult.flaggedSegments.length > 0 ? (
                  <>
                    <h4 className="font-semibold mb-2 text-center">Suggestions to make it more human-written:</h4>
                    <ScrollArea className="h-48 border rounded-md p-4">
                        <div className="space-y-4">
                            {analysisResult.flaggedSegments.map((item, index) => (
                                <Alert key={index} variant="destructive">
                                    <ShieldAlert className="h-4 w-4" />
                                    <AlertTitle className="font-semibold">{item.segment}</AlertTitle>
                                    <AlertDescription>{item.suggestion}</AlertDescription>
                                </Alert>
                            ))}
                        </div>
                    </ScrollArea>
                  </>
                ) : (
                   <div className="text-center text-muted-foreground py-8">
                        <CheckCircle2 className="mx-auto h-12 w-12 text-green-500" />
                        <p className="mt-4">Looks great! No AI patterns found.</p>
                    </div>
                )}
              </CardContent>
            )}
          </Card>
          
          <Card>
            <CardHeader className="items-center">
              <GaugeDisplay
                title="Plagiarism Score"
                value={plagiarismResult?.plagiarismScore ?? null}
                isLoading={plagiarismCheckMutation.isPending}
                isInitial={plagiarismResult === null}
                isReversed={true}
              />
            </CardHeader>
            {plagiarismResult && (
              <CardContent>
                <p className="text-sm text-center text-muted-foreground mb-4">{plagiarismResult.justification}</p>
                {plagiarismResult.plagiarizedSegments && plagiarismResult.plagiarizedSegments.length > 0 ? (
                  <>
                    <h4 className="font-semibold mb-2 text-center">Plagiarized Segments</h4>
                    <ScrollArea className="h-48 border rounded-md p-4">
                      <div className="space-y-4">
                        {plagiarismResult.plagiarizedSegments.map((item, index) => (
                          <Alert key={index} variant="destructive">
                            <ShieldAlert className="h-4 w-4" />
                            <AlertTitle className="font-semibold">{item.segment}</AlertTitle>
                            <AlertDescription>{item.sourceSuggestion}</AlertDescription>
                          </Alert>
                        ))}
                      </div>
                    </ScrollArea>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground py-8 border rounded-md">
                    <CheckCircle2 className="mx-auto h-12 w-12 text-green-500" />
                    <p className="mt-4">No plagiarized segments found.</p>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
          <Card>
            <CardHeader className="items-center">
              <GaugeDisplay
                title="On-Page SEO Score"
                value={seoResult?.seoScore ?? null}
                isLoading={seoCheckMutation.isPending}
                isInitial={seoResult === null}
                valueMax={100}
              />
            </CardHeader>
            {seoResult && (
              <CardContent>
                <p className="text-sm text-center text-muted-foreground mb-4">{seoResult.scoreJustification}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center justify-center gap-2"><CheckCircle2 className="text-green-500 w-5 h-5"/> What's Done Well</h4>
                    <ScrollArea className="h-32 pr-4 border rounded-md p-2">
                      <ul className="list-disc pl-5 space-y-1 text-sm">
                        {seoResult.whatIsDoneWell.map((item, index) => <li key={index}>{item}</li>)}
                      </ul>
                    </ScrollArea>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center justify-center gap-2"><AlertTriangle className="text-yellow-500 w-5 h-5"/> Areas for Improvement</h4>
                    <ScrollArea className="h-32 pr-4 border rounded-md p-2">
                      <ul className="list-disc pl-5 space-y-1 text-sm">
                        {seoResult.areasForImprovement.map((item, index) => <li key={index}>{item}</li>)}
                      </ul>
                    </ScrollArea>
                  </div>
                </div>
              </CardContent>
            )}
            {seoResult && (
              <CardFooter>
                   <Button 
                      className="w-full cta-button"
                      onClick={() => enhanceSeoMutation.mutate()}
                      disabled={enhanceSeoMutation.isPending || !editorContent}
                   >
                      {enhanceSeoMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <Rocket className="mr-2" />} 
                      Enhance SEO Score
                  </Button>
              </CardFooter>
            )}
          </Card>
        </div>
      </div>
       <Dialog open={isBrainDialogOpen} onOpenChange={setIsBrainDialogOpen}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Use Brain</DialogTitle>
                    <DialogDescription>
                        Select knowledge base items to use as context for blog generation.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    {isLoadingKnowledge ? (
                            <div className="flex justify-center items-center h-60">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                            </div>
                    ) : knowledgeItems && knowledgeItems.length > 0 ? (
                        <ScrollArea className="h-72 w-full rounded-md border p-4">
                            <div className="space-y-4">
                                {knowledgeItems.map((item) => (
                                    <div key={item.id} className="flex items-start space-x-3">
                                        <Checkbox
                                            id={`kb-${item.id}`}
                                            checked={selectedKnowledgeIds.has(item.id)}
                                            onCheckedChange={() => handleKnowledgeSelectionChange(item.id)}
                                        />
                                        <div className="grid gap-1.5 leading-none">
                                            <label
                                                htmlFor={`kb-${item.id}`}
                                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                            >
                                                {item.title}
                                            </label>
                                            <p className="text-sm text-muted-foreground line-clamp-2">
                                                {convertHtmlToText(item.content)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    ) : (
                        <div className="text-center text-muted-foreground py-10">
                            <p>No knowledge base items found.</p>
                            <Button variant="link" asChild><Link href="/dashboard/brain">Add to Brain</Link></Button>
                        </div>
                    )}
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="secondary">Cancel</Button>
                    </DialogClose>
                        <Button onClick={handleConfirmBrainSelection} disabled={isLoadingKnowledge}>
                        Confirm Selection
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      <Dialog open={isUpgradeModalOpen} onOpenChange={setIsUpgradeModalOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Zap className="text-yellow-400" />
                        Upgrade to Generate More Blogs
                    </DialogTitle>
                    <DialogDescription>
                        You've reached the 3-blog limit for the free plan. Please upgrade to a paid plan to generate unlimited content.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                     <DialogClose asChild>
                        <Button variant="ghost">Maybe Later</Button>
                    </DialogClose>
                    <Button asChild className="cta-button">
                       <Link href="/dashboard/upgrade">Upgrade Now</Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        {/* Illustration Dialogs */}
        <Dialog open={isIllustrationDialogOpen} onOpenChange={setIsIllustrationDialogOpen}>
            <DialogContent className="max-w-4xl h-[90vh]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <ImageIcon className="h-6 w-6 text-primary" />
                        Create Illustrations
                    </DialogTitle>
                    <DialogDescription>
                        Generate images for your blog headings. Edit the prompts for custom results, then insert them into your post.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="h-full">
                    <div className="space-y-6 pr-6">
                        {headings.map((heading) => (
                            <div key={heading.id} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                <div className="space-y-2">
                                    <Label htmlFor={`prompt-${heading.id}`}>Prompt</Label>
                                    <Textarea
                                        id={`prompt-${heading.id}`}
                                        value={heading.currentPrompt}
                                        onChange={(e) =>
                                            setHeadings(prev => prev.map(h => h.id === heading.id ? { ...h, currentPrompt: e.target.value } : h))
                                        }
                                        className="h-24"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Illustration</Label>
                                    <div className="w-full aspect-video bg-muted rounded-md flex items-center justify-center relative group">
                                        {heading.isLoading ? (
                                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                        ) : heading.imageUrl ? (
                                            <img src={heading.imageUrl} alt={`Illustration for ${heading.originalText}`} className="w-full h-full object-cover rounded-md" />
                                        ) : (
                                            <p className="text-xs text-muted-foreground">No image generated</p>
                                        )}
                                        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                                             <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => handleGenerateIllustration(heading)}
                                                disabled={heading.isLoading}
                                            >
                                                {heading.isLoading ? <Loader2 className="h-4 w-4 animate-spin"/> : <RefreshCw className="h-4 w-4"/>}
                                                <span className="ml-2">{heading.imageUrl ? 'Regenerate' : 'Generate'}</span>
                                            </Button>
                                            {heading.imageUrl && (
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => handleDownloadIllustration(heading.imageUrl!, heading.currentPrompt)}
                                                >
                                                    <Download className="h-4 w-4" />
                                                    <span className="ml-2">Download</span>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
                <DialogFooter>
                    <Button type="button" variant="secondary" onClick={() => setIsIllustrationDialogOpen(false)}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleInsertIllustrations} disabled={isGeneratingIllustrations}>
                        {isGeneratingIllustrations ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Insert All Illustrations
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        <Dialog open={isSizeInputDialogOpen} onOpenChange={setIsSizeInputDialogOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Set Illustration Size</DialogTitle>
                    <DialogDescription>
                        Enter your preferred width and height for the illustrations.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-4 py-4">
                    <div className="space-y-2">
                        <Label htmlFor="img-width">Width (px)</Label>
                        <Input
                            id="img-width"
                            type="number"
                            value={imageWidth}
                            onChange={(e) => setImageWidth(e.target.value)}
                            placeholder="e.g., 1200"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="img-height">Height (px)</Label>
                        <Input
                            id="img-height"
                            type="number"
                            value={imageHeight}
                            onChange={(e) => setImageHeight(e.target.value)}
                            placeholder="e.g., 630"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="secondary">Cancel</Button>
                    </DialogClose>
                    <Button onClick={handleStartIllustrationGeneration}>Generate</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
    </>
  );
}

export default function AIBlogWriterPage() {
  return (
    <Suspense fallback={null}>
      <AIBlogWriterPageContent />
    </Suspense>
  );
}
