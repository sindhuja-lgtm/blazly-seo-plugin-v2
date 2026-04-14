'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getGSCConnection, savePageSpeedResult, getPageSpeedResults } from '@/lib/firebase/firestoreService';
import { analyzePageSpeed, type AnalyzePageSpeedOutput } from '@/ai/flows/analyze-page-speed';
import type { GSCConnection, GSCProperty } from '@/types/gsc';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import {
  Gauge, Globe, ExternalLink, Loader2, AlertTriangle, CheckCircle2,
  ChevronRight, ArrowLeft, Zap, Eye, Shield, Search, Timer,
  LayoutTemplate, MonitorSmartphone, Monitor, Info, BrainCircuit,
  Sparkles, ArrowUpCircle, Code,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from '@/components/ui/accordion';

interface PageSpeedResult {
  url: string;
  fetchTime: string;
  strategy: string;
  analyzedAt?: string | null;
  scores: {
    performance: number;
    accessibility: number;
    bestPractices: number;
    seo: number;
  };
  metrics: {
    firstContentfulPaint: string;
    largestContentfulPaint: string;
    totalBlockingTime: string;
    cumulativeLayoutShift: string;
    speedIndex: string;
    timeToInteractive: string;
  };
  opportunities: Array<{
    id: string;
    title: string;
    description: string;
    score: number;
    displayValue: string;
    savings: string;
  }>;
  diagnostics: Array<{
    id: string;
    title: string;
    description: string;
    displayValue: string;
  }>;
}

// --- Shared UI Components ---

function ScoreCircle({ score, label, size = 'md' }: { score: number; label: string; size?: 'sm' | 'md' | 'lg' }) {
  const getColor = (s: number) => {
    if (s >= 90) return { ring: 'text-green-500', text: 'text-green-500' };
    if (s >= 50) return { ring: 'text-orange-500', text: 'text-orange-500' };
    return { ring: 'text-red-500', text: 'text-red-500' };
  };
  const colors = getColor(score);
  const sizeClasses = {
    sm: { container: 'w-14 h-14', text: 'text-lg', label: 'text-[10px]' },
    md: { container: 'w-20 h-20', text: 'text-2xl', label: 'text-xs' },
    lg: { container: 'w-28 h-28', text: 'text-4xl', label: 'text-sm' },
  };
  const s = sizeClasses[size];
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={cn('relative flex items-center justify-center', s.container)}>
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/20" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="6"
            strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
            className={cn('transition-all duration-1000 ease-out', colors.ring)} />
        </svg>
        <span className={cn('font-bold', s.text, colors.text)}>{score}</span>
      </div>
      <span className={cn('font-medium text-muted-foreground text-center', s.label)}>{label}</span>
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  if (score >= 90) return <Badge className="bg-green-500/15 text-green-500 border-green-500/30 hover:bg-green-500/20">Good</Badge>;
  if (score >= 50) return <Badge className="bg-orange-500/15 text-orange-500 border-orange-500/30 hover:bg-orange-500/20">Needs Work</Badge>;
  return <Badge className="bg-red-500/15 text-red-500 border-red-500/30 hover:bg-red-500/20">Poor</Badge>;
}

function MetricCard({ label, value, icon: Icon }: { label: string; value: string; icon: any }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border">
      <div className="flex-shrink-0 bg-primary/10 p-2 rounded-full">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className="text-sm font-semibold">{value}</p>
      </div>
    </div>
  );
}

function getScoreColor(score: number): string {
  if (score >= 90) return 'text-green-500';
  if (score >= 50) return 'text-orange-500';
  return 'text-red-500';
}

function ImpactBadge({ impact }: { impact: 'high' | 'medium' | 'low' }) {
  const styles = {
    high: 'bg-red-500/15 text-red-500 border-red-500/30',
    medium: 'bg-orange-500/15 text-orange-500 border-orange-500/30',
    low: 'bg-blue-500/15 text-blue-500 border-blue-500/30',
  };
  return <Badge className={cn('capitalize text-[10px]', styles[impact])}>{impact} impact</Badge>;
}

// --- Project Selector ---

