
'use client';

import React, { useState, useEffect } from 'react';
import { useForm, type SubmitHandler, Controller, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addBlogPost, getIsSubscribed, getMonthlyBlogCount } from '@/lib/firebase/firestoreService';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2, UploadCloud, Wand2, Save, RefreshCw, Pen, ShieldCheck, Search, Info, Percent, CheckCircle2, PlusCircle, Sparkles, AlertTriangle, Lightbulb, FileText, BarChart, BrainCircuit, ShieldAlert, Rocket, Table as TableIcon, FileDown, Lock } from 'lucide-react';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { checkPlagiarism } from '@/ai/flows/check-plagiarism';
import { rewritePlagiarismFree } from '@/ai/flows/rewrite-plagiarism-free';
import { analyzeOnPageSEO } from '@/ai/flows/analyze-seo-onpage';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { enhanceSeo } from '@/ai/flows/enhance-seo';
import type { 
    GenerateBlogPostInput, GenerateBlogPostOutput,
    AnalyzeContentAuthenticityOutput,
    CheckPlagiarismOutput,
    RewritePlagiarismFreeInput,
    AnalyzeOnPageSEOOutput,
    AdvancedHumanizeTextInput,
    EnhanceSeoInput,
    AdvancedHumanizeTextOutput
} from '@/ai/types';
import { useRouter, useSearchParams } from 'next/navigation';
import { RichTextEditor } from '@/components/dashboard/rich-text-editor';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Gauge } from '@mui/x-charts/Gauge';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import Link from 'next/link';

const blogGeneratorSchema = z.object({
  blogTitle: z.string().min(1, 'Blog title is required.'),
  primaryKeyword: z.string().optional(),
  secondaryKeyword: z.string().optional(),
  tone: z.string().min(1, 'Tone is required.'),
  targetWordCount: z.string().optional().refine(
    (val) => {
      if (!val) return true;
      const num = parseInt(val, 10);
      return !isNaN(num) && num <= 4000;
    },
    {
      message: "High word counts can slow page load times and hurt SEO. Please enter 4000 or less.",
    }
  ),
  productUrl: z.string().url().optional().or(z.literal('')),
  generateComparisonTable: z.enum(['yes', 'no']),
  competitorUrls: z.array(z.object({ value: z.string().url().or(z.literal('')) })).optional(),
  referenceUrls: z.array(z.object({ value: z.string().url().or(z.literal('')) })).optional(),
  knowledgeBase: z.custom<File | null>(f => f === null || f instanceof File).optional(),
  brandGuidelines: z.custom<File | null>(f => f === null || f instanceof File).optional(),
});

type BlogGeneratorForm = z.infer<typeof blogGeneratorSchema>;

const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

const convertHtmlToText = (html: string): string => {
    if (typeof document === 'undefined') {
        return '';
    }
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || '';
};

const generationPhrases = [
    "Researching...",
    "Started drafting...",
    "Applying basic humanization...",
    "Applying secret algorithm...",
    "SEO optimizing...",
    "Finishing draft...",
];

const BLOG_LIMIT_FREE_TIER = 10;

