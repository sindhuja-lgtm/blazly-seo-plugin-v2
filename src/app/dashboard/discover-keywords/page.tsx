
'use client';

import React, { useState, useMemo } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { discoverSeoKeywords } from '@/ai/flows/discover-seo-keywords';
import type { DiscoverSeoKeywordsOutput, KeywordSuggestion, CountryVolume, TrendDataPoint } from '@/ai/types';
import { addSavedKeyword, getIsSubscribed, checkAndIncrementUsage, getDailyUsage } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, Search, Bookmark, Lightbulb, TrendingUp, Check, Info, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Gauge } from '@mui/x-charts/Gauge';
import { Progress } from '@/components/ui/progress';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList } from 'recharts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from 'next/link';

const discoverSchema = z.object({
  topic: z.string().min(2, 'Topic must be at least 2 characters long.'),
});

type DiscoverForm = z.infer<typeof discoverSchema>;

const KEYWORD_SEARCH_LIMIT_FREE_TIER = 10;

const CompetitionBadge = ({ level }: { level: 'Low' | 'Medium' | 'High' }) => {
  const variant = {
    Low: 'default',
    Medium: 'secondary',
    High: 'destructive',
  }[level];

  return <Badge variant={variant as any}>{level}</Badge>;
};

const DifficultyGauge = ({ value }: { value: number }) => {
    const getDifficultyColor = (v: number) => {
        if (v >= 70) return '#ef4444'; // red-500
        if (v >= 40) return '#f97316'; // orange-500
        return '#22c55e'; // green-500
    };
    const difficultyText = value >= 70 ? "Very Hard" : value >= 40 ? "Hard" : "Easy";

    return (
        <div className="flex flex-col items-center">
            <Gauge
                value={value}
                startAngle={-110}
                endAngle={110}
                height={150}
                sx={{
                    [`& .MuiGauge-valueText`]: {
                        fontSize: 40,
                        fontWeight: 'bold',
                        transform: 'translate(0px, 0px)',
                        fill: '#fff',
                    },
                    [`& .MuiGauge-valueArc`]: {
                        fill: getDifficultyColor(value),
                    },
                    [`& .MuiGauge-referenceArc`]: {
                        fill: '#e5e7eb',
                    }
                }}
                text={`${value}%`}
            />
            <p className="mt-2 text-lg font-semibold">{difficultyText}</p>
            <p className="text-xs text-center text-muted-foreground mt-1">The hardest keyword to compete for. It will take a lot of on-page SEO, link building, and content promotion efforts.</p>
        </div>
    );
};


