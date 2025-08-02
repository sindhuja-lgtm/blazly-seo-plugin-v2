
'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getSavedStrategies, deleteSavedStrategy, addDeploy, getDeploy, type SavedStrategy, getIsSubscribed } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Trash2, FolderClock, PlusCircle, Anchor, Star, Target, CalendarDays, Eye, Workflow, PenTool, Zap, Lock } from 'lucide-react';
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
import {
    Dialog as FeatureDialog,
    DialogTrigger,
    DialogContent as FeatureDialogContent,
    DialogHeader as FeatureDialogHeader,
    DialogTitle as FeatureDialogTitle,
    DialogDescription as FeatureDialogDescription,
    DialogFooter as FeatureDialogFooter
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

function UpgradeModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
    return (
        <FeatureDialog open={open} onOpenChange={onOpenChange}>
            <FeatureDialogContent>
                <FeatureDialogHeader>
                    <FeatureDialogTitle className="flex items-center gap-2"><Lock className="text-primary"/> Upgrade to Use Saved Strategies</FeatureDialogTitle>
                    <FeatureDialogDescription>
                        Saving and deploying full content strategies is a premium feature designed for rapid content scaling. Please upgrade to unlock this functionality.
                    </FeatureDialogDescription>
                </FeatureDialogHeader>
                <FeatureDialogFooter>
                    <Button asChild className="w-full cta-button">
                        <Link href="/dashboard/upgrade">Upgrade Your Plan</Link>
                    </Button>
                </FeatureDialogFooter>
            </FeatureDialogContent>
        </FeatureDialog>
    );
}

export default function SavedStrategiesPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const router = useRouter();
  const [selectedStrategy, setSelectedStrategy] = useState<SavedStrategy | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const { data: isSubscribed, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ['subscriptionStatus', currentUser?.uid],
    queryFn: () => getIsSubscribed(currentUser?.uid, currentUser?.email),
    enabled: !!currentUser,
  });

  const { data: savedStrategies, isLoading, error } = useQuery<SavedStrategy[], Error>({
    queryKey: ['savedStrategies', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve([]);
      return getSavedStrategies(currentUser.uid);
    },
    enabled: !!currentUser?.uid,
  });
  
  useEffect(() => {
    if (!isLoadingSubscription && !isSubscribed) {
        setShowUpgradeModal(true);
    }
  }, [isSubscribed, isLoadingSubscription]);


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
  
  const deployMutation = useMutation({
    mutationFn: (strategy: SavedStrategy) => addDeploy(strategy),
    onSuccess: async (deployId) => {
        toast({ title: "Deploying Strategy...", description: "Please wait while we set up the deployment." });
        
        // Pre-fetch the data for the new deploy page to ensure it exists before navigating.
        await queryClient.prefetchQuery({
          queryKey: ['deploy', deployId],
          queryFn: () => getDeploy(deployId),
        });

        toast({ title: "Strategy Deployed!", description: "Redirecting to the deploy page." });
        router.push(`/dashboard/deploy/${deployId}`);
    },
    onError: (error: Error) => {
        toast({ title: "Deployment Failed", description: error.message, variant: 'destructive' });
    }
  });

  const handleDeleteStrategy = (strategyId: string) => {
    deleteMutation.mutate(strategyId);
  };
  
  const handleViewStrategy = (strategy: SavedStrategy) => {
    setSelectedStrategy(strategy);
    setIsDialogOpen(true);
  };
  
  const handleExecuteStrategy = (strategy: SavedStrategy) => {
    deployMutation.mutate(strategy);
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

  if (isLoading || isLoadingSubscription) {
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
    <>
      <UpgradeModal open={showUpgradeModal} onOpenChange={setShowUpgradeModal}/>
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
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
                            <CalendarDays className="h-3 w-3"/>
                            {strategy.pillarTopic.publishDate}
                        </p>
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
                        onClick={() => handleExecuteStrategy(strategy)}
                        disabled={deployMutation.isPending && deployMutation.variables?.id === strategy.id}
                    >
                        {(deployMutation.isPending && deployMutation.variables?.id === strategy.id) ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Zap className="mr-2 h-4 w-4" />
                        )}
                        Execute Strategy
                    </Button>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => handleViewStrategy(strategy)}>
                            <Eye className="mr-2 h-4 w-4"/>
                            View Details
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
                        Here is the full content plan. You can start writing by executing the strategy.
                    </DialogDescription>
                </DialogHeader>
                {selectedStrategy && (
                    <ScrollArea className="max-h-[70vh] pr-4">
                        <div className="space-y-6 py-4">
                            <div>
                                <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Anchor className="w-5 h-5 text-primary"/>Pillar Topic</h3>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>{selectedStrategy.pillarTopic.title}</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="text-sm text-muted-foreground">{selectedStrategy.pillarTopic.summary}</p>
                                    </CardContent>
                                </Card>
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Star className="w-5 h-5 text-primary"/>Cluster Topics ({selectedStrategy.clusterTopics.length})</h3>
                                <div className="space-y-4">
                                    {selectedStrategy.clusterTopics.map((topic, index) => (
                                        <Card key={index}>
                                            <CardHeader>
                                                <CardTitle>{topic.title}</CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-sm text-muted-foreground">{topic.summary}</p>
                                            </CardContent>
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
    </>
  );
}
