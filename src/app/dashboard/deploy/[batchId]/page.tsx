
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { getBlogPost, getSavedStrategy, getUserBlogPosts, type SavedStrategy } from '@/lib/firebase/firestoreService';
import { initiateStrategy } from '@/ai/flows/initiate-strategy';
import type { Blog } from '@/types/blog';
import { Loader2, CheckCircle, XCircle, FileText, Target, ChevronsRight, Bot, Anchor, Star, Wand2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';

type TopicWithStatus = (SavedStrategy['pillarTopic'] | SavedStrategy['clusterTopics'][number]) & {
  status: 'Generated' | 'Pending';
  blogId?: string;
};

export default function DeployPage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const { currentUser } = useAuth();
    const strategyId = typeof params.batchId === 'string' ? params.batchId : '';

    const { data: strategy, isLoading: isLoadingStrategy } = useQuery<SavedStrategy | null, Error>({
        queryKey: ['savedStrategy', strategyId],
        queryFn: () => getSavedStrategy(strategyId),
        enabled: !!strategyId,
    });

    const { data: generatedBlogs, isLoading: isLoadingBlogs } = useQuery<Blog[], Error>({
        queryKey: ['userBlogs', currentUser?.uid],
        queryFn: () => getUserBlogPosts(currentUser!.uid),
        enabled: !!currentUser,
    });

    const topicsWithStatus = useMemo((): TopicWithStatus[] => {
        if (!strategy || !generatedBlogs) return [];
        
        const allTopics = [strategy.pillarTopic, ...strategy.clusterTopics];
        const blogTitles = new Set(generatedBlogs.map(b => b.title));

        return allTopics.map(topic => {
            const isGenerated = blogTitles.has(topic.title);
            const blog = isGenerated ? generatedBlogs.find(b => b.title === topic.title) : undefined;
            return {
                ...topic,
                status: isGenerated ? 'Generated' : 'Pending',
                blogId: blog?.id,
            };
        });
    }, [strategy, generatedBlogs]);

    const initiateStrategyMutation = useMutation({
        mutationFn: () => {
            if (!strategy || !currentUser) throw new Error("Strategy or user not available.");
            const generatedTitles = topicsWithStatus.filter(t => t.status === 'Generated').map(t => t.title);
            return initiateStrategy({ strategy, userId: currentUser.uid, generatedTitles });
        },
        onSuccess: () => {
            toast({ title: 'Blog Post Generated!', description: "The next blog in your strategy is ready." });
            queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
        },
        onError: (error: Error) => {
            toast({ title: 'Generation Failed', description: error.message, variant: 'destructive' });
        }
    });
    
    const nextTopicToGenerate = useMemo(() => {
        return topicsWithStatus.find(t => t.status === 'Pending');
    }, [topicsWithStatus]);

    const isLoading = isLoadingStrategy || isLoadingBlogs;

    if (isLoading) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <Skeleton className="h-9 w-64 mb-8" />
                <div className="space-y-6">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i}>
                            <CardHeader className="flex flex-row justify-between items-center">
                                <div className="space-y-1">
                                    <Skeleton className="h-6 w-3/4" />
                                    <Skeleton className="h-4 w-1/2" />
                                </div>
                                <Skeleton className="h-10 w-24" />
                            </CardHeader>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }
    
    if (!strategy) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <Card className="bg-destructive/10 border-destructive">
                    <CardHeader><CardTitle className="text-destructive">Error Fetching Strategy</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-destructive-foreground">There was an error fetching the content strategy. Please go back and try again.</p>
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
                  <h1 className="text-3xl font-bold">Execute Strategy: {strategy.keyword}</h1>
                  <p className="text-muted-foreground">Generate your blog posts one by one.</p>
                </div>
                <Button 
                    onClick={() => initiateStrategyMutation.mutate()}
                    disabled={initiateStrategyMutation.isPending || !nextTopicToGenerate}
                >
                    {initiateStrategyMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                    {initiateStrategyMutation.isPending ? "Generating..." : (nextTopicToGenerate ? "Generate Next Blog" : "All Blogs Generated")}
                </Button>
            </div>

            <div className="space-y-6">
                 {topicsWithStatus.map((topic, index) => (
                    <Card key={index} className="shadow-md hover:shadow-lg transition-shadow duration-300">
                        <CardHeader className="flex flex-row flex-wrap gap-4 justify-between items-center">
                            <div className="flex-1">
                                <CardTitle className="text-xl flex items-center gap-2">
                                    {index === 0 ? <Anchor className="w-5 h-5 text-primary" /> : <Star className="w-5 h-5 text-primary" />}
                                    {topic.title}
                                </CardTitle>
                                <CardDescription>{topic.primaryKeyword}</CardDescription>
                            </div>
                            <div>
                                {topic.status === 'Generated' ? (
                                    <div className="flex flex-col sm:flex-row gap-2 items-center">
                                       <Badge variant="default" className="bg-green-600">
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
                                    <Badge variant="secondary">
                                        <XCircle className="mr-2 h-4 w-4" />
                                        Pending
                                    </Badge>
                                )}
                            </div>
                        </CardHeader>
                    </Card>
                 ))}
            </div>
        </div>
    );
}
