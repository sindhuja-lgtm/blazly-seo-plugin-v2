
'use client';

import React, { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { getDeploy, addBlogPost, getUserBlogPosts } from '@/lib/firebase/firestoreService';
import type { Deploy, Topic } from '@/lib/firebase/firestoreService';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import type { Blog } from '@/types/blog';
import { Loader2, CheckCircle, FileText, Anchor, Star, Wand2, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';

type TopicWithStatus = Topic & {
  status: 'Generated' | 'Pending';
  blogId?: string;
};

export default function DeployPage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const { currentUser } = useAuth();
    const deployId = typeof params.batchId === 'string' ? params.batchId : '';

    const { data: deploy, isLoading: isLoadingDeploy, isError: isDeployError, error: deployError } = useQuery<Deploy | null, Error>({
        queryKey: ['deploy', deployId],
        queryFn: () => getDeploy(deployId),
        enabled: !!deployId,
        retry: false, // Don't retry if it fails, we'll show an error.
    });

    const { data: generatedBlogs, isLoading: isLoadingBlogs } = useQuery<Blog[], Error>({
        queryKey: ['userBlogs', currentUser?.uid],
        // Only fetch blogs if we have a user and the deploy plan has successfully loaded.
        queryFn: () => getUserBlogPosts(currentUser!.uid),
        enabled: !!currentUser && !!deploy, 
    });

    const topicsWithStatus = useMemo((): TopicWithStatus[] => {
        // If deploy or blogs are not loaded yet, return an empty array.
        if (!deploy || !generatedBlogs) return (deploy?.pillarTopic ? [deploy.pillarTopic, ...deploy.clusterTopics] : []).map(topic => ({...topic, status: 'Pending'}));
        
        const allTopics = [deploy.pillarTopic, ...deploy.clusterTopics];
        const blogMapByTitle = new Map(generatedBlogs.map(b => [b.title, b]));

        return allTopics.map(topic => {
            const existingBlog = blogMapByTitle.get(topic.title);
            return {
                ...topic,
                status: existingBlog ? 'Generated' : 'Pending',
                blogId: existingBlog?.id,
            };
        });
    }, [deploy, generatedBlogs]);

    const generateBlogMutation = useMutation({
        mutationFn: async (topic: Topic) => {
            if (!currentUser) throw new Error("User not authenticated.");

            toast({ title: "Generating Blog...", description: `AI is writing "${topic.title}".` });

            // 1. Generate the blog post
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

            toast({ title: "Humanizing Content...", description: "Applying a human touch to the generated text." });

            // 2. Humanize the content
            const humanizedResult = await advancedHumanizeText({
                htmlContent: generatedResult.blogPost,
                blogTitle: topic.title,
                humanizationLevel: 1, // First pass
            });

            if (humanizedResult.error || !humanizedResult.humanizedHtmlContent) {
                throw new Error(humanizedResult.error || "Humanization failed.");
            }
            
            // 3. Save the final blog post to Firestore
            toast({ title: "Saving to Database...", description: "Finalizing and saving your new blog post." });
            const blogId = await addBlogPost({
                userId: currentUser.uid,
                title: topic.title,
                content: humanizedResult.humanizedHtmlContent,
                primaryKeyword: topic.primaryKeyword,
                secondaryKeywords: topic.secondaryKeywords,
                aiScore: 0, // Placeholder, can be analyzed later
                humanizationCount: 1,
                tone: 'Storytelling',
                status: 'Not Published',
            });

            return { ...topic, blogId };
        },
        onSuccess: (data) => {
            toast({ title: 'Blog Post Generated!', description: `"${data.title}" is ready.` });
            queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
        },
        onError: (error: Error, variables) => {
            toast({ 
                title: `Failed to generate "${variables.title}"`,
                description: error.message,
                variant: 'destructive' 
            });
        }
    });

    const isLoading = isLoadingDeploy || isLoadingBlogs;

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

    return (
        <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
            <div className="flex flex-wrap gap-4 justify-between items-center mb-8">
                <div>
                  <h1 className="text-3xl font-bold">Deploy Strategy: {deploy.keyword}</h1>
                  <p className="text-muted-foreground">Generate your blog posts one by one by clicking "Write Blog".</p>
                </div>
                 <Button asChild variant="outline">
                    <Link href="/dashboard/saved-strategies">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Strategies
                    </Link>
                </Button>
            </div>

            {isLoadingBlogs ? (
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
                                    <CardDescription>{topic.primaryKeyword}</CardDescription>
                                </div>
                                <div className="flex-shrink-0">
                                    {topic.status === 'Generated' ? (
                                        <div className="flex flex-col sm:flex-row gap-2 items-center">
                                        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
                                                <CheckCircle className="mr-2 h-4 w-4" />
                                                Generated
                                            </Badge>
                                            <Button asChild size="sm">
                                                <Link href={`/dashboard/blogs/${topic.blogId}`}>
                                                    <FileText className="mr-2 h-4 w-4" /> View & Edit
                                                </Link>
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                        onClick={() => generateBlogMutation.mutate(topic)}
                                        disabled={generateBlogMutation.isPending && generateBlogMutation.variables?.title === topic.title}
                                        >
                                        {generateBlogMutation.isPending && generateBlogMutation.variables?.title === topic.title ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : (
                                            <Wand2 className="mr-2 h-4 w-4" />
                                        )}
                                        Write Blog
                                        </Button>
                                    )}
                                </div>
                            </CardHeader>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
