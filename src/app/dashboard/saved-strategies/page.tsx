
'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getSavedStrategies, deleteSavedStrategy, type SavedStrategy } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Trash2, FolderGit2, PlusCircle, Anchor, Star, Target, CalendarDays } from 'lucide-react';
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
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';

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

  const { data: savedStrategies, isLoading, error } = useQuery<SavedStrategy[], Error>({
    queryKey: ['savedStrategies', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve([]);
      return getSavedStrategies(currentUser.uid);
    },
    enabled: !!currentUser?.uid,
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
        <h1 className="text-3xl font-bold flex items-center gap-3"><FolderGit2 className="w-8 h-8" /> Saved Strategies</h1>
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
                    <p className="text-sm text-muted-foreground">{strategy.pillarTopic.title}</p>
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
              <CardFooter className="flex justify-end">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" disabled={deleteMutation.isPending && deleteMutation.variables === strategy.id}>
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
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <FolderGit2 className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Saved Strategies</h2>
          <p className="text-muted-foreground mb-4">You haven't saved any content strategies yet.</p>
          <Button asChild>
            <Link href="/dashboard/strategy-builder">
              <PlusCircle className="mr-2 h-5 w-5" /> Build a Strategy
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
