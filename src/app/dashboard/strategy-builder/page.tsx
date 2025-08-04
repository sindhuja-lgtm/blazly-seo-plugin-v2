
'use client';

import React, { useState, useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { generateContentStrategy } from '@/ai/flows/generate-content-strategy';
import { enhanceContentStrategy } from '@/ai/flows/enhance-content-strategy';
import { addSavedStrategy, type SavedStrategy, getIsSubscribed, getMonthlyStrategyCount } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/hooks/use-auth';
import type { GenerateContentStrategyOutput, EnhancedContentStrategyOutput, Topic as TopicType } from '@/ai/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, Search, Network, Lightbulb, TrendingUp, Target, Star, Anchor, Rocket, CheckCircle2, DraftingCompass, Save, Workflow, Mic, FileText, Bot, CalendarDays, Zap, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Gauge } from '@mui/x-charts/Gauge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useRouter } from 'next/navigation';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import Link from 'next/link';

const strategySchema = z.object({
  keyword: z.string().min(2, 'Keyword must be at least 2 characters long.'),
});

type StrategyForm = z.infer<typeof strategySchema>;

const STRATEGY_LIMIT_FREE_TIER = 3;

function UpgradeModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Lock className="text-primary"/> Upgrade to Use the Strategy Builder</DialogTitle>
                    <DialogDescription>
                        Building and enhancing full content strategies is a premium feature. Please upgrade to a paid plan to unlock this powerful tool.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button asChild className="w-full cta-button">
                        <Link href="/dashboard/upgrade">Upgrade Your Plan</Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

const CompetitionBadge = ({ level }: { level: 'Low' | 'Medium' | 'High' }) => {
  const variant = {
    Low: 'default',
    Medium: 'secondary',
    High: 'destructive',
  }[level];

  return <Badge variant={variant as any}>{level}</Badge>;
};

const GaugeDisplay = ({ value, isLoading, isInitial }: { value: number | null, isLoading: boolean, isInitial: boolean }) => {
  const displayValue = value ?? 0;
  const uniqueId = React.useId();

  const getColor = (val: number) => {
    if (val >= 75) return '#4caf50'; // Green
    if (val >= 50) return '#a5d6a7'; // Light Green
    if (val >= 25) return '#ffc107'; // Yellow
    return '#f44336'; // Red
  };

  const gradientId = `gauge-gradient-${uniqueId}`;

  return (
    <div className="flex flex-col items-center justify-center">
      <h3 className="text-sm font-medium text-muted-foreground mb-2">Ranking Probability</h3>
      {isLoading ? (
        <div className="h-[100px] w-[180px] flex items-center justify-center">
          <Loader2 className="w-12 h-12 animate-spin text-muted-foreground" />
        </div>
      ) : isInitial ? (
        <div className="h-[100px] w-[180px] flex items-center justify-center">
          <p className="text-4xl font-bold text-muted-foreground">N/A</p>
        </div>
      ) : (
        <React.Fragment>
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={getColor(0)} />
                <stop offset="50%" stopColor={getColor(50)} />
                <stop offset="100%" stopColor={getColor(100)} />
              </linearGradient>
            </defs>
          </svg>
          <Gauge
            value={displayValue}
            startAngle={-110}
            endAngle={110}
            height={100}
            width={180}
            sx={(theme) => ({
              [`& .MuiGauge-valueText`]: {
                fontSize: 28,
                fontWeight: 'bold',
                transform: 'translate(0px, -5px)',
                fill: '#fff',
              },
              [`& .MuiGauge-valueArc`]: {
                fill: `url(#${gradientId})`,
              },
              [`& .MuiGauge-referenceArc`]: {
                fill: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
              },
            })}
            text={({ value }) => `${value}%`}
          />
        </React.Fragment>
      )}
    </div>
  );
};

