'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addBlogPost, getIntegrations, updateBlogPost, getKnowledgeBaseItems, getUserProfile } from '@/lib/firebase/firestoreService';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { analyzeOnPageSEO } from '@/ai/flows/analyze-seo-onpage';
import { enhanceSeo } from '@/ai/flows/enhance-seo';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { publishToWebflow } from '@/ai/flows/publish-to-webflow-flow';
import { publishToWordPress } from '@/ai/flows/publish-to-wordpress-flow';
import { getWebflowCollectionFields } from '@/ai/tools/get-webflow-collection-fields-tool';
import type { WebflowField } from '@/ai/types';
import type { Integration } from '@/types/integration';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import type { Blog } from '@/types/blog';
import type { UserProfile } from '@/types/user';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Rocket, CheckCircle, XCircle, Share, Edit, Wand2, FileText, BrainCircuit, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { convertHtmlToText, createSlug, formatServerActionGenerationError } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { PRO_USERS } from '@/lib/constants';


interface CsvRow {
  id: number;
  'Blog title': string;
  'primary keyword': string;
  'secondary keywords': string;
}

type TopicStatus = 'Pending' | 'Generating' | 'Humanizing' | 'OptimizingSEO' | 'Finalizing' | 'Generated' | 'Error' | 'Published' | 'Draft';

interface ArticleState {
  id: number;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string;
  status: TopicStatus;
  blogId?: string;
  errorMessage?: string;
  aiScore?: number | null;
  seoScore?: number | null;
  content?: string;
  metaTitle?: string;
  metaDescription?: string;
}

