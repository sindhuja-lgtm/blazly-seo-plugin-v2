
'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getSavedStrategies, deleteSavedStrategy, type SavedStrategy } from '@/lib/firebase/firestoreService';
import { initiateStrategy } from '@/ai/flows/initiate-strategy';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Trash2, FolderClock, PlusCircle, Anchor, Star, Target, CalendarDays, Eye, Workflow, PenTool, Mic, FileText, Zap } from 'lucide-react';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useRouter } from 'next/navigation';

const CompetitionBadge = ({ level }: { level: 'Low' | 'Medium' | 'High' }) => {
  const variant = {
    Low: 'default',
    Medium: 'secondary',
    High: 'destructive',
  }[level];
  return <Badge variant={variant as any}>{level}</Badge>;
};

export default function SavedStrategiesPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const router = useRouter();
  const [selectedStrategy, setSelectedStrategy] = useState<SavedStrategy | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: savedStrategies, isLoading, error } = useQuery<SavedStrategy[], Error>({
    queryKey: ['savedStrategies', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve([]);
      return getSavedStrategies(currentUser.uid);
    },
    enabled: !!currentUser?.uid,
  });

  const initiateStrategyMutation = useMutation({
    mutationFn: (strategy: SavedStrategy) => {
        if (!currentUser?.uid) throw new Error("User not authenticated.");
        return initiateStrategy({ strategy, userId: currentUser.uid });
    },
    onSuccess: (result, strategy) => {
        toast({
            title: "Blog Generation Started!",
            description: "Your blogs are being generated. You will be redirected momentarily."
        });
        router.push(`/dashboard/deploy/${result.generatedBlogIds.join(',')}`);
    },
    onError: (error: Error) => {
        toast({ title: 'Strategy Initiation Failed', description: error.message, variant: 'destructive' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (strategyId: string) => deleteSavedStrategy(strategyId),
    onSuccess: () => {
      toast({ title: 'Strategy Deleted', description: 'The strategy has been removed.' });
      queryClient.invalidateQueries({ queryKey: ['savedStrategies', currentUser?.uid] });
    },
    onError: (error: Error) => {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    }
  });

  const handleDeleteStrategy = (strategyId: string) => {
    deleteMutation.mutate(strategyId);
  };
  
  const handleViewStrategy = (strategy: SavedStrategy) => {
    setSelectedStrategy(strategy);
    setIsDialogOpen(true);
  };


  const renderSkeleton = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(3)].map((_, i) => (
        <Card key={i}>
          <CardHeader>
            <Skeleton className="h-6 w-3/4 mb-2" />
            <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-10 w-24" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-8">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-10 w-40" />
        </div>
        {renderSkeleton()}
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <Card className="bg-destructive/10 border-destructive">
          <CardHeader><CardTitle className="text-destructive">Error Fetching Strategies</CardTitle></CardHeader>
          <CardContent>
            <p className="text-destructive-foreground">{error.message}</p>
            <Button onClick={() => window.location.reload()} className="mt-4">Try Again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3"><FolderClock className="w-8 h-8" /> Saved Strategies</h1>
        <Button asChild>
          <Link href="/dashboard/strategy-builder">
            <PlusCircle className="mr-2 h-5 w-5" /> Create New Strategy
          </Link>
        </Button>
      </div>

      {savedStrategies && savedStrategies.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedStrategies.map((strategy) => (
            <Card key={strategy.id} className="shadow-lg hover:shadow-xl transition-shadow duration-300 flex flex-col">
              <CardHeader>
                <CardTitle className="text-xl">
                  <Target className="inline-block h-5 w-5 mr-2 text-primary" />
                  {strategy.keyword}
                </CardTitle>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                   <CompetitionBadge level={strategy.competition} />
                   <div className="flex items-center">
                    <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
                    {strategy.createdAt ? format(strategy.createdAt, 'PPP') : 'N/A'}
                   </div>
                </div>
              </CardHeader>
              <CardContent className="flex-grow space-y-3">
                <div className="p-3 border rounded-md bg-muted/20">
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-1"><Anchor className="h-4 w-4"/>Pillar Topic</h4>
                    <p className="text-sm text-muted-foreground truncate">{strategy.pillarTopic.title}</p>
                </div>
                <div className="p-3 border rounded-md bg-muted/20">
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-1"><Star className="h-4 w-4"/>Cluster Topics</h4>
                    <p className="text-sm text-muted-foreground">{strategy.clusterTopics.length} supporting articles</p>
                </div>
                 <div className="p-3 border rounded-md bg-muted/20">
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-1">Ranking Probability</h4>
                    <p className="text-sm text-muted-foreground">{strategy.rankingProbability}%</p>
                </div>
              </CardContent>
              <CardFooter className="flex-col items-stretch gap-2">
                 <Button
                    className="w-full cta-button"
                    onClick={() => initiateStrategyMutation.mutate(strategy)}
                    disabled={initiateStrategyMutation.isPending && initiateStrategyMutation.variables?.id === strategy.id}
                  >
                    {(initiateStrategyMutation.isPending && initiateStrategyMutation.variables?.id === strategy.id) ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="mr-2 h-4 w-4" />
                    )}
                    Generate All Blogs
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleViewStrategy(strategy)}>
                        <Eye className="mr-2 h-4 w-4"/>
                        View
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm" className="flex-1" disabled={deleteMutation.isPending && deleteMutation.variables === strategy.id}>
                          {deleteMutation.isPending && deleteMutation.variables === strategy.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete the strategy for "{strategy.keyword}". This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => strategy.id && handleDeleteStrategy(strategy.id)} disabled={deleteMutation.isPending && deleteMutation.variables === strategy.id}>
                            {deleteMutation.isPending && deleteMutation.variables === strategy.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Continue
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <FolderClock className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Saved Strategies</h2>
          <p className="text-muted-foreground mb-4">You haven't saved any content strategies yet.</p>
          <Button asChild>
            <Link href="/dashboard/strategy-builder">
              <PlusCircle className="mr-2 h-5 w-5" /> Build a Strategy
            </Link>
          </Button>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-3xl">
              <DialogHeader>
                  <DialogTitle className="text-2xl flex items-center gap-2">
                    <Workflow className="w-6 h-6 text-primary"/>
                    Strategy for: {selectedStrategy?.keyword}
                  </DialogTitle>
                  <DialogDescription>
                    Here is the full content plan. Click "Write Now" to start generating a blog post.
                  </DialogDescription>
              </DialogHeader>
              {selectedStrategy && (
                  <ScrollArea className="max-h-[70vh] pr-4">
                      <div className="space-y-6 py-4">
                          {/* Pillar Topic */}
                          <div>
                              <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Anchor className="w-5 h-5 text-primary"/>Pillar Topic</h3>
                              <Card>
                                  <CardHeader>
                                      <CardTitle>{selectedStrategy.pillarTopic.title}</CardTitle>
                                      <CardDescription>{selectedStrategy.pillarTopic.summary}</CardDescription>
                                  </CardHeader>
                                   <CardContent>
                                    <div className='space-y-3'>
                                        <div>
                                            <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Secondary Keywords</h4>
                                            <div className="flex flex-wrap gap-1">
                                                {selectedStrategy.pillarTopic.secondaryKeywords.map((sk, i) => (
                                                    <Badge variant="secondary" key={i}>{sk}</Badge>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            
                                             <div>
                                                <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Word Count</h4>
                                                <div className="flex items-center gap-2 text-sm">
                                                    <FileText className="h-4 w-4"/>
                                                    <span>{selectedStrategy.pillarTopic.wordCount} words</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                  </CardContent>
                                  <CardFooter>
                                     <Button asChild size="sm">
                                        <Link href={`/dashboard?title=${encodeURIComponent(selectedStrategy.pillarTopic.title)}&primaryKeyword=${encodeURIComponent(selectedStrategy.pillarTopic.primaryKeyword)}&secondaryKeywords=${encodeURIComponent(selectedStrategy.pillarTopic.secondaryKeywords.join(','))}&wordCount=${encodeURIComponent(selectedStrategy.pillarTopic.wordCount)}`}>
                                            <PenTool className="mr-2 h-4 w-4"/> Write Now
                                        </Link>
                                    </Button>
                                  </CardFooter>
                              </Card>
                          </div>
                          {/* Cluster Topics */}
                          <div>
                              <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Star className="w-5 h-5 text-primary"/>Cluster Topics ({selectedStrategy.clusterTopics.length})</h3>
                              <div className="space-y-4">
                                  {selectedStrategy.clusterTopics.map((topic, index) => (
                                      <Card key={index}>
                                          <CardHeader>
                                              <CardTitle>{topic.title}</CardTitle>
                                              <CardDescription>{topic.summary}</CardDescription>
                                          </CardHeader>
                                           <CardContent>
                                            <div className="space-y-3">
                                                <div>
                                                    <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Secondary Keywords</h4>
                                                    <div className="flex flex-wrap gap-1">
                                                        {topic.secondaryKeywords.map((sk, i) => (
                                                            <Badge variant="secondary" key={i}>{sk}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    
                                                    <div>
                                                        <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Word Count</h4>
                                                        <div className="flex items-center gap-2 text-sm">
                                                            <FileText className="h-4 w-4"/>
                                                            <span>{topic.wordCount} words</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                          </CardContent>
                                           <CardFooter>
                                               <Button asChild size="sm">
                                                  <Link href={`/dashboard?title=${encodeURIComponent(topic.title)}&primaryKeyword=${encodeURIComponent(topic.primaryKeyword)}&secondaryKeywords=${encodeURIComponent(topic.secondaryKeywords.join(','))}&wordCount=${encodeURIComponent(topic.wordCount)}`}>
                                                      <PenTool className="mr-2 h-4 w-4"/> Write Now
                                                  </Link>
                                              </Button>
                                          </CardFooter>
                                      </Card>
                                  ))}
                              </div>
                          </div>
                      </div>
                  </ScrollArea>
              )}
               <DialogClose asChild>
                  <Button type="button" variant="secondary" className="mt-4">
                    Close
                  </Button>
                </DialogClose>
          </DialogContent>
      </Dialog>
    </div>
  );
}

    