const TopicCard = ({ topic, isPillar = false }: { topic: TopicType, isPillar?: boolean }) => {
    return (
        <Card className={`shadow-md hover:shadow-lg transition-shadow duration-300 flex flex-col ${isPillar ? 'border-primary border-2' : 'bg-card'}`}>
            <CardHeader>
                <CardTitle className="text-lg flex items-start gap-3">
                    <span className="flex-1">{topic.title}</span>
                </CardTitle>
                 <CardDescription>
                    <Badge variant="outline" className="mr-2">{topic.primaryKeyword}</Badge>
                    {topic.summary}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-grow space-y-3">
                <div>
                  <h4 className="text-xs uppercase font-bold text-muted-foreground mb-2">Secondary Keywords</h4>
                  <div className="flex flex-wrap gap-1">
                    {topic.secondaryKeywords.map((sk, i) => (
                        <Badge variant="secondary" key={i}>{sk}</Badge>
                    ))}
                  </div>
                </div>
                 <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="flex items-center gap-2 text-sm">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{topic.wordCount} words</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                        <CalendarDays className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{topic.publishDate}</span>
                    </div>
                 </div>
            </CardContent>
        </Card>
    );
};


export default function StrategyBuilderPage() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [strategyResult, setStrategyResult] = useState<GenerateContentStrategyOutput | null>(null);
  const [enhancedStrategyResult, setEnhancedStrategyResult] = useState<EnhancedContentStrategyOutput | null>(null);
  const [isStrategySaved, setIsStrategySaved] = useState(false);
  const [isEnhancedStrategySaved, setIsEnhancedStrategySaved] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);


  const { data: isSubscribed, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ['subscriptionStatus', currentUser?.uid],
    queryFn: () => getIsSubscribed(currentUser?.uid, currentUser?.email),
    enabled: !!currentUser,
  });

  const { data: monthlyStrategyCount, isLoading: isLoadingStrategyCount } = useQuery({
    queryKey: ['monthlyStrategyCount', currentUser?.uid],
    queryFn: () => getMonthlyStrategyCount(currentUser!.uid),
    enabled: !!currentUser && !isSubscribed,
  });

  const form = useForm<StrategyForm>({
    resolver: zodResolver(strategySchema),
    defaultValues: {
      keyword: '',
    },
  });

  const saveStrategyMutation = useMutation({
    mutationFn: (strategyData: Omit<SavedStrategy, 'id' | 'createdAt'>) => addSavedStrategy(strategyData),
    onSuccess: () => {
        toast({ title: "Strategy Saved!", description: "Your content strategy has been saved." });
        queryClient.invalidateQueries({ queryKey: ['savedStrategies', currentUser?.uid] });
        queryClient.invalidateQueries({ queryKey: ['monthlyStrategyCount', currentUser?.uid] });
    },
    onError: (error) => {
        toast({ title: 'Error saving strategy', description: error.message, variant: 'destructive' });
    }
  });

  const strategyMutation = useMutation({
    mutationFn: (keyword: string) => generateContentStrategy({ keyword }),
    onSuccess: (data) => {
      setStrategyResult(data);
      if (!data) {
        toast({ title: 'No strategy found', description: 'Try a different keyword.', variant: 'destructive' });
      } else {
        toast({ title: 'Strategy Built!', description: 'Your new content strategy is ready.' });
      }
    },
    onError: (error) => {
      toast({ title: 'Error building strategy', description: error.message, variant: 'destructive' });
      setStrategyResult(null);
    },
  });
  
  const enhanceStrategyMutation = useMutation({
    mutationFn: (currentStrategy: GenerateContentStrategyOutput) => enhanceContentStrategy({ currentStrategy }),
    onSuccess: (data) => {
      setEnhancedStrategyResult(data);
      toast({ title: 'Strategy Enhanced!', description: 'Your strategy has been upgraded to expert-level.' });
    },
    onError: (error) => {
      toast({ title: 'Error enhancing strategy', description: error.message, variant: 'destructive' });
    }
  });
  

  const onSubmit: SubmitHandler<StrategyForm> = (data) => {
    if (!isSubscribed && monthlyStrategyCount !== undefined && monthlyStrategyCount >= STRATEGY_LIMIT_FREE_TIER) {
        toast({
            title: 'Monthly Limit Reached',
            description: `You have used all your free ${STRATEGY_LIMIT_FREE_TIER} strategies for this month. Please upgrade for more.`,
            variant: 'destructive',
        });
        return;
    }

    setStrategyResult(null);
    setEnhancedStrategyResult(null);
    setIsStrategySaved(false);
    setIsEnhancedStrategySaved(false);
    strategyMutation.mutate(data.keyword);
  };

  const handleEnhanceStrategy = () => {
    if (strategyResult) {
      if (!isSubscribed) {
        setShowUpgradeModal(true);
        return;
      }
      setEnhancedStrategyResult(null);
      setIsEnhancedStrategySaved(false);
      enhanceStrategyMutation.mutate(strategyResult);
    }
  };
  
  const handleSaveStrategy = () => {
    if (!strategyResult || !currentUser) return;
    
    let strategyToSave: Omit<SavedStrategy, 'id' | 'createdAt'>;

    if (enhancedStrategyResult) {
        const combinedStrategyData: GenerateContentStrategyOutput = {
            pillarTopic: enhancedStrategyResult.originalPillarTopic,
            clusterTopics: [
                ...enhancedStrategyResult.originalClusterTopics,
                ...enhancedStrategyResult.newClusterTopics
            ],
            rankingProbability: enhancedStrategyResult.newRankingProbability,
            strategySummary: enhancedStrategyResult.newStrategySummary,
            competition: strategyResult.competition,
        };
        strategyToSave = {
            ...combinedStrategyData,
            userId: currentUser.uid,
            keyword: form.getValues('keyword'),
        };
    } else {
        strategyToSave = {
            ...strategyResult,
            userId: currentUser.uid,
            keyword: form.getValues('keyword'),
        };
    }
    
    saveStrategyMutation.mutate(strategyToSave, {
        onSuccess: () => {
            if (enhancedStrategyResult) {
                setIsEnhancedStrategySaved(true);
            } else {
                setIsStrategySaved(true);
            }
            router.push('/dashboard/saved-strategies');
        }
    });
  };
  
  const strategiesRemaining = monthlyStrategyCount !== undefined ? STRATEGY_LIMIT_FREE_TIER - monthlyStrategyCount : 0;
  const hasReachedLimit = !isSubscribed && strategiesRemaining <= 0;


  return (
    <>
      <UpgradeModal open={showUpgradeModal} onOpenChange={setShowUpgradeModal}/>
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <Card className="max-w-4xl mx-auto shadow-lg">
            <CardHeader>
            <div className="flex items-center gap-3">
                <Network className="w-8 h-8 text-primary" />
                <div>
                <CardTitle className="text-2xl">Content Strategy Builder</CardTitle>
                <CardDescription>Enter a keyword to build a pillar & cluster content model.</CardDescription>
                </div>
            </div>
            </CardHeader>
            <CardContent>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-2">
                    <div className="flex items-end gap-2">
                        <FormField
                            control={form.control}
                            name="keyword"
                            render={({ field }) => (
                            <FormItem className="flex-grow">
                                <FormLabel className="sr-only">Keyword</FormLabel>
                                <FormControl>
                                <Input
                                    placeholder="e.g., 'email marketing' or 'indoor plants'"
                                    {...field}
                                    className="text-base"
                                />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                        <Button type="submit" disabled={strategyMutation.isPending || enhanceStrategyMutation.isPending || hasReachedLimit}>
                            {strategyMutation.isPending ? (
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            ) : hasReachedLimit ? (
                                <Lock className="mr-2 h-5 w-5"/>
                            ) : (
                            <Lightbulb className="mr-2 h-5 w-5" />
                            )}
                            Build Strategy
                        </Button>
                    </div>
                     {!isSubscribed && (
                        <div className="text-center text-xs text-muted-foreground mt-1">
                            {isLoadingStrategyCount ? (
                                <Loader2 className="h-4 w-4 animate-spin inline-block"/>
                            ) : (
                                <>
                                    You have {strategiesRemaining} of {STRATEGY_LIMIT_FREE_TIER} strategies remaining this month. <Link href="/dashboard/upgrade" className="underline text-primary">Upgrade</Link>
                                </>
                            )}
                        </div>
                    )}
                </form>
            </Form>
            </CardContent>
        </Card>

        {strategyMutation.isPending && (
            <Card className="max-w-4xl mx-auto mt-8 shadow-lg">
            <CardHeader>
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-4 text-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
                <p className="text-muted-foreground">Building strategy...</p>
            </CardContent>
            </Card>
        )}

        {strategyResult && !strategyMutation.isPending && (
            <Card className="max-w-4xl mx-auto mt-8 shadow-lg">
                <CardHeader>
                    <CardTitle className="text-2xl flex items-center gap-2">
                    <TrendingUp className="w-8 h-8 text-primary"/>
                    Content Strategy for "{form.getValues('keyword')}"
                    </CardTitle>
                    <CardDescription>{strategyResult.strategySummary}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex flex-col md:flex-row justify-around items-center p-4 border rounded-lg bg-muted/30">
                        <div className="flex flex-col items-center space-y-2 mb-4 md:mb-0">
                            <h3 className="text-sm font-medium text-muted-foreground">Competition Level</h3>
                            <CompetitionBadge level={strategyResult.competition} />
                        </div>
                        <GaugeDisplay value={strategyResult.rankingProbability} isLoading={false} isInitial={false} />
                    </div>
                    
                    {/* Tree Diagram Structure */}
                    <div className="flex flex-col items-center">
                        {/* Pillar Topic */}
                        <div className="w-full md:w-3/4 lg:w-2/3">
                            <h3 className="text-xl font-bold flex items-center gap-2 mb-4 justify-center"><Anchor className="w-6 h-6 text-primary"/>Pillar Topic</h3>
                            <TopicCard topic={strategyResult.pillarTopic} isPillar={true}/>
                        </div>

                        {/* Connecting Lines */}
                        <div className="h-12 w-px bg-border my-4"></div>
                        <div className="w-3/4 h-px bg-border"></div>
                        <div className="h-8 w-px bg-border"></div>

                        {/* Cluster Topics */}
                        <div>
                            <h3 className="text-xl font-bold flex items-center gap-2 mb-4 justify-center"><Star className="w-6 h-6 text-primary"/>Cluster Topics ({strategyResult.clusterTopics.length})</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {strategyResult.clusterTopics.map((topic, index) => (
                                <TopicCard topic={topic} key={index}/>
                            ))}
                            </div>
                        </div>
                    </div>

                </CardContent>
                <CardFooter className="flex-col gap-4">
                    <Button className="w-full cta-button" onClick={handleEnhanceStrategy} disabled={enhanceStrategyMutation.isPending || !!enhancedStrategyResult || !isSubscribed}>
                        {enhanceStrategyMutation.isPending ? <Loader2 className="mr-2 animate-spin"/> : <Rocket className="mr-2"/>} 
                        {!!enhancedStrategyResult ? 'Strategy Enhanced' : 'Enhance Strategy'}
                        {!isSubscribed && <Lock className="ml-2 h-4 w-4" />}
                    </Button>
                </CardFooter>
            </Card>
        )}

        {enhanceStrategyMutation.isPending && (
            <Card className="max-w-4xl mx-auto mt-8 shadow-lg">
            <CardHeader>
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex justify-around items-center p-4 border rounded-lg">
                    <div className="flex flex-col items-center space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-6 w-16" />
                    </div>
                    <GaugeDisplay value={null} isLoading={true} isInitial={false} />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Separator/>
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
            </CardContent>
            </Card>
        )}

        {enhancedStrategyResult && !enhanceStrategyMutation.isPending && (
            <Card className="max-w-4xl mx-auto mt-8 shadow-lg border-primary">
                <CardHeader>
                    <CardTitle className="text-2xl flex items-center gap-2 text-primary">
                    <Rocket className="w-8 h-8"/>
                    Expert-Level Enhanced Strategy
                    </CardTitle>
                    <CardDescription>{enhancedStrategyResult.newStrategySummary}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex justify-center items-center p-4 border rounded-lg bg-muted/30">
                        <GaugeDisplay value={enhancedStrategyResult.newRankingProbability} isLoading={false} isInitial={false} />
                    </div>
                    
                    <div>
                    <h3 className="text-xl font-bold flex items-center gap-2 mb-4"><Star className="w-6 h-6 text-primary"/>New Cluster Topics ({enhancedStrategyResult.newClusterTopics.length})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {enhancedStrategyResult.newClusterTopics.map((topic, index) => (
                            <TopicCard topic={topic} key={index}/>
                        ))}
                        </div>
                    </div>
                </CardContent>
            </Card>
        )}

        {(strategyResult) && !strategyMutation.isPending && (
            <div className="max-w-4xl mx-auto mt-4">
                <Button className="w-full text-lg py-6 cta-button" onClick={handleSaveStrategy} disabled={saveStrategyMutation.isPending}>
                    {saveStrategyMutation.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <Save className="mr-2 h-5 w-5"/>} 
                    Save Strategy & Generate Later
                </Button>
            </div>
        )}
      </div>
    </>
  );
}