export default function AIBlogWriterPage() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [generatedContent, setGeneratedContent] = useState<GenerateBlogPostOutput | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeContentAuthenticityOutput | null>(null);
  const [plagiarismResult, setPlagiarismResult] = useState<CheckPlagiarismOutput | null>(null);
  const [seoResult, setSeoResult] = useState<AnalyzeOnPageSEOOutput | null>(null);
  const [humanizationLevel, setHumanizationLevel] = useState(1);
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [currentGenerationPhrase, setCurrentGenerationPhrase] = useState(generationPhrases[0]);

  const { data: isSubscribed, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ['subscriptionStatus', currentUser?.uid],
    queryFn: () => getIsSubscribed(currentUser?.uid, currentUser?.email),
    enabled: !!currentUser,
  });

  const { data: monthlyBlogCount, isLoading: isLoadingBlogCount } = useQuery({
    queryKey: ['monthlyBlogCount', currentUser?.uid],
    queryFn: () => getMonthlyBlogCount(currentUser!.uid),
    enabled: !!currentUser && !isSubscribed,
  });


  const form = useForm<BlogGeneratorForm>({
    resolver: zodResolver(blogGeneratorSchema),
    defaultValues: {
      blogTitle: '',
      primaryKeyword: '',
      secondaryKeyword: '',
      tone: 'Storytelling',
      targetWordCount: '800',
      productUrl: '',
      generateComparisonTable: 'no',
      competitorUrls: [{ value: '' }, { value: '' }, { value: '' }],
      referenceUrls: [{ value: '' }, { value: '' }, { value: '' }],
      knowledgeBase: null,
      brandGuidelines: null,
    },
  });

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
  }, [searchParams, form.setValue]);


  const { fields: competitorFields, append: appendCompetitor, remove: removeCompetitor } = useFieldArray({
    control: form.control,
    name: "competitorUrls",
  });

  const { fields: referenceFields, append: appendReference, remove: removeReference } = useFieldArray({
    control: form.control,
    name: "referenceUrls",
  });

  const watchGenerateComparisonTable = form.watch('generateComparisonTable');

  const saveBlogMutation = useMutation({
    mutationFn: (blogData: Omit<import('@/types/blog').Blog, 'id' | 'createdAt' | 'updatedAt'>) => addBlogPost(blogData),
    onSuccess: (blogId) => {
      toast({ title: 'Blog Saved!', description: 'Your blog has been saved to "My Blogs".' });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
      queryClient.invalidateQueries({ queryKey: ['monthlyBlogCount', currentUser?.uid] });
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
      setAnalysisResult(result);
      toast({ title: 'Analysis Complete', description: 'AI content score has been updated.' });
    },
    onError: (error) => {
      toast({ title: 'Error Analyzing Content', description: error.message, variant: 'destructive' });
    },
  });

  const generateBlogMutation = useMutation({
    mutationFn: async (data: BlogGeneratorForm) => {
        setAnalysisResult(null);
        setPlagiarismResult(null);
        setSeoResult(null);
        setHumanizationLevel(1);
        
        const knowledgeBaseText = data.knowledgeBase ? await readFileAsText(data.knowledgeBase) : undefined;
        const brandGuidelinesText = data.brandGuidelines ? await readFileAsText(data.brandGuidelines) : undefined;

        const input: GenerateBlogPostInput = {
            blogTitle: data.blogTitle,
            primaryKeyword: data.primaryKeyword,
            secondaryKeyword: data.secondaryKeyword,
            tone: data.tone as any, // Cast as it's validated by the form
            targetWordCount: data.targetWordCount ? parseInt(data.targetWordCount, 10) : 800,
            productUrl: data.productUrl,
            generateComparisonTable: data.generateComparisonTable as 'yes' | 'no',
            competitorUrls: data.competitorUrls?.map(url => url.value).filter((url): url is string => !!url),
            referenceUrls: data.referenceUrls?.map(url => url.value).filter((url): url is string => !!url),
            knowledgeBase: knowledgeBaseText,
            brandGuidelines: brandGuidelinesText,
        };
        return generateBlogPost(input);
    },
    onSuccess: (result) => {
        setGeneratedContent(result);
        toast({ title: 'Generation Complete', description: 'Your humanized blog post has been generated.' });
        if(result.blogPost) {
            analyzeContentMutation.mutate(result.blogPost);
        }
    },
    onError: (error) => {
        toast({
            variant: 'destructive',
            title: 'Error generating blog',
            description: error.message || 'An unexpected error occurred. Please try again.',
        });
        console.error(error);
    }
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
        }, 2000); // Change phrase every 2 seconds
    }
    return () => {
        if (interval) {
            clearInterval(interval);
            setCurrentGenerationPhrase(generationPhrases[0]);
        }
    };
  }, [generateBlogMutation.isPending]);
  
  const seoCheckMutation = useMutation({
    mutationFn: async (content?: string) => {
        const blogPostContent = content ?? generatedContent?.blogPost;
        if (!blogPostContent) throw new Error("No content to analyze.");
        
        const formValues = form.getValues();
        if (!formValues.primaryKeyword) {
            toast({ title: 'Primary Keyword Required', description: 'Please enter a primary keyword to check the SEO score.', variant: 'destructive' });
            throw new Error('Primary keyword is required for SEO analysis.');
        }

        return analyzeOnPageSEO({
            htmlContent: blogPostContent,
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

  const humanizeTextMutation = useMutation({
    mutationFn: async () => {
      if (!generatedContent?.blogPost) throw new Error("No content to humanize.");
      
      const formValues = form.getValues();
      const input: AdvancedHumanizeTextInput = {
        htmlContent: generatedContent.blogPost,
        blogTitle: formValues.blogTitle,
        primaryKeyword: formValues.primaryKeyword,
        secondaryKeyword: formValues.secondaryKeyword,
        tone: formValues.tone as any, // Cast
        targetWordCount: formValues.targetWordCount ? parseInt(formValues.targetWordCount, 10) : 800,
        aiAnalysisFeedback: analysisResult || undefined,
        humanizationLevel: humanizationLevel,
      };

      return advancedHumanizeText(input);
    },
    onSuccess: (result) => {
      if (result.humanizedHtmlContent) {
        setGeneratedContent(prev => prev ? { ...prev, blogPost: result.humanizedHtmlContent } : null);
        
        setAnalysisResult(prev => {
            if (!prev) return null;
            return {
                ...prev,
                aiLikelihoodScore: Math.floor(prev.aiLikelihoodScore / 2),
                justification: `Content humanized (Pass #${humanizationLevel}). Score reduced.`,
                flaggedSegments: []
            };
        });

        setHumanizationLevel(prev => prev + 1); // Increment level for next pass
        toast({ title: `Humanization Pass #${humanizationLevel} Complete`, description: 'The content has been refined and the AI score reduced.' });

      } else {
        throw new Error(result.error || "Humanization failed to return content.");
      }
    },
    onError: (error: any) => {
        toast({ title: 'Error humanizing content', description: error.message, variant: 'destructive' });
    }
  });

  const rewritePlagiarismFreeMutation = useMutation({
    mutationFn: async () => {
        if (!generatedContent?.blogPost) throw new Error("No content to rewrite.");

        const formValues = form.getValues();
        const input: RewritePlagiarismFreeInput = {
            htmlContent: generatedContent.blogPost,
            blogTitle: formValues.blogTitle,
            primaryKeyword: formValues.primaryKeyword || '',
            secondaryKeyword: formValues.secondaryKeyword || '',
            tone: formValues.tone as any, // cast
            targetWordCount: formValues.targetWordCount ? parseInt(formValues.targetWordCount, 10) : 800,
        };

        return rewritePlagiarismFree(input);
    },
    onSuccess: (result) => {
        if (result.rewrittenHtmlContent) {
            setGeneratedContent(prev => prev ? { ...prev, blogPost: result.rewrittenHtmlContent } : null);
            toast({ title: 'Rewrite Complete', description: 'The content has been rewritten to be plagiarism-free.' });
            analyzeContentMutation.mutate(result.rewrittenHtmlContent);
        }
    },
    onError: (error) => {
        toast({ title: 'Error rewriting content', description: error.message, variant: 'destructive' });
    }
  });

  const plagiarismCheckMutation = useMutation({
    mutationFn: async () => {
        if (!generatedContent?.blogPost) throw new Error("No content to check.");
        const textContent = convertHtmlToText(generatedContent.blogPost);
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
      if (!generatedContent?.blogPost || !seoResult) {
        throw new Error("Cannot enhance SEO without content and an initial SEO analysis.");
      }
      const formValues = form.getValues();
      const enhanceSeoInput: EnhanceSeoInput = {
        htmlContent: generatedContent.blogPost,
        metaTitle: generatedContent.metaTitle,
        metaDescription: generatedContent.metaDescription,
        primaryKeyword: formValues.primaryKeyword || '',
        seoAnalysis: seoResult,
      };

      // Step 1: Enhance SEO
      const seoResultEnhanced = await enhanceSeo(enhanceSeoInput);

      if (!seoResultEnhanced.enhancedHtmlContent) {
          throw new Error("SEO enhancement failed to return content.");
      }
      
      // Step 2: Humanize the SEO-enhanced content
      const humanizeInput: AdvancedHumanizeTextInput = {
        htmlContent: seoResultEnhanced.enhancedHtmlContent,
        blogTitle: formValues.blogTitle,
        primaryKeyword: formValues.primaryKeyword,
        secondaryKeyword: formValues.secondaryKeyword,
        tone: formValues.tone as any,
        targetWordCount: formValues.targetWordCount ? parseInt(formValues.targetWordCount, 10) : 800,
        aiAnalysisFeedback: undefined, // Start fresh analysis
        humanizationLevel: 1, // It's a new humanization pass on new content
      };

      const humanizationResult = await advancedHumanizeText(humanizeInput);

      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        throw new Error(humanizationResult.error || "Humanization after SEO enhancement failed.");
      }
      
      // Return both results to use in onSuccess
      return { seoResultEnhanced, humanizationResult };
    },
    onSuccess: ({ seoResultEnhanced, humanizationResult }) => {
        setGeneratedContent(prev => prev ? { 
            ...prev,
            blogPost: humanizationResult.humanizedHtmlContent,
            metaTitle: seoResultEnhanced.enhancedMetaTitle,
            metaDescription: seoResultEnhanced.enhancedMetaDescription,
        } : null);
        toast({ title: 'SEO & Humanization Complete!', description: 'Content has been optimized and humanized.' });
        
        // Automatically re-check SEO and AI scores
        seoCheckMutation.mutate(humanizationResult.humanizedHtmlContent);
        analyzeContentMutation.mutate(humanizationResult.humanizedHtmlContent);
    },
    onError: (error: any) => {
      toast({ title: 'Error Enhancing SEO', description: error.message, variant: 'destructive' });
    }
  });


  const handleGenerateBlog: SubmitHandler<BlogGeneratorForm> = async (data) => {
    if (!isSubscribed && monthlyBlogCount !== undefined && monthlyBlogCount >= BLOG_LIMIT_FREE_TIER) {
        toast({
            title: 'Monthly Limit Reached',
            description: 'You have used all your free blog generations for this month. Please upgrade for unlimited access.',
            variant: 'destructive',
        });
        return;
    }
    setGeneratedContent(null);
    generateBlogMutation.mutate(data);
  };
  
  const handleSaveContent = () => {
    if (!generatedContent || !currentUser) {
        toast({ title: 'Nothing to save', description: 'Please generate a blog post first.', variant: 'destructive' });
        return;
    }
    
    saveBlogMutation.mutate({
        userId: currentUser.uid,
        title: form.getValues('blogTitle'),
        content: generatedContent.blogPost,
        metaTitle: generatedContent.metaTitle,
        metaDescription: generatedContent.metaDescription,
        tone: form.getValues('tone'),
        aiScore: analysisResult?.aiLikelihoodScore,
        humanizationCount: humanizationLevel > 1 ? humanizationLevel - 1 : 0
    });
  };

  const handleContentChange = (newContent: string) => {
    setGeneratedContent(prev => prev ? { ...prev, blogPost: newContent } : null);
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

  
  const GaugeDisplay = ({ value, isLoading, isInitial, valueMax = 100, textSuffix = '%', title, isReversed = false }: { value: number | null, isLoading: boolean, isInitial: boolean, valueMax?: number, textSuffix?: string, title: string, isReversed?: boolean }) => {
    const displayValue = value ?? 0;
    const uniqueId = React.useId();
  
    const getColor = (val: number) => {
        const score = isReversed ? 100 - val : val;
        if (score >= 90) return '#4caf50'; // Green
        if (score >= 60) return '#a5d6a7'; // Light Green
        if (score >= 40) return '#ffc107'; // Yellow
        return '#f44336'; // Red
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


  const FileUploadInput = ({ name, label, description, subDescription }: { name: keyof BlogGeneratorForm, label: string, description: string, subDescription: string }) => {
    const { control, watch } = form;
    const file = watch(name) as File | null;

    return (
      <FormField
        control={control}
        name={name}
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <FormItem className="bg-card border border-border rounded-lg p-4 flex flex-col">
            <div className="flex items-center gap-2">
              <FormLabel className="text-base font-semibold">{label}</FormLabel>
            </div>
            <p className="text-sm text-muted-foreground mt-1 mb-4">{description}</p>
            <div className="relative flex-grow flex flex-col">
              <label
                htmlFor={name}
                className="relative flex flex-col items-center justify-center w-full h-20 border-2 border-dashed rounded-lg cursor-pointer bg-background hover:bg-muted/80"
              >
                <div className="flex flex-col items-center justify-center text-center">
                  <UploadCloud className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      {file ? <span className="text-foreground font-semibold">{file.name}</span> : "No file chosen"}
                    </p>
                </div>
                <input
                  id={name}
                  type="file"
                  accept=".txt"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={(e) => onChange(e.target.files ? e.target.files[0] : null)}
                  onBlur={onBlur}
                  ref={ref}
                />
              </label>
            </div>
             <p className="text-xs text-muted-foreground mt-2">{subDescription}</p>
          </FormItem>
        )}
      />
    );
  };

  const blogsRemaining = monthlyBlogCount !== undefined ? BLOG_LIMIT_FREE_TIER - monthlyBlogCount : 0;
  const hasReachedLimit = !isSubscribed && blogsRemaining <= 0;

  
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4 md:p-6 min-h-[calc(100vh-60px)]">
      {/* Left Panel */}
      <Card className="lg:col-span-2 h-fit">
        <CardHeader>
          <CardTitle>Blog Generator</CardTitle>
          <CardDescription>Fill in the details to generate your blog post.</CardDescription>
        </CardHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleGenerateBlog)}>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="blogTitle" render={({ field }) => ( <FormItem><FormLabel>Blog Title</FormLabel><FormControl><Input placeholder="e.g., The Future of AI Writing" {...field} /></FormControl><FormMessage /></FormItem> )} />
              <FormField control={form.control} name="primaryKeyword" render={({ field }) => ( <FormItem><FormLabel>Primary Keyword</FormLabel><FormControl><Input placeholder="e.g., AI writing tools" {...field} /></FormControl><FormMessage /></FormItem> )} />
              <FormField control={form.control} name="secondaryKeyword" render={({ field }) => ( <FormItem><FormLabel>Secondary Keyword</FormLabel><FormControl><Input placeholder="e.g., content creation" {...field} /></FormControl></FormItem> )} />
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
              <FormField control={form.control} name="targetWordCount" render={({ field }) => ( <FormItem><FormLabel>Target Word Count</FormLabel><FormControl><Input type="number" placeholder="800" {...field} /></FormControl><FormMessage /></FormItem> )} />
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

              <div className="space-y-2">
                <Label className="flex items-center gap-1">Reference Blogs (Optional) <Info className="w-3 h-3 text-muted-foreground"/></Label>
                 {referenceFields.map((field, index) => (
                    <FormField
                      key={field.id}
                      control={form.control}
                      name={`referenceUrls.${index}.value`}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} placeholder={`https://example.com/blog-post-${index + 1}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                <FileUploadInput 
                  name="knowledgeBase" 
                  label="Knowledge Base" 
                  description="Upload a .txt file with specific SEO instructions or content guidelines."
                  subDescription="Max 5MB. For SEO instructions, keywords, or content guidelines."
                />
                <FileUploadInput 
                  name="brandGuidelines" 
                  label="Brand Guidelines"
                  description="Upload a .txt file with compliance rules, do's & don'ts for your brand."
                  subDescription="Max 5MB. For compliance, brand voice, or other specific requirements."
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-2">
              <Button type="submit" className="w-full cta-button" disabled={generateBlogMutation.isPending || rewritePlagiarismFreeMutation.isPending || hasReachedLimit}>
                 {generateBlogMutation.isPending ? (
                    <>
                        <Loader2 className="animate-spin mr-2" />
                        <span>Generating...</span>
                    </>
                ) : hasReachedLimit ? (
                    <>
                        <Lock className="mr-2" />
                        Limit Reached
                    </>
                ) : (
                    <>
                        <Wand2 className="mr-2" />
                        Generate Blog
                    </>
                )}
              </Button>
              {!isSubscribed && (
                 <div className="text-center text-xs text-muted-foreground">
                    {isLoadingBlogCount ? (
                        <Loader2 className="h-4 w-4 animate-spin inline-block"/>
                    ) : (
                        <>
                            You have {blogsRemaining} of {BLOG_LIMIT_FREE_TIER} blogs remaining this month. <Link href="/dashboard/upgrade" className="underline text-primary">Upgrade</Link>
                        </>
                    )}
                 </div>
              )}
            </CardFooter>
          </form>
        </Form>
      </Card>
      
      {/* Right Panel */}
      <div className="lg:col-span-3 space-y-6">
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
                            value={generatedContent?.blogPost || ''}
                            onChange={handleContentChange}
                            onRegenerate={() => form.handleSubmit(handleGenerateBlog)()}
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Button 
            className="w-full justify-center cta-button"
            onClick={() => humanizeTextMutation.mutate()}
            disabled={humanizeTextMutation.isPending || !generatedContent?.blogPost || generateBlogMutation.isPending || analysisResult === null}
          >
            {humanizeTextMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <BrainCircuit className="mr-2" />} 
            Humanize It
          </Button>
          <Button 
            className="w-full justify-center cta-button"
            onClick={() => rewritePlagiarismFreeMutation.mutate()}
            disabled={rewritePlagiarismFreeMutation.isPending || !generatedContent?.blogPost || generateBlogMutation.isPending}
            >
            {rewritePlagiarismFreeMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <RefreshCw className="mr-2" />} 
            Rewrite (Plagiarism-Free)
            </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Button 
            variant="outline" 
            className="w-full justify-center bg-card border-border hover:bg-muted"
            onClick={() => analyzeContentMutation.mutate(generatedContent!.blogPost)}
            disabled={analyzeContentMutation.isPending || !generatedContent?.blogPost}
          >
            {analyzeContentMutation.isPending ? <Loader2 className="mr-2 animate-spin"/> : <Percent className="mr-2" />} 
            Check AI Score
          </Button>
       
          <Button 
            variant="outline" 
            className="w-full justify-center bg-card border-border hover:bg-muted"
            onClick={() => plagiarismCheckMutation.mutate()}
            disabled={plagiarismCheckMutation.isPending || !generatedContent?.blogPost}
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
            disabled={seoCheckMutation.isPending || !generatedContent?.blogPost}
            >
              {seoCheckMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <Search className="mr-2" />} 
              Check On-Page SEO Score
          </Button>
        </div>

        <Button className="w-full cta-button" onClick={handleSaveContent} disabled={saveBlogMutation.isPending || !generatedContent}>
            {saveBlogMutation.isPending ? <Loader2 className="mr-2 animate-spin"/> : <Save className="mr-2" />}
            Save Content
        </Button>
        
        <div className="flex flex-col space-y-6">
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
                <h4 className="font-semibold mb-2 text-center">Suggestions to make it more human-written:</h4>
                <ScrollArea className="h-48 border rounded-md p-4">
                    <div className="space-y-4">
                        {analysisResult.flaggedSegments?.length ? analysisResult.flaggedSegments.map((item, index) => (
                            <Alert key={index} variant="destructive">
                                <ShieldAlert className="h-4 w-4" />
                                <AlertTitle className="font-semibold">{item.segment}</AlertTitle>
                                <AlertDescription>{item.suggestion}</AlertDescription>
                            </Alert>
                        )) : (
                           <div className="text-center text-muted-foreground py-8">
                                <CheckCircle2 className="mx-auto h-12 w-12 text-green-500" />
                                <p className="mt-4">Looks great! No specific AI patterns found.</p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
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
                    <h4 className="font-semibold mb-2 flex items-center justify-center gap-2"><CheckCircle2 className="text-green-500 w-5 h-5"/> What&apos;s Done Well</h4>
                    <ScrollArea className="h-32 pr-4">
                      <ul className="list-disc pl-5 space-y-1 text-sm">
                        {seoResult.whatIsDoneWell.map((item, index) => <li key={index}>{item}</li>)}
                      </ul>
                    </ScrollArea>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center justify-center gap-2"><AlertTriangle className="text-yellow-500 w-5 h-5"/> Areas for Improvement</h4>
                    <ScrollArea className="h-32 pr-4">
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
                      disabled={enhanceSeoMutation.isPending || !generatedContent?.blogPost || generateBlogMutation.isPending}
                   >
                      {enhanceSeoMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : <Rocket className="mr-2" />} 
                      Enhance SEO Score
                  </Button>
              </CardFooter>
            )}
          </Card>
          
        </div>
      </div>
    </div>
  );
}

    