export default function DiscoverKeywordsPage() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [analysis, setAnalysis] = useState<DiscoverSeoKeywordsOutput | null>(null);
  const [savedKeywords, setSavedKeywords] = useState<Set<string>>(new Set());

  const { data: isSubscribed, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ['subscriptionStatus', currentUser?.uid],
    queryFn: () => getIsSubscribed(currentUser?.uid, currentUser?.email),
    enabled: !!currentUser,
  });

  const { data: dailyUsage, isLoading: isLoadingUsage } = useQuery({
    queryKey: ['dailyUsage', currentUser?.uid, 'keywordSearches'],
    queryFn: () => getDailyUsage(currentUser!.uid, 'keywordSearches'),
    enabled: !!currentUser && !isSubscribed,
  });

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
    onSuccess: (_, keyword) => {
      toast({ title: 'Keyword Saved!', description: `"${keyword.keyword}" has been added to your saved list.` });
      setSavedKeywords(prev => new Set(prev).add(keyword.keyword));
      queryClient.invalidateQueries({ queryKey: ['savedKeywords', currentUser?.uid] });
    },
    onError: (error) => {
      toast({ title: 'Error Saving Keyword', description: error.message, variant: 'destructive' });
    }
  });

  const discoverMutation = useMutation({
    mutationFn: async (topic: string) => {
        if (!currentUser) throw new Error("User not authenticated.");
        if (!isSubscribed) {
            const canProceed = await checkAndIncrementUsage(currentUser.uid, 'keywordSearches', KEYWORD_SEARCH_LIMIT_FREE_TIER);
            if (!canProceed) {
                throw new Error("Daily keyword search limit reached. Please upgrade for unlimited searches.");
            }
        }
        queryClient.invalidateQueries({ queryKey: ['dailyUsage', currentUser.uid, 'keywordSearches'] });
        return discoverSeoKeywords({ topic });
    },
    onSuccess: (data) => {
      setAnalysis(data);
      if (!data) {
        toast({ title: 'No keywords found', description: 'Try a different or broader topic.', variant: 'destructive' });
      } else {
         toast({ title: 'Analysis Complete', description: `Showing results for "${data.keyword}"` });
      }
    },
    onError: (error) => {
      toast({ title: 'Error discovering keywords', description: error.message, variant: 'destructive' });
      setAnalysis(null);
    },
  });

  const onSubmit: SubmitHandler<DiscoverForm> = (data) => {
    setAnalysis(null);
    discoverMutation.mutate(data.topic);
  };

  const handleSaveKeyword = (keyword: KeywordSuggestion) => {
    saveKeywordMutation.mutate(keyword);
  };

  const hasReachedLimit = !isSubscribed && dailyUsage !== undefined && dailyUsage >= KEYWORD_SEARCH_LIMIT_FREE_TIER;

  const renderSkeleton = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        {[...Array(3)].map((_,i) => <Skeleton key={i} className="h-64 w-full" />)}
        <div className="md:col-span-3"><Skeleton className="h-96 w-full" /></div>
    </div>
  );

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <Card className="max-w-4xl mx-auto shadow-lg">
        <CardHeader>
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <Lightbulb className="w-8 h-8 text-primary" />
              <div>
                <CardTitle className="text-2xl">Discover New Keywords</CardTitle>
                <CardDescription>Enter a topic to get a detailed SEO analysis and related keyword ideas.</CardDescription>
              </div>
            </div>
            <Button asChild>
              <Link href="/dashboard/saved-keywords">
                <Bookmark className="mr-2 h-4 w-4" />
                View Saved Keywords
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-2">
                <div className="flex items-end gap-2">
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
                    <Button type="submit" disabled={discoverMutation.isPending || hasReachedLimit}>
                        {discoverMutation.isPending ? (
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        ) : hasReachedLimit ? (
                        <Lock className="mr-2 h-5 w-5"/>
                        ) : (
                        <Search className="mr-2 h-5 w-5" />
                        )}
                        Discover
                    </Button>
                </div>
                 {!isSubscribed && (
                    <div className="text-center text-xs text-muted-foreground mt-1">
                        {isLoadingUsage ? (
                            <Loader2 className="h-4 w-4 animate-spin inline-block"/>
                        ) : (
                            <>
                                You have used {dailyUsage || 0} of {KEYWORD_SEARCH_LIMIT_FREE_TIER} searches today. <Link href="/dashboard/upgrade" className="underline text-primary">Upgrade</Link>
                            </>
                        )}
                    </div>
                )}
            </form>
          </Form>
        </CardContent>
      </Card>

      {discoverMutation.isPending && renderSkeleton()}

      {analysis && !discoverMutation.isPending && (
         <div className="max-w-6xl mx-auto mt-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Left Column */}
                <Card className="lg:col-span-1">
                    <CardHeader>
                        <CardTitle>Keyword Difficulty</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <DifficultyGauge value={analysis.keywordDifficulty} />
                    </CardContent>
                </Card>

                {/* Center Column */}
                 <Card className="lg:col-span-1">
                    <CardHeader>
                        <CardTitle>Global Volume</CardTitle>
                        <CardDescription>{analysis.globalVolume.toLocaleString()}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {analysis.countryVolumes.map(country => (
                            <div key={country.countryCode}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="flex items-center">
                                        {country.countryCode !== 'Other' && (
                                            <img
                                                src={`https://flagsapi.com/${country.countryCode}/flat/24.png`}
                                                alt={country.countryName}
                                                className="w-4 h-4 mr-2"
                                            />
                                        )}
                                        {country.countryName}
                                    </span>
                                    <span>{country.volume.toLocaleString()}</span>
                                </div>
                                <Progress value={country.percentage} />
                            </div>
                        ))}
                    </CardContent>
                </Card>

                {/* Right Column */}
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Intent</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Badge variant="outline" className="text-base py-1 px-3">{analysis.intent}</Badge>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Trend</CardTitle>
                        </CardHeader>
                        <CardContent>
                           <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={analysis.searchTrend} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                                    <YAxis tick={{ fontSize: 12 }} />
                                    <Tooltip
                                        contentStyle={{
                                            background: "hsl(var(--background))",
                                            border: "1px solid hsl(var(--border))",
                                            borderRadius: "var(--radius)",
                                        }}
                                        labelStyle={{ color: "hsl(var(--foreground))" }}
                                     />
                                    <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>
            </div>
            
            {/* Related Keywords Table */}
            <Card className="mt-8">
                 <CardHeader>
                    <CardTitle>Related Keywords</CardTitle>
                    <CardDescription>Discover more keyword ideas related to your topic.</CardDescription>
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
                            <TableBody>
                                {analysis.relatedKeywords.map((kw, index) => {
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
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
      )}
    </div>
  );
}
