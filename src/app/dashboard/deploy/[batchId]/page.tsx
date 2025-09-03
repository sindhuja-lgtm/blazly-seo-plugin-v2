
'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { getDeploy, addBlogPost, getUserBlogPosts, getIntegrations, updateBlogPost, getKnowledgeBaseItems } from '@/lib/firebase/firestoreService';
import type { Deploy, Topic } from '@/lib/firebase/firestoreService';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { analyzeOnPageSEO } from '@/ai/flows/analyze-seo-onpage';
import { enhanceSeo } from '@/ai/flows/enhance-seo';
import { publishToWebflow } from '@/ai/flows/publish-to-webflow-flow';
import { publishToWordPress } from '@/ai/flows/publish-to-wordpress-flow';
import { getWebflowCollectionFields } from '@/ai/tools/get-webflow-collection-fields-tool';
import type { WebflowField } from '@/ai/types';
import { convertHtmlToText, cn } from '@/lib/utils';
import type { Blog } from '@/types/blog';
import type { Integration } from '@/types/integration';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import { Loader2, CheckCircle, FileText, Anchor, Star, Wand2, ArrowLeft, Bot, ShieldCheck, CalendarDays, Pen, Share, Edit, BrainCircuit, X, Rocket as RocketIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
  } from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';

type TopicStatus = 'Generated' | 'Pending' | 'Generating' | 'Humanizing' | 'Error' | 'Published' | 'Draft' | 'OptimizingSEO' | 'Finalizing';

interface TopicState {
    status: TopicStatus;
    blogId?: string;
    errorMessage?: string;
    humanizationPass?: number;
    aiScore?: number;
    seoScore?: number;
    content?: string;
    metaTitle?: string;
    metaDescription?: string;
}

type TopicWithStatus = Topic & TopicState;