function ProjectSelector({ properties, onSelect }: { properties: GSCProperty[]; onSelect: (p: GSCProperty) => void }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3"><Gauge className="w-8 h-8" /> Page Speed</h1>
        <p className="text-muted-foreground mt-2">Select a project to analyze page loading speed for all its URLs.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((property) => (
          <Card key={property.propertyUrl}
            className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group"
            onClick={() => onSelect(property)}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="flex-shrink-0 bg-primary/10 p-3 rounded-full group-hover:bg-primary/20 transition-colors">
                {property.propertyType === 'domain'
                  ? <Globe className="w-6 h-6 text-primary" />
                  : <ExternalLink className="w-6 h-6 text-primary" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{property.propertyUrl}</p>
                <p className="text-xs text-muted-foreground capitalize">{property.propertyType === 'domain' ? 'Domain Property' : 'URL Prefix'}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// --- Project Speed View (URL list) ---

function ProjectSpeedView({ property, onBack }: { property: GSCProperty; onBack: () => void }) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [strategy, setStrategy] = useState<'mobile' | 'desktop'>('mobile');
  const [results, setResults] = useState<Map<string, PageSpeedResult>>(new Map());
  const [analyzing, setAnalyzing] = useState<Set<string>>(new Set());
  const [analyzingAll, setAnalyzingAll] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);

  const { data: urlsData, isLoading: isLoadingUrls } = useQuery({
    queryKey: ['sitemapUrls', currentUser?.uid, property.propertyUrl],
    queryFn: async () => {
      const res = await fetch('/api/gsc/sitemap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser?.uid, propertyUrl: property.propertyUrl }),
      });
      if (!res.ok) throw new Error('Failed to fetch URLs');
      return res.json() as Promise<{ urls: string[]; total: number }>;
    },
    enabled: !!currentUser,
  });

  // Load cached results from Firestore
  useEffect(() => {
    if (!currentUser?.uid) return;
    getPageSpeedResults(currentUser.uid, property.propertyUrl, strategy).then((cached) => {
      if (Object.keys(cached).length > 0) {
        setResults(new Map(Object.entries(cached)));
      }
    }).catch(() => {});
  }, [currentUser?.uid, property.propertyUrl, strategy]);

  const analyzeUrl = useCallback(async (url: string) => {
    setAnalyzing(prev => new Set(prev).add(url));
    try {
      const res = await fetch('/api/pagespeed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, strategy, userId: currentUser?.uid }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Analysis failed');
      }
      const data = await res.json();
      setResults(prev => new Map(prev).set(url, data));

      // Save to Firestore in background
      if (currentUser?.uid) {
        savePageSpeedResult(currentUser.uid, property.propertyUrl, url, strategy, data).catch(() => {});
      }
    } catch (error: any) {
      toast({ title: 'Analysis Failed', description: `${url}: ${error.message}`, variant: 'destructive' });
    } finally {
      setAnalyzing(prev => { const n = new Set(prev); n.delete(url); return n; });
    }
  }, [strategy, toast, currentUser?.uid, property.propertyUrl]);

  const analyzeAllUrls = useCallback(async () => {
    if (!urlsData?.urls) return;
    setAnalyzingAll(true);
    const batch = 3;
    for (let i = 0; i < urlsData.urls.length; i += batch) {
      const chunk = urlsData.urls.slice(i, i + batch);
      await Promise.allSettled(chunk.map(url => analyzeUrl(url)));
      if (i + batch < urlsData.urls.length) await new Promise(r => setTimeout(r, 1500));
    }
    setAnalyzingAll(false);
  }, [urlsData, analyzeUrl]);

  const handleStrategyChange = (s: 'mobile' | 'desktop') => {
    setStrategy(s);
    setResults(new Map());
    setSelectedUrl(null);
  };

  const selectedResult = selectedUrl ? results.get(selectedUrl) : null;

  if (selectedResult && selectedUrl) {
    return <UrlDetailView result={selectedResult} onBack={() => setSelectedUrl(null)} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> All Projects
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold truncate flex items-center gap-2">
            <Globe className="w-6 h-6 flex-shrink-0" /> {property.propertyUrl}
          </h1>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Button variant={strategy === 'mobile' ? 'default' : 'outline'} size="sm" onClick={() => handleStrategyChange('mobile')}>
            <MonitorSmartphone className="w-4 h-4 mr-1.5" /> Mobile
          </Button>
          <Button variant={strategy === 'desktop' ? 'default' : 'outline'} size="sm" onClick={() => handleStrategyChange('desktop')}>
            <Monitor className="w-4 h-4 mr-1.5" /> Desktop
          </Button>
        </div>
        <Button onClick={analyzeAllUrls} disabled={analyzingAll || isLoadingUrls || !urlsData?.urls?.length} size="sm">
          {analyzingAll ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Zap className="w-4 h-4 mr-1.5" />}
          {analyzingAll ? `Analyzing... (${results.size}/${urlsData?.urls?.length || 0})` : 'Analyze All URLs'}
        </Button>
      </div>

      {isLoadingUrls ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
      ) : !urlsData?.urls?.length ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No URLs found</p>
            <p className="text-sm mt-1">We couldn't find any URLs from the sitemap or Search Console for this property.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{urlsData.urls.length} URLs found {results.size > 0 && `· ${results.size} analyzed`}</p>
          <ScrollArea className="h-[calc(100vh-320px)]">
            <div className="space-y-2 pr-4">
              {urlsData.urls.map((url) => {
                const result = results.get(url);
                const isAnalyzing = analyzing.has(url);
                return (
                  <div key={url}
                    className={cn('flex items-center gap-3 p-3 rounded-lg border border-border bg-card/50 hover:shadow-sm transition-all', result && 'cursor-pointer hover:border-primary/40')}
                    onClick={() => result && setSelectedUrl(url)}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{url}</p>
                      {result && (
                        <div className="flex items-center gap-3 mt-1.5">
                          {[
                            { icon: Zap, score: result.scores.performance },
                            { icon: Eye, score: result.scores.accessibility },
                            { icon: Shield, score: result.scores.bestPractices },
                            { icon: Search, score: result.scores.seo },
                          ].map(({ icon: I, score }, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <I className="w-3 h-3 text-muted-foreground" />
                              <span className={cn('text-xs font-semibold', getScoreColor(score))}>{score}</span>
                            </div>
                          ))}
                          {result.analyzedAt && (
                            <span className="text-[10px] text-muted-foreground/60 ml-auto hidden sm:inline">
                              {new Date(result.analyzedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {result ? (
                        <><ScoreBadge score={result.scores.performance} /><ChevronRight className="w-4 h-4 text-muted-foreground" /></>
                      ) : (
                        <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); analyzeUrl(url); }} disabled={isAnalyzing}>
                          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Zap className="w-3.5 h-3.5 mr-1" /> Analyze</>}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}

// --- URL Detail View with AI Recommendations ---

function UrlDetailView({ result, onBack }: { result: PageSpeedResult; onBack: () => void }) {
  const [aiResult, setAiResult] = useState<AnalyzePageSpeedOutput | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const { toast } = useToast();

  const handleGetAiRecommendations = async () => {
    setIsAiLoading(true);
    try {
      const output = await analyzePageSpeed({
        url: result.url,
        strategy: result.strategy,
        scores: result.scores,
        metrics: result.metrics,
        opportunities: result.opportunities.map(o => ({
          title: o.title,
          description: o.description,
          displayValue: o.displayValue,
          savings: o.savings,
        })),
        diagnostics: result.diagnostics.map(d => ({
          title: d.title,
          description: d.description,
          displayValue: d.displayValue,
        })),
      });
      setAiResult(output);
    } catch (error: any) {
      toast({ title: 'AI Analysis Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to URLs
        </Button>
      </div>

      <div>
        <h2 className="text-xl font-bold truncate">{result.url}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Analyzed on {new Date(result.fetchTime).toLocaleString()} ({result.strategy})
        </p>
      </div>

      {/* Score Circles */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-around flex-wrap gap-6">
            <ScoreCircle score={result.scores.performance} label="Performance" size="lg" />
            <ScoreCircle score={result.scores.accessibility} label="Accessibility" size="md" />
            <ScoreCircle score={result.scores.bestPractices} label="Best Practices" size="md" />
            <ScoreCircle score={result.scores.seo} label="SEO" size="md" />
          </div>
        </CardContent>
      </Card>

      {/* AI Recommendations */}
      <Card className="border-primary/30 bg-primary/[0.02]">
        <CardContent className="pt-6">
          {!aiResult && !isAiLoading && (
            <div className="text-center py-4">
              <BrainCircuit className="w-10 h-10 mx-auto mb-3 text-primary/60" />
              <h3 className="text-lg font-semibold mb-1">AI Performance Advisor</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Get personalized recommendations to fix performance issues with code examples.
              </p>
              <Button onClick={handleGetAiRecommendations}>
                <Sparkles className="w-4 h-4 mr-2" /> Get AI Recommendations
              </Button>
            </div>
          )}

          {isAiLoading && (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Analyzing performance data with AI...</p>
            </div>
          )}

          {aiResult && (
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <BrainCircuit className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-lg">AI Analysis</h3>
                  <p className="text-sm text-muted-foreground mt-1">{aiResult.summary}</p>
                </div>
              </div>

              {/* Overall Verdict */}
              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm">Top Priority</span>
                </div>
                <p className="text-sm">{aiResult.overallVerdict}</p>
              </div>

              {/* Quick Wins */}
              {aiResult.quickWins.length > 0 && (
                <div>
                  <h4 className="font-semibold flex items-center gap-2 mb-3">
                    <ArrowUpCircle className="w-4 h-4 text-green-500" /> Quick Wins
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {aiResult.quickWins.map((win, i) => (
                      <div key={i} className="p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                        <p className="text-sm font-medium">{win.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">{win.description}</p>
                        <Badge className="mt-2 bg-green-500/15 text-green-600 border-green-500/30 text-[10px]">
                          ~{win.estimatedImprovement} improvement
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Critical Issues */}
              {aiResult.criticalIssues.length > 0 && (
                <div>
                  <h4 className="font-semibold flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-4 h-4 text-red-500" /> Issues to Fix
                  </h4>
                  <Accordion type="multiple" className="space-y-2">
                    {aiResult.criticalIssues.map((issue, i) => (
                      <AccordionItem key={i} value={`issue-${i}`} className="border rounded-lg px-4">
                        <AccordionTrigger className="hover:no-underline py-3">
                          <div className="flex items-center gap-3 text-left">
                            <ImpactBadge impact={issue.impact} />
                            <p className="text-sm font-medium">{issue.title}</p>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-4 space-y-3">
                          <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Why this matters</p>
                            <p className="text-sm">{issue.explanation}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">How to fix</p>
                            <p className="text-sm">{issue.fix}</p>
                          </div>
                          {issue.codeExample && (
                            <div>
                              <p className="text-xs font-semibold text-muted-foreground uppercase mb-1 flex items-center gap-1">
                                <Code className="w-3 h-3" /> Code Example
                              </p>
                              <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto whitespace-pre-wrap border">
                                <code>{issue.codeExample}</code>
                              </pre>
                            </div>
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              )}

              <Button variant="outline" size="sm" onClick={handleGetAiRecommendations} className="w-full">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Regenerate Recommendations
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Core Web Vitals */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Core Web Vitals</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <MetricCard label="First Contentful Paint" value={result.metrics.firstContentfulPaint} icon={Timer} />
          <MetricCard label="Largest Contentful Paint" value={result.metrics.largestContentfulPaint} icon={LayoutTemplate} />
          <MetricCard label="Total Blocking Time" value={result.metrics.totalBlockingTime} icon={AlertTriangle} />
          <MetricCard label="Cumulative Layout Shift" value={result.metrics.cumulativeLayoutShift} icon={LayoutTemplate} />
          <MetricCard label="Speed Index" value={result.metrics.speedIndex} icon={Zap} />
          <MetricCard label="Time to Interactive" value={result.metrics.timeToInteractive} icon={Timer} />
        </div>
      </div>

      {/* Opportunities */}
      {result.opportunities.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Zap className="w-5 h-5 text-orange-500" /> Opportunities
          </h3>
          <Accordion type="multiple" className="space-y-2">
            {result.opportunities.map((opp) => (
              <AccordionItem key={opp.id} value={opp.id} className="border rounded-lg px-4">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-3 text-left">
                    <div className={cn('w-2 h-2 rounded-full flex-shrink-0', opp.score < 0.5 ? 'bg-red-500' : 'bg-orange-500')} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{opp.title}</p>
                      {(opp.displayValue || opp.savings) && (
                        <p className="text-xs text-muted-foreground">{opp.displayValue}{opp.savings && ` — Save ${opp.savings}`}</p>
                      )}
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground pb-3">{opp.description}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}

      {/* Diagnostics */}
      {result.diagnostics.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-500" /> Diagnostics
          </h3>
          <Accordion type="multiple" className="space-y-2">
            {result.diagnostics.map((diag) => (
              <AccordionItem key={diag.id} value={diag.id} className="border rounded-lg px-4">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-3 text-left">
                    <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{diag.title}</p>
                      {diag.displayValue && <p className="text-xs text-muted-foreground">{diag.displayValue}</p>}
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground pb-3">{diag.description}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}
    </div>
  );
}

// --- Main Page ---

function PageSpeedContent() {
  const { currentUser } = useAuth();
  const [selectedProperty, setSelectedProperty] = useState<GSCProperty | null>(null);

  const { data: gscConnection, isLoading } = useQuery<GSCConnection | null>({
    queryKey: ['gscConnection', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve(null);
      return getGSCConnection(currentUser.uid);
    },
    enabled: !!currentUser,
  });

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <Skeleton className="h-9 w-64 mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
        </div>
      </div>
    );
  }

  if (!gscConnection || !gscConnection.properties?.length) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <h1 className="text-3xl font-bold flex items-center gap-3 mb-6"><Gauge className="w-8 h-8" /> Page Speed</h1>
        <Card>
          <CardContent className="p-10 text-center">
            <Search className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h2 className="text-xl font-semibold mb-2">No Projects Found</h2>
            <p className="text-muted-foreground mb-4">Connect your Google Search Console first to analyze page speed for your websites.</p>
            <Link href="/dashboard/integrations">
              <Button><Globe className="w-4 h-4 mr-2" /> Go to Integrations</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      {selectedProperty
        ? <ProjectSpeedView property={selectedProperty} onBack={() => setSelectedProperty(null)} />
        : <ProjectSelector properties={gscConnection.properties} onSelect={setSelectedProperty} />}
    </div>
  );
}

export default function PageSpeedPage() {
  return <PageSpeedContent />;
}
