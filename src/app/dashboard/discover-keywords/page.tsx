
'use client';

import React, { useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { discoverSeoKeywords } from '@/ai/flows/discover-seo-keywords';
import type { KeywordSuggestion } from '@/ai/types';
import { addSavedKeyword } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, Search, Bookmark, Lightbulb, TrendingUp, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';

const discoverSchema = z.object({
  topic: z.string().min(2, 'Topic must be at least 2 characters long.'),
});

type DiscoverForm = z.infer<typeof discoverSchema>;

const CompetitionBadge = ({ level }: { level: 'Low' | 'Medium' | 'High' }) => {
  const variant = {
    Low: 'default',
    Medium: 'secondary',
    High: 'destructive',
  }[level];

  return <Badge variant={variant as any}>{level}</Badge>;
};

export default function DiscoverKeywordsPage() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [keywords, setKeywords] = useState<KeywordSuggestion[]>([]);
  const [lastSearchedTopic, setLastSearchedTopic] = useState<string>('');
  const [savedKeywords, setSavedKeywords] = useState<Set<string>>(new Set());

  const form = useForm<DiscoverForm>({
    resolver: zodResolver(discoverSchema),
    defaultValues: {
      topic: '',
    },
  });

  const saveKeywordMutation = useMutation({
    mutationFn: (keyword: KeywordSuggestion) => {
      if (!currentUser) throw new Error("You must be logged in to save keywords.");
      return addSavedKeyword({
        userId: currentUser.uid,
        keyword: keyword.keyword,
        avgMonthlySearches: keyword.avgMonthlySearches,
        competition: keyword.competition,
      });
    },
    onSuccess: (id, keyword) => {
      toast({ title: 'Keyword Saved!', description: `"${keyword.keyword}" has been added to your saved list.` });
      setSavedKeywords(prev => new Set(prev).add(keyword.keyword));
      queryClient.invalidateQueries({ queryKey: ['savedKeywords', currentUser?.uid] });
    },
    onError: (error) => {
      toast({ title: 'Error Saving Keyword', description: error.message, variant: 'destructive' });
    }
  });

  const discoverMutation = useMutation({
    mutationFn: (topic: string) => discoverSeoKeywords({ topic }),
    onSuccess: (data) => {
      setKeywords(data.keywords || []);
      if (!data.keywords || data.keywords.length === 0) {
        toast({ title: 'No keywords found', description: 'Try a different or broader topic.' });
      } else {
         toast({ title: 'Discovery Complete', description: `Found ${data.keywords.length} keyword ideas.` });
      }
    },
    onError: (error) => {
      toast({ title: 'Error discovering keywords', description: error.message, variant: 'destructive' });
      setKeywords([]);
    },
  });

  const onSubmit: SubmitHandler<DiscoverForm> = (data) => {
    setLastSearchedTopic(data.topic);
    setKeywords([]); // Clear previous results immediately
    discoverMutation.mutate(data.topic);
  };

  const handleSaveKeyword = (keyword: KeywordSuggestion) => {
    saveKeywordMutation.mutate(keyword);
  };

  const renderSkeleton = () => (
    <TableBody>
      {[...Array(10)].map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-48" /></TableCell>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-8 w-8 rounded-full" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <Card className="max-w-4xl mx-auto shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <Lightbulb className="w-8 h-8 text-primary" />
            <div>
              <CardTitle className="text-2xl">Discover New Keywords</CardTitle>
              <CardDescription>Enter a topic to find related SEO keywords and ideas.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-center gap-2">
              <FormField
                control={form.control}
                name="topic"
                render={({ field }) => (
                  <FormItem className="flex-grow">
                    <FormLabel className="sr-only">Topic</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., 'sustainable gardening' or 'best coffee makers'"
                        {...field}
                        className="text-base"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={discoverMutation.isPending} size="lg">
                {discoverMutation.isPending ? (
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                ) : (
                  <Search className="mr-2 h-5 w-5" />
                )}
                Discover
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {(discoverMutation.isPending || keywords.length > 0) && (
         <Card className="max-w-4xl mx-auto mt-8 shadow-lg">
            <CardHeader>
                <div className="flex items-center gap-3">
                    <TrendingUp className="w-8 h-8 text-primary"/>
                    <div>
                        <CardTitle className="text-2xl">Keyword Ideas</CardTitle>
                        <CardDescription>
                          {discoverMutation.isPending ? `Searching for keywords related to "${lastSearchedTopic}"...` : `Showing ${keywords.length} results for "${lastSearchedTopic}"`}
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="border rounded-lg overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Keyword</TableHead>
                                <TableHead>Avg. Monthly Searches</TableHead>
                                <TableHead>Competition</TableHead>
                                <TableHead className="text-right">Save</TableHead>
                            </TableRow>
                        </TableHeader>
                        {discoverMutation.isPending ? renderSkeleton() : (
                            <TableBody>
                                {keywords.map((kw, index) => {
                                  const isSaving = saveKeywordMutation.isPending && saveKeywordMutation.variables?.keyword === kw.keyword;
                                  const isSaved = savedKeywords.has(kw.keyword);
                                  return (
                                    <TableRow key={index}>
                                        <TableCell className="font-medium">{kw.keyword}</TableCell>
                                        <TableCell>{kw.avgMonthlySearches}</TableCell>
                                        <TableCell>
                                            <CompetitionBadge level={kw.competition} />
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button 
                                              variant="ghost" 
                                              size="icon" 
                                              onClick={() => handleSaveKeyword(kw)}
                                              disabled={isSaving || isSaved}
                                            >
                                                {isSaving ? <Loader2 className="h-5 w-5 animate-spin" /> : (isSaved ? <Check className="h-5 w-5 text-green-500" /> : <Bookmark className="h-5 w-5" />)}
                                                <span className="sr-only">Save Keyword</span>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                  );
                                })}
                            </TableBody>
                        )}
                    </Table>
                </div>
            </CardContent>
         </Card>
      )}
    </div>
  );
}
