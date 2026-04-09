
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getSavedKeywords, deleteSavedKeyword } from '@/lib/firebase/firestoreService';
import { suggestKeywordIdeas } from '@/ai/flows/suggest-keyword-ideas';
import type { SavedKeyword } from '@/types/keyword';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, Trash2, Bookmark, PlusCircle, Lightbulb, TrendingUp, CalendarDays } from 'lucide-react';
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';

const CompetitionBadge = ({ level }: { level: 'Low' | 'Medium' | 'High' }) => {
  const variant = {
    Low: 'default',
    Medium: 'secondary',
    High: 'destructive',
  }[level];

  return <Badge variant={variant as any}>{level}</Badge>;
};

export default function SavedKeywordsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedKeyword, setSelectedKeyword] = useState<SavedKeyword | null>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: savedKeywords, isLoading, error } = useQuery<SavedKeyword[], Error>({
    queryKey: ['savedKeywords', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve([]);
      return getSavedKeywords(currentUser.uid);
    },
    enabled: !!currentUser?.uid,
  });

  const deleteMutation = useMutation({
    mutationFn: (keywordId: string) => deleteSavedKeyword(keywordId),
    onSuccess: () => {
      toast({ title: 'Keyword Deleted', description: 'The keyword has been removed from your list.' });
      queryClient.invalidateQueries({ queryKey: ['savedKeywords', currentUser?.uid] });
    },
    onError: (error: Error) => {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    }
  });

  const ideasMutation = useMutation({
    mutationFn: (keyword: string) => suggestKeywordIdeas({ keyword }),
    onSuccess: (data, keyword) => {
        setIdeas(data.ideas);
        toast({ title: 'Ideas Generated!', description: `Showing ideas for "${keyword}".` });
    },
    onError: (error: Error) => {
        toast({ title: 'Failed to generate ideas', description: error.message, variant: 'destructive' });
    }
  });

  const handleGenerateIdeas = (keyword: SavedKeyword) => {
    setSelectedKeyword(keyword);
    setIdeas([]);
    ideasMutation.mutate(keyword.keyword);
    setIsDialogOpen(true);
  };
  
  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <Card className="max-w-4xl mx-auto">
          <CardHeader>
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-80" />
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg">
                <Table>
                    <TableHeader>
                        <TableRow>
                            {[...Array(5)].map((_, i) => <TableHead key={i}><Skeleton className="h-5 w-full" /></TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {[...Array(5)].map((_, i) => (
                            <TableRow key={i}>
                                {[...Array(5)].map((_, j) => <TableCell key={j}><Skeleton className="h-6 w-full" /></TableCell>)}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 text-destructive">Error: {error.message}</div>;
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <Card className="max-w-4xl mx-auto shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-2xl flex items-center gap-3"><Bookmark className="w-8 h-8 text-primary"/>Saved Keywords</CardTitle>
              <CardDescription>Your curated list of keywords for content creation.</CardDescription>
            </div>
            <Button asChild>
                <Link href="/dashboard/discover-keywords">
                    <PlusCircle className="mr-2 h-4 w-4"/>
                    Discover More
                </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {savedKeywords && savedKeywords.length > 0 ? (
            <div className="border rounded-lg overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>Keyword</TableHead>
                        <TableHead><TrendingUp className="inline-block h-4 w-4 mr-1"/>Avg. Monthly Searches</TableHead>
                        <TableHead>Competition</TableHead>
                        <TableHead><CalendarDays className="inline-block h-4 w-4 mr-1"/>Date Saved</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {savedKeywords.map((kw) => (
                        <TableRow key={kw.id}>
                            <TableCell className="font-medium">{kw.keyword}</TableCell>
                            <TableCell>{kw.avgMonthlySearches}</TableCell>
                            <TableCell><CompetitionBadge level={kw.competition} /></TableCell>
                            <TableCell>{format(kw.createdAt, 'PPP')}</TableCell>
                            <TableCell className="text-right">
                                <Button variant="ghost" size="icon" onClick={() => handleGenerateIdeas(kw)}>
                                    <Lightbulb className="h-5 w-5" />
                                    <span className="sr-only">Generate Ideas</span>
                                </Button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon">
                                            <Trash2 className="h-5 w-5 text-destructive" />
                                            <span className="sr-only">Delete</span>
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            This will permanently delete the keyword "{kw.keyword}" from your saved list.
                                        </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction onClick={() => deleteMutation.mutate(kw.id)} disabled={deleteMutation.isPending}>
                                                {deleteMutation.isPending && deleteMutation.variables === kw.id ? <Loader2 className="mr-2 animate-spin"/> : null}
                                                Delete
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
          ) : (
             <div className="text-center py-12 border-2 border-dashed rounded-lg">
                <Bookmark className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
                <h2 className="text-xl font-semibold mb-2">No Saved Keywords Yet</h2>
                <p className="text-muted-foreground mb-4">Start by discovering new keywords to build your content strategy.</p>
                <Button asChild>
                    <Link href="/dashboard/discover-keywords">
                        <PlusCircle className="mr-2 h-5 w-5" /> Discover Keywords
                    </Link>
                </Button>
            </div>
          )}
        </CardContent>
      </Card>
      
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[650px] max-h-[90vh] flex flex-col p-0 overflow-hidden">
            <div className="p-6 pb-2">
                <DialogHeader>
                    <DialogTitle className="text-xl">Blog Ideas for "{selectedKeyword?.keyword}"</DialogTitle>
                    <DialogDescription>
                        Here are some AI-generated blog titles. Click one to start writing.
                    </DialogDescription>
                </DialogHeader>
            </div>
            
            <div className="flex-1 overflow-hidden p-6 pt-0">
                {ideasMutation.isPending ? (
                    <div className="py-12">
                        <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                        <p className="text-center text-muted-foreground mt-4 font-medium">Generating ideas...</p>
                    </div>
                ) : (
                    <ScrollArea className="h-full max-h-[60vh] pr-4">
                        <ul className="space-y-3 py-2">
                            {ideas.map((idea, index) => (
                                <li key={index}>
                                    <Link href={`/dashboard?title=${encodeURIComponent(idea)}&keyword=${encodeURIComponent(selectedKeyword?.keyword || '')}`} className="block">
                                        <Button variant="outline" className="w-full justify-start h-auto py-4 px-5 transition-all hover:border-primary/50 hover:bg-primary/[0.02]">
                                            <span className="text-left flex-1 whitespace-normal leading-relaxed text-sm md:text-base font-medium">
                                                {idea}
                                            </span>
                                        </Button>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </ScrollArea>
                )}
            </div>
            
            <div className="p-6 pt-2 border-t mt-auto flex justify-end">
                <DialogClose asChild>
                    <Button variant="secondary">Close</Button>
                </DialogClose>
            </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