export default function DeployPage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const { currentUser } = useAuth();
    const deployId = typeof params.batchId === 'string' ? params.batchId : '';
    
    const [topicsWithStatus, setTopicsWithStatus] = useState<TopicWithStatus[]>([]);

    // State for the generation process
    const [isGeneratingAll, setIsGeneratingAll] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [currentGeneratingTopic, setCurrentGeneratingTopic] = useState<string | null>(null);

    // Brain/Knowledge Base State
    const [isBrainDialogOpen, setIsBrainDialogOpen] = useState(false);
    const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set());
    const [confirmedKnowledgeContent, setConfirmedKnowledgeContent] = useState<string>('');

    // Calendar popover state
    const [openPopoverId, setOpenPopoverId] = useState<string | null>(null);


    // Publishing state
    const [publishingTopic, setPublishingTopic] = useState<TopicWithStatus | null>(null);
    const [isWebflowPublishDialogOpen, setIsWebflowPublishDialogOpen] = useState(false);
    const [isWpPublishDialogOpen, setIsWpPublishDialogOpen] = useState(false);
    const [collectionId, setCollectionId] = useState('');
    const [webflowFields, setWebflowFields] = useState<WebflowField[]>([]);
    const [isFetchingFields, setIsFetchingFields] = useState(false);
    const [fieldMappings, setFieldMappings] = useState({ content: '', metaTitle: '', metaDescription: '' });
    const [wpPostStatus, setWpPostStatus] = useState<'draft' | 'publish'>('draft');

    // Bulk publishing state
    const [isBulkPublishing, setIsBulkPublishing] = useState(false);
    const [bulkPublishProgress, setBulkPublishProgress] = useState(0);
    const [isBulkPublishDialogOpen, setIsBulkPublishDialogOpen] = useState(false);
    const [bulkPublishPlatform, setBulkPublishPlatform] = useState<'webflow' | 'wordpress' | null>(null);

    const { data: deploy, isLoading: isLoadingDeploy, isError: isDeployError, error: deployError } = useQuery<Deploy | null, Error>({
        queryKey: ['deploy', deployId],
        queryFn: () => getDeploy(deployId),
        enabled: !!deployId,
        retry: false,
    });

    const { data: generatedBlogs, isLoading: isLoadingBlogs } = useQuery<Blog[], Error>({
        queryKey: ['userBlogs', currentUser?.uid],
        queryFn: () => getUserBlogPosts(currentUser!.uid),
        enabled: !!currentUser && !!deploy, 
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
    
    const webflowIntegration = useMemo(() => integrations?.find(i => i.provider === 'Webflow'), [integrations]);
    const wordpressIntegration = useMemo(() => integrations?.find(i => i.provider === 'WordPress'), [integrations]);

    useEffect(() => {
        if (!deploy) return;
    
        const allTopics = [deploy.pillarTopic, ...deploy.clusterTopics];
        if (!generatedBlogs) {
            // Blogs are still loading, show pending status
            const pendingTopics = allTopics.map(topic => ({ ...topic, status: 'Pending' as const }));
            setTopicsWithStatus(pendingTopics);
            return;
        }

        const blogMapByTitle = new Map(generatedBlogs.map(b => [b.title, b]));
    
        const initialTopicsWithStatus = allTopics.map(topic => {
            const existingBlog = blogMapByTitle.get(topic.title);
            if (existingBlog) {
                return { 
                    ...topic,
                    publishDate: topic.publishDate, // Ensure the original date is kept
                    status: existingBlog.status === 'Published' ? 'Published' : (existingBlog.status === 'Draft' ? 'Draft' : 'Generated'),
                    blogId: existingBlog.id, 
                    aiScore: existingBlog.aiScore,
                    seoScore: existingBlog.seoScore,
                    content: existingBlog.content,
                    metaTitle: existingBlog.metaTitle,
                    metaDescription: existingBlog.metaDescription,
                };
            }
            return { ...topic, status: 'Pending' as const };
        });
    
        setTopicsWithStatus(initialTopicsWithStatus);
    
    }, [deploy, generatedBlogs]);


    const pendingTopics = useMemo(() => {
        return topicsWithStatus.filter(t => t.status === 'Pending');
    }, [topicsWithStatus]);

    const allBlogsGenerated = useMemo(() => {
        return topicsWithStatus.length > 0 && topicsWithStatus.every(t => t.status !== 'Pending' && t.status !== 'Generating' && t.status !== 'Error' && t.status !== 'Humanizing' && t.status !== 'OptimizingSEO' && t.status !== 'Finalizing');
    }, [topicsWithStatus]);
    
    const setTopicState = (title: string, state: Partial<TopicState>) => {
        setTopicsWithStatus(prev =>
            prev.map(t => (t.title === title ? { ...t, ...state } : t))
        );
    };

    const generateBlogMutation = useMutation({
        mutationFn: async (topic: Topic) => {
            if (!currentUser) throw new Error("User not authenticated.");

            // 1. Generate the blog post
            setTopicState(topic.title, { status: 'Generating' });
            const generatedResult = await generateBlogPost({
                blogTitle: topic.title,
                primaryKeyword: topic.primaryKeyword,
                secondaryKeyword: topic.secondaryKeywords.join(', '),
                tone: 'Storytelling',
                targetWordCount: topic.wordCount,
                generateComparisonTable: 'no',
                knowledgeBase: confirmedKnowledgeContent || undefined,
            });
            
            if (!generatedResult.blogPost) {
                throw new Error("Blog generation failed to produce content.");
            }

            let currentHtml = generatedResult.blogPost;
            let currentMetaTitle = generatedResult.metaTitle;
            let currentMetaDescription = generatedResult.metaDescription;

            // 2. Iteratively humanize the content
            const initialAnalysis = await analyzeContentAuthenticity({ textContent: convertHtmlToText(currentHtml) });
            let aiScore = initialAnalysis.aiLikelihoodScore;
            let humanizationPass = 0;
            const MAX_PASSES = 5;

            while (aiScore >= 10 && humanizationPass < MAX_PASSES) {
                humanizationPass++;
                setTopicState(topic.title, {
                    status: 'Humanizing',
                    humanizationPass: humanizationPass,
                    aiScore: aiScore
                });
                
                const humanizedResult = await advancedHumanizeText({
                    htmlContent: currentHtml,
                    blogTitle: topic.title,
                    tone: 'Storytelling',
                    aiAnalysisFeedback: humanizationPass === 1 ? initialAnalysis : undefined,
                    humanizationLevel: humanizationPass,
                });

                if (humanizedResult.error || !humanizedResult.humanizedHtmlContent) {
                    throw new Error(humanizedResult.error || "Humanization failed during loop.");
                }
                currentHtml = humanizedResult.humanizedHtmlContent;
                aiScore = Math.floor(aiScore / 2);
            }

            // 3. Optimize for SEO
            setTopicState(topic.title, { status: 'OptimizingSEO', aiScore });
            const seoAnalysis = await analyzeOnPageSEO({
                htmlContent: currentHtml,
                metaTitle: currentMetaTitle,
                metaDescription: currentMetaDescription,
                primaryKeyword: topic.primaryKeyword
            });

            const enhancedSeoResult = await enhanceSeo({
                htmlContent: currentHtml,
                metaTitle: currentMetaTitle,
                metaDescription: currentMetaDescription,
                primaryKeyword: topic.primaryKeyword,
                seoAnalysis: seoAnalysis
            });

            // 4. Final humanization pass
            setTopicState(topic.title, { status: 'Finalizing' });
            const finalHumanization = await advancedHumanizeText({
                htmlContent: enhancedSeoResult.enhancedHtmlContent,
                blogTitle: topic.title,
                primaryKeyword: topic.primaryKeyword,
                tone: 'Storytelling',
                humanizationLevel: humanizationPass + 1,
            });

            currentHtml = finalHumanization.humanizedHtmlContent || enhancedSeoResult.enhancedHtmlContent;
            currentMetaTitle = enhancedSeoResult.enhancedMetaTitle;
            currentMetaDescription = enhancedSeoResult.enhancedMetaDescription;

            const finalSeoCheck = await analyzeOnPageSEO({
                htmlContent: currentHtml,
                metaTitle: currentMetaTitle,
                metaDescription: currentMetaDescription,
                primaryKeyword: topic.primaryKeyword
            });
            
            // 5. Save the final blog post to Firestore
            const blogId = await addBlogPost({
                userId: currentUser.uid,
                title: topic.title,
                content: currentHtml,
                primaryKeyword: topic.primaryKeyword,
                secondaryKeywords: topic.secondaryKeywords,
                aiScore: aiScore,
                seoScore: finalSeoCheck.seoScore,
                humanizationCount: humanizationPass + 1,
                tone: 'Storytelling',
                status: 'Generated',
                metaTitle: currentMetaTitle,
                metaDescription: currentMetaDescription,
            });

            return { ...topic, blogId, aiScore, seoScore: finalSeoCheck.seoScore, content: currentHtml, metaTitle: currentMetaTitle, metaDescription: currentMetaDescription };
        },
        onSuccess: (data) => {
            setTopicState(data.title, { status: 'Generated', blogId: data.blogId, aiScore: data.aiScore, seoScore: data.seoScore, content: data.content, metaTitle: data.metaTitle, metaDescription: data.metaDescription });
            queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
        },
        onError: (error: Error, variables) => {
            setTopicState(variables.title, { status: 'Error', errorMessage: error.message });
        }
    });

    const handleGenerateAll = async () => {
        setIsGeneratingAll(true);
        setGenerationProgress(0);
        const totalToGenerate = pendingTopics.length;
        if (totalToGenerate === 0) {
            toast({ title: 'All blogs already generated!', description: 'There are no pending topics to write.' });
            setIsGeneratingAll(false);
            return;
        }

        toast({ title: 'Starting Generation...', description: `Preparing to write ${totalToGenerate} blog posts.` });

        for (let i = 0; i < totalToGenerate; i++) {
            const topic = pendingTopics[i];
            setCurrentGeneratingTopic(topic.title);
            
            try {
                await generateBlogMutation.mutateAsync(topic);
            } catch (e) {
                // onError in mutation handles state updates
            }

            setGenerationProgress(((i + 1) / totalToGenerate) * 100);
        }

        setCurrentGeneratingTopic(null);
        setIsGeneratingAll(false);
        toast({ title: 'Generation Complete!', description: 'All pending blogs have been processed.' });
    };

    const handleDateChange = (topicTitle: string, date: Date | undefined) => {
        if (date) {
            setTopicsWithStatus(prevTopics =>
                prevTopics.map(t =>
                    t.title === topicTitle
                        ? { ...t, publishDate: format(date, 'MMMM d, yyyy') }
                        : t
                )
            );
            setOpenPopoverId(null);
        }
    };

    // Publishing logic
    useEffect(() => {
        if (collectionId.trim() && webflowIntegration?.credentials.apiKey) {
            setIsFetchingFields(true);
            getWebflowCollectionFields({
                apiKey: webflowIntegration.credentials.apiKey,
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
    }, [collectionId, webflowIntegration, toast]);
    
    const webflowPublishMutation = useMutation({
        mutationFn: (topic: TopicWithStatus) => {
            if (!topic || !webflowIntegration?.credentials.apiKey || !topic.content) throw new Error("Blog data or Webflow API key not available.");
            if (!fieldMappings.content) throw new Error("Main Content field mapping is required.");

            const slug = topic.title.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');

            return publishToWebflow({
                apiKey: webflowIntegration.credentials.apiKey,
                collectionId,
                title: topic.title,
                slug: slug,
                content: topic.content,
                fieldMappings: fieldMappings,
                blogMetaTitle: topic.metaTitle,
                blogMetaDescription: topic.metaDescription,
            });
        },
        onSuccess: async (result, topic) => {
            if (result.success && topic?.blogId) {
                toast({ title: 'Published to Webflow!', description: `"${topic.title}" sent as a draft.` });
                await updateBlogPost(topic.blogId, { status: 'Draft' });
                setTopicState(topic.title, { status: 'Draft' });
            } else {
                throw new Error(result.error || `Failed to publish "${topic.title}"`);
            }
        },
    });

    const wpPublishMutation = useMutation({
        mutationFn: (topic: TopicWithStatus) => {
            if (!currentUser || !topic || !topic.content) throw new Error("User or blog data not available.");
            if (!wordpressIntegration || !wordpressIntegration.credentials.siteUrl || !wordpressIntegration.credentials.username || !wordpressIntegration.credentials.applicationPassword) {
                throw new Error("WordPress integration not configured properly.");
            }

            // For bulk publishing, we set the date from the topic
            const postDate = isBulkPublishing ? new Date(topic.publishDate).toISOString() : undefined;
            const postStatus = isBulkPublishing ? 'future' : wpPostStatus;

            return publishToWordPress({
                credentials: {
                    siteUrl: wordpressIntegration.credentials.siteUrl,
                    username: wordpressIntegration.credentials.username,
                    applicationPassword: wordpressIntegration.credentials.applicationPassword
                },
                title: topic.title,
                content: topic.content,
                status: postStatus,
                date: postDate,
                excerpt: topic.metaDescription,
            });
        },
        onSuccess: async (result, topic) => {
            if (result.success && topic?.blogId) {
                const newStatus = isBulkPublishing ? 'Draft' : (wpPostStatus === 'publish' ? 'Published' : 'Draft');
                const message = isBulkPublishing ? `"${topic.title}" has been scheduled in WordPress.` : `Your blog has been sent to WordPress as a ${wpPostStatus}.`;
                toast({ title: 'Published to WordPress!', description: message });
                await updateBlogPost(topic.blogId, { status: newStatus });
                setTopicState(topic.title, { status: newStatus });
            } else {
                 throw new Error(result.error || `Failed to publish "${topic.title}"`);
            }
        },
    });

    const handleBulkPublish = async () => {
        setIsBulkPublishing(true);
        setIsBulkPublishDialogOpen(false);
        setBulkPublishProgress(0);

        const topicsToPublish = topicsWithStatus.filter(t => t.status === 'Generated' || t.status === 'Draft');
        const totalToPublish = topicsToPublish.length;

        toast({ title: `Starting Bulk Publish to ${bulkPublishPlatform}`, description: `Publishing ${totalToPublish} articles...` });

        for(let i = 0; i < totalToPublish; i++) {
            const topic = topicsToPublish[i];
            try {
                if (bulkPublishPlatform === 'wordpress') {
                    await wpPublishMutation.mutateAsync(topic);
                } else if (bulkPublishPlatform === 'webflow') {
                    await webflowPublishMutation.mutateAsync(topic);
                }
            } catch (error: any) {
                toast({ title: 'Publish Error', description: error.message, variant: 'destructive' });
                // We can decide to stop or continue on error. For now, we continue.
            }
            setBulkPublishProgress(((i + 1) / totalToPublish) * 100);
        }

        toast({ title: 'Bulk Publish Complete!', description: `All articles have been processed.` });
        setIsBulkPublishing(false);
        queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
    }

    const handleOpenWebflowDialog = (topic: TopicWithStatus) => {
        setPublishingTopic(topic);
        setIsWebflowPublishDialogOpen(true);
    };

    const handleOpenWpDialog = (topic: TopicWithStatus) => {
        setPublishingTopic(topic);
        setIsWpPublishDialogOpen(true);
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
        toast({ title: "Knowledge Applied", description: `${selectedItems.length} item(s) will be used as context for the next generation.` });
    };

    const isLoading = isLoadingDeploy || (!!deploy && isLoadingBlogs);

    if (isLoadingDeploy) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <div className="flex flex-wrap gap-4 justify-between items-center mb-8">
                    <div>
                        <Skeleton className="h-9 w-64 mb-2" />
                        <Skeleton className="h-5 w-80" />
                    </div>
                    <Skeleton className="h-10 w-44" />
                </div>
                <div className="space-y-6">
                    {[...Array(4)].map((_, i) => (
                        <Card key={i}>
                            <CardHeader className="flex flex-row flex-wrap gap-4 justify-between items-start">
                                <div className="flex-1 space-y-2">
                                    <Skeleton className="h-6 w-3/4" />
                                    <Skeleton className="h-4 w-1/2" />
                                </div>
                                <div className="flex-shrink-0">
                                   <Skeleton className="h-10 w-32" />
                                </div>
                            </CardHeader>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }
    
    if (isDeployError || !deploy) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <Card className="bg-destructive/10 border-destructive">
                    <CardHeader><CardTitle className="text-destructive">Error Fetching Deployment</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-destructive-foreground">There was an error fetching the deployment details. It may not exist or you may not have access.</p>
                        <p className="text-xs text-destructive-foreground/80 mt-2">{deployError?.message || 'Unknown error'}</p>
                        <Button asChild className="mt-4"><Link href="/dashboard/saved-strategies">Back to Saved Strategies</Link></Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const renderTopicStatus = (topic: TopicWithStatus) => {
        switch (topic.status) {
            case 'Published':
                return <Badge variant="default" className="bg-green-600"><CheckCircle className="mr-1.5 h-4 w-4"/>Published</Badge>;
            case 'Draft':
                return <Badge variant="secondary"><Edit className="mr-1.5 h-4 w-4"/>Drafted</Badge>;
            case 'Generated':
                return (
                    <div className="flex flex-col sm:flex-row gap-2 items-center">
                        <Button asChild size="sm" variant="outline">
                            <Link href={`/dashboard/blogs/${topic.blogId}`}>
                                <FileText className="mr-2 h-4 w-4" /> View
                            </Link>
                        </Button>
                        <Button size="sm" onClick={() => handleOpenWebflowDialog(topic)} disabled={!webflowIntegration}>
                            <Share className="mr-2 h-4 w-4" /> Webflow
                        </Button>
                        <Button size="sm" onClick={() => handleOpenWpDialog(topic)} disabled={!wordpressIntegration}>
                            <Share className="mr-2 h-4 w-4" /> WordPress
                        </Button>
                    </div>
                );
            case 'Generating':
                return <Badge variant="secondary"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</Badge>;
            case 'Humanizing':
                 return <Badge variant="secondary"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Humanizing (Pass #{topic.humanizationPass})...</Badge>;
            case 'OptimizingSEO':
                 return <Badge variant="secondary"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Optimizing SEO...</Badge>;
            case 'Finalizing':
                 return <Badge variant="secondary"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Finalizing...</Badge>;
            case 'Error':
                return <Badge variant="destructive">Error</Badge>;
            case 'Pending':
            default:
                 return <Badge variant="outline">Pending</Badge>;
        }
    };

    return (
        <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
            <div className="flex flex-wrap gap-4 justify-between items-center mb-4">
                <div>
                  <h1 className="text-3xl font-bold">Deploy Strategy: {deploy.keyword}</h1>
                  <p className="text-muted-foreground">Generate, optimize, and publish your content all in one place.</p>
                </div>
                 <Button asChild variant="outline">
                    <Link href="/dashboard/saved-strategies">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Strategies
                    </Link>
                </Button>
            </div>

            <Card className="mb-8 shadow-lg">
                <CardHeader>
                    <CardTitle className="flex items-center gap-3"><Bot className="w-6 h-6"/>Auto-Blog Generator</CardTitle>
                    <CardDescription>Generate all pending posts, then publish them to your CMS.</CardDescription>
                </CardHeader>
                <CardContent>
                    {(isGeneratingAll || isBulkPublishing) && (
                        <div className="space-y-3">
                            <Progress value={isGeneratingAll ? generationProgress : bulkPublishProgress} className="w-full" />
                            <p className="text-sm text-center text-muted-foreground">
                                {isGeneratingAll && (currentGeneratingTopic ? `Processing: "${currentGeneratingTopic}"...` : "Finishing up...")}
                                {isBulkPublishing && `Publishing to ${bulkPublishPlatform}...`}
                            </p>
                        </div>
                    )}
                     {confirmedKnowledgeContent && !isGeneratingAll && !isBulkPublishing && (
                        <Alert>
                            <BrainCircuit className="h-4 w-4" />
                            <AlertTitle>Knowledge Context Applied</AlertTitle>
                            <AlertDescription>
                                The next generation will use content from {selectedKnowledgeIds.size} item(s) from your Brain.
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>
                <CardFooter className="flex flex-col sm:flex-row gap-2">
                    <Button 
                        className="w-full flex-1 cta-button" 
                        onClick={handleGenerateAll}
                        disabled={isGeneratingAll || isBulkPublishing || pendingTopics.length === 0}
                    >
                        {isGeneratingAll ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Wand2 className="mr-2 h-4 w-4" />
                        )}
                        {isGeneratingAll ? 'Generating...' : `Generate All (${pendingTopics.length})`}
                    </Button>
                     <Button 
                        variant="default" 
                        className="w-full flex-1" 
                        disabled={!allBlogsGenerated || isGeneratingAll || isBulkPublishing}
                        onClick={() => setIsBulkPublishDialogOpen(true)}
                     >
                        {isBulkPublishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RocketIcon className="mr-2 h-4 w-4"/>}
                        Publish All
                    </Button>
                    <Button variant="outline" className="w-full flex-1" onClick={() => setIsBrainDialogOpen(true)} disabled={isGeneratingAll || isBulkPublishing}>
                        <BrainCircuit className="mr-2 h-4 w-4"/>
                        Use Brain
                    </Button>
                </CardFooter>
            </Card>

            {isLoading ? (
                 <div className="space-y-6">
                 {[...Array(topicsWithStatus.length || 4)].map((_, i) => (
                     <Card key={i}>
                         <CardHeader className="flex flex-row flex-wrap gap-4 justify-between items-start">
                             <div className="flex-1 space-y-2">
                                 <Skeleton className="h-6 w-3/4" />
                                 <Skeleton className="h-4 w-1/2" />
                             </div>
                             <div className="flex-shrink-0">
                                <Skeleton className="h-10 w-32" />
                             </div>
                         </CardHeader>
                     </Card>
                 ))}
             </div>
            ) : (
                <div className="space-y-6">
                    {topicsWithStatus.map((topic, index) => (
                        <Card key={index} className="shadow-md hover:shadow-lg transition-shadow duration-300">
                            <CardHeader className="flex flex-row flex-wrap gap-4 justify-between items-start">
                                <div className="flex-1">
                                    <CardTitle className="text-xl flex items-center gap-2">
                                        {index === 0 ? <Anchor className="w-5 h-5 text-primary" /> : <Star className="w-5 h-5 text-primary" />}
                                        {topic.title}
                                    </CardTitle>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-2">
                                        <div className="flex items-center gap-1.5">
                                            <CalendarDays className="h-4 w-4"/>
                                            <Popover open={openPopoverId === topic.title} onOpenChange={(isOpen) => setOpenPopoverId(isOpen ? topic.title : null)}>
                                                <PopoverTrigger asChild>
                                                    <Button variant="ghost" className="p-0 h-auto font-normal">
                                                        <span>{format(new Date(topic.publishDate), 'PPP')}</span>
                                                        <Pen className="h-3 w-3 ml-2" />
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto p-0">
                                                    <Calendar
                                                        mode="single"
                                                        selected={new Date(topic.publishDate)}
                                                        onSelect={(date) => handleDateChange(topic.title, date)}
                                                        initialFocus
                                                    />
                                                </PopoverContent>
                                            </Popover>
                                        </div>
                                        <span className="hidden sm:inline">|</span>
                                        <span>{topic.primaryKeyword}</span>
                                        {topic.aiScore !== undefined && (
                                            <>
                                                <span className="hidden sm:inline">|</span>
                                                <Badge variant="outline" className="flex items-center gap-1.5">
                                                    <ShieldCheck className="h-4 w-4 text-green-500"/>
                                                    AI Score: {topic.aiScore}%
                                                </Badge>
                                            </>
                                        )}
                                        {topic.seoScore !== undefined && (
                                             <>
                                                <span className="hidden sm:inline">|</span>
                                                <Badge variant="outline" className="flex items-center gap-1.5">
                                                    <CheckCircle className="h-4 w-4 text-blue-500"/>
                                                    SEO Score: {topic.seoScore}%
                                                </Badge>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex-shrink-0 min-h-[40px] flex items-center">
                                    {renderTopicStatus(topic)}
                                </div>
                            </CardHeader>
                            {topic.status === 'Error' && (
                                <CardContent>
                                    <Alert variant="destructive">
                                        <AlertTitle>Generation Failed</AlertTitle>
                                        <AlertDescription className="text-xs">
                                            {topic.errorMessage || 'An unknown error occurred.'}
                                        </AlertDescription>
                                    </Alert>
                                </CardContent>
                            )}
                        </Card>
                    ))}
                </div>
            )}

            {/* Webflow Dialog */}
            <Dialog open={isWebflowPublishDialogOpen} onOpenChange={setIsWebflowPublishDialogOpen}>
                <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Publish to Webflow</DialogTitle>
                    <DialogDescription>
                    Map your blog content to your Webflow Collection fields.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4 space-y-4">
                    <div className="space-y-2">
                    <Label htmlFor="collection-id">Collection ID</Label>
                    <Input
                        id="collection-id"
                        placeholder="Enter your Webflow Collection ID"
                        value={collectionId}
                        onChange={(e) => setCollectionId(e.target.value)}
                    />
                    </div>
                    {isFetchingFields && <Loader2 className="animate-spin" />}
                    {webflowFields.length > 0 && !isFetchingFields && (
                    <>
                        <div className="space-y-2">
                        <Label>Main Content (Rich Text)</Label>
                        <Select
                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, content: slug }))}
                            value={fieldMappings.content}
                        >
                            <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                            <SelectContent>
                            {webflowFields
                                .filter(f => f.type === 'RichText')
                                .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        </div>
                        <div className="space-y-2">
                        <Label>Meta Title (Plain Text)</Label>
                        <Select
                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaTitle: slug }))}
                            value={fieldMappings.metaTitle}
                        >
                            <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                            <SelectContent>
                            {webflowFields
                                .filter(f => f.type === 'PlainText')
                                .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        </div>
                        <div className="space-y-2">
                        <Label>Meta Description (Plain Text)</Label>
                        <Select
                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaDescription: slug }))}
                            value={fieldMappings.metaDescription}
                        >
                            <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                            <SelectContent>
                            {webflowFields
                                .filter(f => f.type === 'PlainText')
                                .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        </div>
                    </>
                    )}
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                    <Button type="button" variant="secondary">Cancel</Button>
                    </DialogClose>
                    <Button
                        onClick={() => publishingTopic && webflowPublishMutation.mutate(publishingTopic)}
                        disabled={webflowPublishMutation.isPending || isFetchingFields || !fieldMappings.content}
                    >
                    {webflowPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Publish Now
                    </Button>
                </DialogFooter>
                </DialogContent>
            </Dialog>
            
            {/* WordPress Dialog */}
            <Dialog open={isWpPublishDialogOpen} onOpenChange={setIsWpPublishDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Publish to WordPress</DialogTitle>
                        <DialogDescription>
                            Choose the status for your post on WordPress.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="wp-status">Post Status</Label>
                            <Select
                                value={wpPostStatus}
                                onValueChange={(value: 'draft' | 'publish') => setWpPostStatus(value)}
                            >
                                <SelectTrigger id="wp-status">
                                    <SelectValue placeholder="Select status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="draft">Draft</SelectItem>
                                    <SelectItem value="publish">Publish</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="secondary">Cancel</Button>
                        </DialogClose>
                        <Button onClick={() => publishingTopic && wpPublishMutation.mutate(publishingTopic)} disabled={wpPublishMutation.isPending}>
                            {wpPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Publish Now
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

             {/* Bulk Publish Dialog */}
            <Dialog open={isBulkPublishDialogOpen} onOpenChange={setIsBulkPublishDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Bulk Publish All Articles</DialogTitle>
                        <DialogDescription>
                            Select your platform. Articles will be scheduled in WordPress or sent as drafts to Webflow.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-6">
                       <Select onValueChange={(value: 'webflow' | 'wordpress') => setBulkPublishPlatform(value)}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a platform..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="wordpress" disabled={!wordpressIntegration}>WordPress</SelectItem>
                                <SelectItem value="webflow" disabled={!webflowIntegration}>Webflow</SelectItem>
                            </SelectContent>
                        </Select>

                        {bulkPublishPlatform === 'webflow' && (
                             <div className="py-4 space-y-4">
                                <div className="space-y-2">
                                <Label htmlFor="bulk-collection-id">Collection ID</Label>
                                <Input
                                    id="bulk-collection-id"
                                    placeholder="Enter your Webflow Collection ID"
                                    value={collectionId}
                                    onChange={(e) => setCollectionId(e.target.value)}
                                />
                                </div>
                                {isFetchingFields && <Loader2 className="animate-spin" />}
                                {webflowFields.length > 0 && !isFetchingFields && (
                                <>
                                    <div className="space-y-2">
                                        <Label>Main Content (Rich Text)</Label>
                                        <Select
                                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, content: slug }))}
                                            value={fieldMappings.content}
                                        >
                                            <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                                            <SelectContent>
                                            {webflowFields.filter(f => f.type === 'RichText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Meta Title (Plain Text)</Label>
                                        <Select
                                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaTitle: slug }))}
                                            value={fieldMappings.metaTitle}
                                        >
                                            <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                                            <SelectContent>
                                            {webflowFields.filter(f => f.type === 'PlainText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Meta Description (Plain Text)</Label>
                                        <Select
                                            onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaDescription: slug }))}
                                            value={fieldMappings.metaDescription}
                                        >
                                            <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                                            <SelectContent>
                                            {webflowFields.filter(f => f.type === 'PlainText').map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </>
                                )}
                            </div>
                        )}
                        {bulkPublishPlatform === 'wordpress' && (
                            <Alert>
                                <RocketIcon className="h-4 w-4" />
                                <AlertTitle>Ready to Schedule!</AlertTitle>
                                <AlertDescription>
                                    All generated articles will be published to WordPress with a "future" status, based on their scheduled dates.
                                </AlertDescription>
                            </Alert>
                        )}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="secondary">Cancel</Button>
                        </DialogClose>
                        <Button 
                            onClick={handleBulkPublish} 
                            disabled={!bulkPublishPlatform || (bulkPublishPlatform === 'webflow' && !fieldMappings.content)}
                        >
                            Confirm & Publish All
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Brain/Knowledge Base Dialog */}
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

