
'use client';

import React, { useState, useEffect } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { getBlogPost } from '@/lib/firebase/firestoreService';
import type { Blog } from '@/types/blog';
import { Loader2, CheckCircle, XCircle, FileText, Target, ChevronsRight, Bot } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';

export default function DeployPage() {
    const params = useParams();
    // In a real app, batchId would be used to fetch a "batch" document
    // For now, we'll parse the blog IDs from the URL query param
    const blogIdsString = typeof params.batchId === 'string' ? params.batchId : '';
    const blogIds = blogIdsString.split(',');

    const blogPostQueries = useQueries({
        queries: blogIds.map((id) => {
            return {
                queryKey: ['blogPost', id],
                queryFn: () => getBlogPost(id),
                enabled: !!id,
            };
        }),
    });

    const isLoading = blogPostQueries.some(query => query.isLoading);
    const blogs = blogPostQueries.map(query => query.data).filter((b): b is Blog => b !== null && b !== undefined);
    const hasError = blogPostQueries.some(query => query.isError);

    if (isLoading) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <div className="flex justify-between items-center mb-8">
                    <Skeleton className="h-9 w-64" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i}>
                            <CardHeader>
                                <Skeleton className="h-6 w-3/4 mb-2" />
                                <Skeleton className="h-4 w-1/2" />
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <Skeleton className="h-5 w-full" />
                                <Skeleton className="h-5 w-5/6" />
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }
    
    if (hasError) {
        return (
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <Card className="bg-destructive/10 border-destructive">
                    <CardHeader><CardTitle className="text-destructive">Error Fetching Generated Blogs</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-destructive-foreground">There was an error fetching some of the generated blog posts. Please try again later.</p>
                        <Button asChild className="mt-4"><Link href="/dashboard/strategy-builder">Back to Strategy Builder</Link></Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold">Deploy Strategy</h1>
                <Button asChild>
                  <Link href="/dashboard/blogs">
                    View All in My Blogs <ChevronsRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {blogs.map(blog => (
                    <Card key={blog.id} className="shadow-lg hover:shadow-xl transition-shadow duration-300 flex flex-col">
                        <CardHeader>
                            <CardTitle className="text-xl truncate">{blog.title}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex-grow space-y-4">
                             <div>
                                <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2 flex items-center gap-2"><Target className="h-4 w-4"/>Keywords</h4>
                                <div className="flex flex-wrap gap-1">
                                    <Badge variant="outline">{blog.primaryKeyword}</Badge>
                                    {blog.secondaryKeywords?.map((sk, i) => (
                                        <Badge variant="secondary" key={i}>{sk}</Badge>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2 flex items-center gap-2"><Bot className="h-4 w-4"/>AI Score</h4>
                                    <Badge variant={blog.aiScore && blog.aiScore < 30 ? 'default' : 'destructive'}>{blog.aiScore ?? 'N/A'}%</Badge>
                                </div>
                                 <div>
                                    <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Status</h4>
                                    <div className="flex items-center gap-2 text-sm">
                                        {blog.status === 'Published' ? 
                                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                                            <XCircle className="h-4 w-4 text-muted-foreground" />
                                        }
                                        <span>{blog.status}</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                        <CardContent>
                             <Button asChild className="w-full">
                                <Link href={`/dashboard/blogs/${blog.id}`}>
                                    <FileText className="mr-2 h-4 w-4" /> View & Edit Post
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