export default function BulkGeneratorPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [csvData, setCsvData] = useState<CsvRow[]>([]);
  const [articles, setArticles] = useState<ArticleState[]>([]);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [currentGeneratingTopic, setCurrentGeneratingTopic] = useState<string | null>(null);
  const [isBrainDialogOpen, setIsBrainDialogOpen] = useState(false);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set());
  const [confirmedKnowledgeContent, setConfirmedKnowledgeContent] = useState<string>('');
  const [generationLanguage, setGenerationLanguage] = useState('English');
  
  const [publishingArticle, setPublishingArticle] = useState<ArticleState | null>(null);
  const [isWebflowPublishDialogOpen, setIsWebflowPublishDialogOpen] = useState(false);
  const [isWpPublishDialogOpen, setIsWpPublishDialogOpen] = useState(false);
  const [selectedWebflowIntegrationId, setSelectedWebflowIntegrationId] = useState<string>('');
  const [selectedWpIntegrationId, setSelectedWpIntegrationId] = useState<string>('');
  const [collectionId, setCollectionId] = useState('');
  const [webflowFields, setWebflowFields] = useState<WebflowField[]>([]);
  const [isFetchingFields, setIsFetchingFields] = useState(false);
  const [fieldMappings, setFieldMappings] = useState({ content: '', metaTitle: '', metaDescription: '' });
  const [wpPostStatus, setWpPostStatus] = useState<'draft' | 'publish'>('draft');

  const generationQueue = useRef<ArticleState[]>([]);
  const isProcessingQueue = useRef(false);
  
  const { data: profile } = useQuery<UserProfile | null, Error>({
    queryKey: ['userProfile', currentUser?.uid],
    queryFn: () => getUserProfile(currentUser!.uid),
    enabled: !!currentUser,
  });

  const { data: integrations } = useQuery<Integration[], Error>({
    queryKey: ['integrations', currentUser?.uid],
    queryFn: () => getIntegrations(currentUser!.uid),
    enabled: !!currentUser,
  });

  const { data: knowledgeItems, isLoading: isLoadingKnowledge } = useQuery<KnowledgeBaseItem[], Error>({
    queryKey: ['knowledgeBaseItems', currentUser?.uid],
    queryFn: () => getKnowledgeBaseItems(currentUser!.uid),
    enabled: !!currentUser,
  });

  const webflowIntegrations = useMemo(() => integrations?.filter(i => i.provider === 'Webflow') || [], [integrations]);
  const wordpressIntegrations = useMemo(() => integrations?.filter(i => i.provider === 'WordPress') || [], [integrations]);
  const selectedWebflowIntegration = useMemo(() => webflowIntegrations.find(i => i.id === selectedWebflowIntegrationId), [webflowIntegrations, selectedWebflowIntegrationId]);

  const isProUserByEmail = PRO_USERS.includes(currentUser?.email?.toLowerCase() || '');

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isEnterprise = profile?.planId === 'enterprise';
    const isTrialActive = profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro' || profile?.trialStatus === 'standard';
    const isPro = profile?.planId === 'pro' || isProUserByEmail || isEnterprise || isTrialActive || !!profile?.lifetimeTier;
    const uploadLimit = isEnterprise ? 100 : (isPro ? 10 : 0);

    if (uploadLimit === 0) {
        toast({ title: 'Upgrade Required', description: 'Bulk generation is a Pro feature. Please upgrade your plan.', variant: 'destructive'});
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target?.result as string;
        const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');
        if (lines.length < 2) {
            toast({ title: 'Invalid CSV', description: 'CSV file must have a header row and at least one data row.', variant: 'destructive' });
            return;
        }

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
        const requiredHeaders = ['blog title', 'primary keyword', 'secondary keywords'];

        if (!requiredHeaders.every(h => headers.includes(h))) {
            toast({
                title: 'Invalid CSV Headers',
                description: 'CSV must contain "Blog title", "primary keyword", and "secondary keywords" columns (case-insensitive).',
                variant: 'destructive'
            });
            return;
        }

        const titleIndex = headers.indexOf('blog title');
        const primaryIndex = headers.indexOf('primary keyword');
        const secondaryIndex = headers.indexOf('secondary keywords');

        const data: CsvRow[] = lines.slice(1, uploadLimit + 1).map((line, index) => {
            const values = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g)?.map(v => v.trim().replace(/"/g, '')) || [];
            return {
                id: index,
                'Blog title': values[titleIndex] || '',
                'primary keyword': values[primaryIndex] || '',
                'secondary keywords': values[secondaryIndex] || ''
            };
        }).filter(row => row['Blog title']);
        

        if (data.length === 0) {
            toast({ title: 'No Data Found', description: 'The CSV file does not contain any valid blog topics.', variant: 'destructive'});
            return;
        }

        if (lines.length - 1 > uploadLimit) {
          toast({ title: `Limit Reached (${uploadLimit})`, description: `You can only upload up to ${uploadLimit} articles at a time.`});
        }
        
        setCsvData(data);
        setArticles(data.map(d => ({
            id: d.id,
            title: d['Blog title'],
            primaryKeyword: d['primary keyword'],
            secondaryKeywords: d['secondary keywords'],
            status: 'Pending'
        })));
    };
    reader.readAsText(file);
  };
  
  const setArticleState = useCallback((id: number, state: Partial<ArticleState>) => {
    setArticles(prev => prev.map(a => (a.id === id ? { ...a, ...state } : a)));
  }, []);

  const generateBlogMutation = useMutation({
    mutationFn: async (article: ArticleState) => {
      if (!currentUser) throw new Error("User not authenticated.");
  
      setArticleState(article.id, { status: 'Generating', aiScore: 0 });
      const generatedResult = await generateBlogPost({
          userId: currentUser.uid,
          blogTitle: article.title,
          primaryKeyword: article.primaryKeyword,
          secondaryKeyword: article.secondaryKeywords,
          language: generationLanguage, 
          tone: 'Storytelling',
          targetWordCount: 800,
          generateComparisonTable: 'no',
          knowledgeBase: confirmedKnowledgeContent || undefined,
      });
      if (!generatedResult.blogPost) {
          throw new Error("Blog generation failed to produce content.");
      }
  
      let currentHtml = generatedResult.blogPost;
      let currentMetaTitle = generatedResult.metaTitle;
      let currentMetaDescription = generatedResult.metaDescription;
  
      setArticleState(article.id, { status: 'OptimizingSEO', seoScore: null });
      const seoAnalysis = await analyzeOnPageSEO({
          htmlContent: currentHtml,
          metaTitle: currentMetaTitle,
          metaDescription: currentMetaDescription,
          primaryKeyword: article.primaryKeyword
      });
      
      const enhancedSeoResult = await enhanceSeo({
          htmlContent: currentHtml,
          metaTitle: currentMetaTitle,
          metaDescription: currentMetaDescription,
          primaryKeyword: article.primaryKeyword,
          seoAnalysis: seoAnalysis,
          language: generationLanguage,
      });
      
      currentHtml = enhancedSeoResult.enhancedHtmlContent;
      currentMetaTitle = enhancedSeoResult.enhancedMetaTitle;
      currentMetaDescription = enhancedSeoResult.enhancedMetaDescription;

      setArticleState(article.id, { status: 'Humanizing' });
      const finalHumanization = await advancedHumanizeText({
          htmlContent: currentHtml,
          blogTitle: article.title,
          primaryKeyword: article.primaryKeyword,
          secondaryKeyword: article.secondaryKeywords,
          language: generationLanguage,
          tone: 'Storytelling',
          targetWordCount: 800,
          humanizationLevel: 1,
      });

      if (finalHumanization.humanizedHtmlContent) {
          currentHtml = finalHumanization.humanizedHtmlContent;
      }
      
      setArticleState(article.id, { status: 'Finalizing' });
      const finalSeoCheck = await analyzeOnPageSEO({
          htmlContent: currentHtml,
          metaTitle: currentMetaTitle,
          metaDescription: currentMetaDescription,
          primaryKeyword: article.primaryKeyword
      });
      
      const langCodeMap: { [key: string]: string } = { 'German': 'de', 'Ukrainian': 'uk', 'English': 'en', 'Finnish': 'fi', 'Italian': 'it', 'Spanish': 'es', 'French': 'fr', 'Danish': 'da', 'Dutch': 'nl' };
      const langInput = (generationLanguage || 'English').toLowerCase();
      const langCode = langCodeMap[generationLanguage] || langInput.substring(0, 2);

      const blogId = await addBlogPost({
          userId: currentUser.uid,
          writerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Unknown',
          title: article.title,
          content: currentHtml,
          primaryKeyword: article.primaryKeyword,
          secondaryKeywords: article.secondaryKeywords.split(',').map(k => k.trim()),
          aiScore: 0,
          seoScore: finalSeoCheck.seoScore,
          humanizationCount: 1, 
          tone: 'Storytelling',
          status: 'Generated',
          metaTitle: currentMetaTitle,
          metaDescription: currentMetaDescription,
          language: langCode,
      });
  
      return { ...article, blogId, aiScore: 0, seoScore: finalSeoCheck.seoScore, content: currentHtml, metaTitle: currentMetaTitle, metaDescription: currentMetaDescription };
    },
    onSuccess: (data) => {
        setArticleState(data.id, { status: 'Generated', blogId: data.blogId, aiScore: data.aiScore, seoScore: data.seoScore, content: data.content, metaTitle: data.metaTitle, metaDescription: data.metaDescription });
        queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
    },
    onError: (error: Error, variables) => {
        setArticleState(variables.id, { status: 'Error', errorMessage: formatServerActionGenerationError(error) });
    }
  });
  
  const processQueue = useCallback(async () => {
    if (isProcessingQueue.current || generationQueue.current.length === 0) {
        if (generationQueue.current.length === 0 && isGeneratingAll) {
            setCurrentGeneratingTopic(null);
            setIsGeneratingAll(false);
            toast({ title: 'Bulk Generation Complete!', description: 'All articles have been processed.' });
        }
        isProcessingQueue.current = false;
        return;
    }

    isProcessingQueue.current = true;
    const topic = generationQueue.current.shift();

    if (topic) {
        const totalToGenerate = articles.filter(a => a.status === 'Pending').length + generationQueue.current.length;
        const generatedCount = totalToGenerate - generationQueue.current.length;
        setGenerationProgress((generatedCount / totalToGenerate) * 100);
        setCurrentGeneratingTopic(topic.title);

        try {
            await generateBlogMutation.mutateAsync(topic);
        } catch (e) {}
    }

    isProcessingQueue.current = false;
    requestAnimationFrame(processQueue);
  }, [isGeneratingAll, articles, generateBlogMutation, toast]);


  const handleStartGeneration = useCallback(() => {
    if (isGeneratingAll) return;

    setIsGeneratingAll(true);
    setGenerationProgress(0);
    const toGenerate = articles.filter(a => a.status === 'Pending');
    if (toGenerate.length === 0) {
        toast({ title: 'All blogs already generated!', description: 'There are no pending topics to write.' });
        setIsGeneratingAll(false);
        return;
    }
    toast({ title: 'Starting Generation...', description: `Preparing to write ${toGenerate.length} blog posts.` });
    
    generationQueue.current = [...toGenerate];
    if (!isProcessingQueue.current) processQueue();
  }, [articles, processQueue, toast, isGeneratingAll]);

  const handleRetryArticle = useCallback((article: ArticleState) => {
    setArticleState(article.id, { status: 'Pending', errorMessage: undefined });
    generationQueue.current = [{ ...article, status: 'Pending' }];
    if (!isProcessingQueue.current) processQueue();
  }, [setArticleState, processQueue]);

  const handleRetryAllFailed = useCallback(() => {
    const failed = articles.filter(a => a.status === 'Error');
    if (failed.length === 0) return;
    failed.forEach(a => setArticleState(a.id, { status: 'Pending', errorMessage: undefined }));
    setIsGeneratingAll(true);
    setGenerationProgress(0);
    generationQueue.current = failed.map(a => ({ ...a, status: 'Pending' as TopicStatus }));
    if (!isProcessingQueue.current) processQueue();
  }, [articles, setArticleState, processQueue]);

  useEffect(() => {
    if (collectionId.trim() && selectedWebflowIntegration?.credentials.apiKey) {
        setIsFetchingFields(true);
        getWebflowCollectionFields({
            apiKey: selectedWebflowIntegration.credentials.apiKey,
            collectionId: collectionId.trim()
        })
        .then(result => {
            if (result.error) {
                toast({ title: 'Error fetching fields', description: result.error, variant: 'destructive' });
                setWebflowFields([]);
            } else {
                setWebflowFields(result.fields || []);
            }
        })
        .finally(() => setIsFetchingFields(false));
    } else {
        setWebflowFields([]);
    }
  }, [collectionId, selectedWebflowIntegration, toast]);

  const webflowPublishMutation = useMutation({
    mutationFn: async () => {
        if (!publishingArticle || !selectedWebflowIntegration?.credentials.apiKey || !publishingArticle.content) throw new Error("Missing data.");
        return publishToWebflow({
            apiKey: selectedWebflowIntegration.credentials.apiKey,
            collectionId,
            title: publishingArticle.title,
            slug: createSlug(publishingArticle.title),
            content: publishingArticle.content,
            fieldMappings: fieldMappings,
            blogMetaTitle: publishingArticle.metaTitle,
            blogMetaDescription: publishingArticle.metaDescription,
        });
    },
    onSuccess: (result) => {
        if (result.success && publishingArticle?.blogId) {
            toast({ title: 'Published to Webflow!', description: 'Blog sent as draft.' });
            updateBlogPost(publishingArticle.blogId, { status: 'Draft' });
            setArticleState(publishingArticle.id, { status: 'Draft' });
            setIsWebflowPublishDialogOpen(false);
        } else {
            toast({ title: 'Publish Failed', description: result.error || 'Unknown error', variant: 'destructive' });
        }
    }
  });

  const wpPublishMutation = useMutation({
    mutationFn: async () => {
        if (!publishingArticle || !publishingArticle.content) throw new Error("Missing data.");
        const wpInteg = wordpressIntegrations.find(i => i.id === selectedWpIntegrationId);
        if (!wpInteg?.credentials.siteUrl) throw new Error("Invalid WP integration.");

        return publishToWordPress({
            credentials: {
                siteUrl: wpInteg.credentials.siteUrl,
                username: wpInteg.credentials.username!,
                applicationPassword: wpInteg.credentials.applicationPassword!
            },
            title: publishingArticle.title,
            content: publishingArticle.content,
            status: wpPostStatus,
            excerpt: publishingArticle.metaDescription,
        });
    },
    onSuccess: (result) => {
        if (result.success && publishingArticle?.blogId) {
            toast({ title: 'Published to WordPress!', description: 'Blog sent successfully.' });
            updateBlogPost(publishingArticle.blogId, { status: wpPostStatus === 'publish' ? 'Published' : 'Draft' });
            setArticleState(publishingArticle.id, { status: wpPostStatus === 'publish' ? 'Published' : 'Draft' });
            setIsWpPublishDialogOpen(false);
        } else {
            toast({ title: 'Publish Failed', description: result.error || 'Unknown error', variant: 'destructive' });
        }
    }
  });

    const renderTopicStatus = (article: ArticleState) => {
        switch (article.status) {
            case 'Published': return <Badge variant="default" className="bg-green-600"><CheckCircle className="mr-1.5 h-4 w-4"/>Published</Badge>;
            case 'Draft': return <Badge variant="secondary"><Edit className="mr-1.5 h-4 w-4"/>Drafted</Badge>;
            case 'Generated': return (
                <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline"><Link href={`/dashboard/blogs/${article.blogId}`}><FileText className="mr-2 h-4 w-4" /> View</Link></Button>
                    <Button size="sm" onClick={() => { setPublishingArticle(article); setIsWebflowPublishDialogOpen(true); }} disabled={webflowIntegrations.length === 0}><Share className="mr-2 h-4 w-4" /> Webflow</Button>
                    <Button size="sm" onClick={() => { setPublishingArticle(article); setIsWpPublishDialogOpen(true); }} disabled={ wordpressIntegrations.length === 0 }><Share className="mr-2 h-4 w-4" /> WordPress</Button>
                </div>
            );
            case 'Error': return (
                <div className="flex items-center gap-2">
                    <Badge variant="destructive" title={article.errorMessage}><XCircle className="mr-1.5 h-4 w-4"/>Error</Badge>
                    <Button size="sm" variant="outline" onClick={() => handleRetryArticle(article)} disabled={isGeneratingAll}>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />Retry
                    </Button>
                </div>
            );
            default: return <Badge variant="secondary"><Loader2 className="mr-2 h-4 w-4 animate-spin" />{article.status}...</Badge>;
        }
    };

    const handleKnowledgeSelectionChange = (itemId: string) => {
        setSelectedKnowledgeIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(itemId)) newSet.delete(itemId);
            else newSet.add(itemId);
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

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <Card className="max-w-6xl mx-auto shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <Rocket className="w-8 h-8 text-primary" />
            <div>
              <CardTitle className="text-2xl">Bulk Article Generator</CardTitle>
              <CardDescription>Upload a CSV with your blog ideas and generate them all at once.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="space-y-4">
                <div className="flex flex-wrap items-start gap-4">
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                        <Label htmlFor="csv-upload">Upload CSV</Label>
                        <Input id="csv-upload" type="file" accept=".csv" onChange={handleFileUpload} />
                        <p className="text-xs text-muted-foreground">Columns: "Blog title", "primary keyword", "secondary keywords".</p>
                    </div>
                    <div className="grid w-full max-w-[180px] items-center gap-1.5">
                        <Label htmlFor="bulk-lang-select">Language</Label>
                        <Input 
                            id="bulk-lang-select" 
                            value={generationLanguage} 
                            onChange={(e) => setGenerationLanguage(e.target.value)} 
                            placeholder="e.g., English"
                        />
                        <p className="text-xs text-transparent select-none">Spacer</p>
                    </div>
                </div>
                <div className="mt-2">
                    <Button 
                        variant="outline"
                        onClick={() => setIsBrainDialogOpen(true)}
                        disabled={isLoadingKnowledge}
                    >
                        <BrainCircuit className="mr-2 h-4 w-4" />
                        Use Brain
                    </Button>
                </div>
            </div>
             {confirmedKnowledgeContent && (
                <Alert>
                    <BrainCircuit className="h-4 w-4" />
                    <AlertTitle>Knowledge Context Applied</AlertTitle>
                    <AlertDescription>
                        {selectedKnowledgeIds.size} item(s) from your Brain will be used as context for generation.
                    </AlertDescription>
                </Alert>
            )}
            {isGeneratingAll && (
                <div className="space-y-2">
                    <Progress value={generationProgress} className="w-full" />
                    <p className="text-sm text-center text-muted-foreground">
                        {currentGeneratingTopic ? `Generating: "${currentGeneratingTopic}"...` : 'Starting...'}
                    </p>
                </div>
            )}
            {articles.length > 0 && (
                <div className="border rounded-lg">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Title</TableHead>
                                <TableHead>AI Score</TableHead>
                                <TableHead>SEO Score</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {articles.map(article => (
                                <TableRow key={article.id}>
                                    <TableCell className="font-medium max-w-xs truncate">{article.title}</TableCell>
                                    <TableCell>{article.aiScore !== null && article.aiScore !== undefined ? `${article.aiScore}%` : 'N/A'}</TableCell>
                                    <TableCell>{article.seoScore !== null && article.seoScore !== undefined ? `${article.seoScore}%` : 'N/A'}</TableCell>
                                    <TableCell>{renderTopicStatus(article)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </CardContent>
        <CardFooter className="flex gap-3">
            <Button onClick={handleStartGeneration} disabled={isGeneratingAll || articles.length === 0 || articles.every(a => a.status !== 'Pending')}>
                {isGeneratingAll ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Wand2 className="mr-2 h-4 w-4"/>}
                Start Writing All
            </Button>
            {articles.some(a => a.status === 'Error') && (
                <Button variant="outline" onClick={handleRetryAllFailed} disabled={isGeneratingAll}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Retry All Failed
                </Button>
            )}
        </CardFooter>
      </Card>

      {/* Webflow Dialog */}
      <Dialog open={isWebflowPublishDialogOpen} onOpenChange={setIsWebflowPublishDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish to Webflow</DialogTitle>
            <DialogDescription>Select your Webflow site and map the content fields.</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
             <div className="space-y-2">
              <Label>Webflow Site</Label>
              <Select onValueChange={setSelectedWebflowIntegrationId}>
                  <SelectTrigger><SelectValue placeholder="Select a Webflow site..." /></SelectTrigger>
                  <SelectContent>
                      {webflowIntegrations.map(integ => (
                          <SelectItem key={integ.id} value={integ.id}>
                              {integ.credentials.siteId || `Integration ${integ.id.substring(0,6)}`}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Collection ID</Label>
              <Input
                placeholder="Enter your Webflow Collection ID"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                disabled={!selectedWebflowIntegrationId}
              />
            </div>
            {isFetchingFields && <Loader2 className="animate-spin mx-auto" />}
            {webflowFields.length > 0 && !isFetchingFields && (
              <>
                <div className="space-y-2">
                  <Label>Main Content (Rich Text)</Label>
                  <Select onValueChange={(slug) => setFieldMappings(f => ({ ...f, content: slug }))} value={fieldMappings.content}>
                    <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields.filter(f => f.type === 'RichText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Meta Title (Plain Text)</Label>
                  <Select onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaTitle: slug }))} value={fieldMappings.metaTitle}>
                    <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields.filter(f => f.type === 'PlainText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Meta Description (Plain Text)</Label>
                  <Select onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaDescription: slug }))} value={fieldMappings.metaDescription}>
                    <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields.filter(f => f.type === 'PlainText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button onClick={() => webflowPublishMutation.mutate()} disabled={webflowPublishMutation.isPending || !fieldMappings.content}>
              {webflowPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WordPress Dialog */}
      <Dialog open={isWpPublishDialogOpen} onOpenChange={setIsWpPublishDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Publish to WordPress</DialogTitle>
                <DialogDescription>Select your WordPress site and post status.</DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                <div className="space-y-2">
                    <Label>WordPress Site</Label>
                    <Select onValueChange={setSelectedWpIntegrationId}>
                        <SelectTrigger><SelectValue placeholder="Select a site..." /></SelectTrigger>
                        <SelectContent>
                            {wordpressIntegrations.map(integ => (
                                <SelectItem key={integ.id} value={integ.id}>{integ.credentials.siteUrl}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={wpPostStatus} onValueChange={(v: any) => setWpPostStatus(v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="publish">Publish</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <DialogFooter>
                <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
                <Button onClick={() => wpPublishMutation.mutate()} disabled={wpPublishMutation.isPending || !selectedWpIntegrationId}>
                    {wpPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Publish
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Brain Dialog */}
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
    </div>
  );
}
