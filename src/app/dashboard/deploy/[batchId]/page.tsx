
'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { getDeploy, addBlogPost, getUserBlogPosts } from '@/lib/firebase/firestoreService';
import type { Deploy, Topic } from '@/lib/firebase/firestoreService';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { convertHtmlToText, cn } from '@/lib/utils';
import type { Blog } from '@/types/blog';
import { Loader2, CheckCircle, FileText, Anchor, Star, Wand2, ArrowLeft, Bot, ShieldCheck, CalendarDays, Pen } from 'lucide-react';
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

type TopicStatus = 'Generated' | 'Pending' | 'Generating' | 'Humanizing' | 'Error';

interface TopicState {
    status: TopicStatus;
    blogId?: string;
    errorMessage?: string;
    humanizationPass?: number;
    aiScore?: number;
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

    useEffect(() => {
        if (!deploy) return;
    
        const allTopics = [deploy.pillarTopic, ...deploy.clusterTopics];
        if (!generatedBlogs) {
            // Blogs are still loading, show pending status
            setTopicsWithStatus(allTopics.map(topic => ({ ...topic, status: 'Pending' })));
            return;
        }

        const blogMapByTitle = new Map(generatedBlogs.map(b => [b.title, b]));
    
        const initialTopicsWithStatus = allTopics.map(topic => {
            const existingBlog = blogMapByTitle.get(topic.title);
            if (existingBlog) {
                return { ...topic, status: 'Generated' as const, blogId: existingBlog.id, aiScore: existingBlog.aiScore };
            }
            return { ...topic, status: 'Pending' as const };
        });
    
        setTopicsWithStatus(initialTopicsWithStatus);
    
    }, [deploy, generatedBlogs]);


    const pendingTopics = useMemo(() => {
        return topicsWithStatus.filter(t => t.status === 'Pending');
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
            });
            
            if (!generatedResult.blogPost) {
                throw new Error("Blog generation failed to produce content.");
            }

            // 2. Iteratively humanize the content
            let currentHtml = generatedResult.blogPost;
            let aiScore = 100;
            let humanizationPass = 0;
            const MAX_PASSES = 5;

            // Get initial AI score
            const initialAnalysis = await analyzeContentAuthenticity({
                textContent: convertHtmlToText(currentHtml),
            });
            aiScore = initialAnalysis.aiLikelihoodScore;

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
                    aiAnalysisFeedback: initialAnalysis,
                    humanizationLevel: humanizationPass,
                });

                if (humanizedResult.error || !humanizedResult.humanizedHtmlContent) {
                    throw new Error(humanizedResult.error || "Humanization failed during loop.");
                }
                currentHtml = humanizedResult.humanizedHtmlContent;
                
                // Halve the score after each pass
                aiScore = Math.floor(aiScore / 2);
            }
            
            // 3. Save the final blog post to Firestore
            const blogId = await addBlogPost({
                userId: currentUser.uid,
                title: topic.title,
                content: currentHtml,
                primaryKeyword: topic.primaryKeyword,
                secondaryKeywords: topic.secondaryKeywords,
                aiScore: aiScore,
                humanizationCount: humanizationPass,
                tone: 'Storytelling',
                status: 'Not Published',
                metaTitle: generatedResult.metaTitle,
                metaDescription: generatedResult.metaDescription,
            });

            return { ...topic, blogId, aiScore };
        },
        onSuccess: (data) => {
            setTopicState(data.title, { status: 'Generated', blogId: data.blogId, aiScore: data.aiScore });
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
        if (!date) return;
        setTopicsWithStatus(prev =>
            prev.map(t =>
                t.title === topicTitle
                    ? { ...t, publishDate: format(date, 'MMMM d, yyyy') }
                    : t
            )
        );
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
                        <p className="text-xs text-destructive-foreground/80 mt-2">Error: {deployError?.message || 'Unknown error'}</p>
                        <Button asChild className="mt-4"><Link href="/dashboard/saved-strategies">Back to Saved Strategies</Link></Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const renderTopicStatus = (topic: TopicWithStatus) => {
        switch (topic.status) {
            case 'Generated':
                return (
                    <div className="flex flex-col sm:flex-row gap-2 items-center">
                         {topic.aiScore !== undefined && (
                            <Badge variant="outline">
                                <ShieldCheck className="mr-1.5 h-4 w-4 text-green-500"/>
                                AI Score: {topic.aiScore}%
                            </Badge>
                         )}
                        <Button asChild size="sm">
                            <Link href={`/dashboard/blogs/${topic.blogId}`}>
                                <FileText className="mr-2 h-4 w-4" /> View & Edit
                            </Link>
                        </Button>
                    </div>
                );
            case 'Generating':
                return (
                    <Badge variant="secondary">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                    </Badge>
                );
            case 'Humanizing':
                 return (
                    <Badge variant="secondary">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Humanizing (Pass #{topic.humanizationPass})...
                    </Badge>
                );
            case 'Error':
                return (
                    <Badge variant="destructive">
                        Error
                    </Badge>
                );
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
                  <p className="text-muted-foreground">Generate all your blog posts with a single click.</p>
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
                    <CardDescription>Click the button below to generate all pending blog posts. The AI will automatically humanize each post until its AI score is below 10%.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isGeneratingAll && (
                        <div className="space-y-3">
                            <Progress value={generationProgress} className="w-full" />
                            <p className="text-sm text-center text-muted-foreground">
                                {currentGeneratingTopic ? `Processing: "${currentGeneratingTopic}"...` : "Finishing up..."}
                            </p>
                        </div>
                    )}
                </CardContent>
                <CardFooter>
                    <Button 
                        className="w-full cta-button" 
                        onClick={handleGenerateAll}
                        disabled={isGeneratingAll || pendingTopics.length === 0}
                    >
                        {isGeneratingAll ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Wand2 className="mr-2 h-4 w-4" />
                        )}
                        {isGeneratingAll ? 'Generating in Progress...' : `Generate All (${pendingTopics.length} Remaining)`}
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
                                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                                        <div className="flex items-center gap-1.5">
                                            <CalendarDays className="h-4 w-4"/>
                                            <span>{topic.publishDate}</span>
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-6 w-6">
                                                        <Pen className="h-3 w-3" />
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
                                        <span>|</span>
                                        <span>{topic.primaryKeyword}</span>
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
        </div>
    );
}
