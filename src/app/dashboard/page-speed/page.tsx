'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getGSCConnection, savePageSpeedResult, getPageSpeedResults } from '@/lib/firebase/firestoreService';
import { analyzePageSpeed, type AnalyzePageSpeedOutput } from '@/ai/flows/analyze-page-speed';
import type { GSCConnection, GSCProperty } from '@/types/gsc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import {
  Gauge, Globe, ExternalLink, Loader2, AlertTriangle, CheckCircle2,
  ChevronRight, ArrowLeft, Zap, Eye, Shield, Search, Timer,
  LayoutTemplate, MonitorSmartphone, Monitor, Info, BrainCircuit,
  Sparkles, ArrowUpCircle, Code, TrendingUp, Server, Image as ImageIcon,
  FileCode, FileType, RefreshCw, Wifi, Database, Target, Bot,
  Activity, BarChart3, Lightbulb, Rocket, ListChecks,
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
    interactionToNextPaint?: string;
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

function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  if (lower.includes('good') || lower.includes('pass') || lower.includes('excellent')) {
    return <Badge className="bg-green-500/15 text-green-500 border-green-500/30 text-[10px]">Good</Badge>;
  }
  if (lower.includes('poor') || lower.includes('fail') || lower.includes('critical')) {
    return <Badge className="bg-red-500/15 text-red-500 border-red-500/30 text-[10px]">Poor</Badge>;
  }
  return <Badge className="bg-orange-500/15 text-orange-500 border-orange-500/30 text-[10px]">Needs Work</Badge>;
}

function SectionHeader({ icon: Icon, title, subtitle, iconColor = 'text-primary' }: {
  icon: any; title: string; subtitle?: string; iconColor?: string;
}) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className={cn('mt-0.5 flex-shrink-0', iconColor)}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <h3 className="font-semibold text-base">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

function InsightRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1 pb-3 border-b border-border/50 last:border-0 last:pb-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm leading-relaxed">{value}</p>
    </div>
  );
}

function OpportunityCard({ title, description, estimatedGain, variant = 'default' }: {
  title: string; description: string; estimatedGain: string;
  variant?: 'high' | 'medium' | 'quick' | 'advanced' | 'default';
}) {
  const variantStyles = {
    high: 'border-red-500/25 bg-red-500/[0.03]',
    medium: 'border-orange-500/25 bg-orange-500/[0.03]',
    quick: 'border-green-500/25 bg-green-500/[0.03]',
    advanced: 'border-purple-500/25 bg-purple-500/[0.03]',
    default: 'border-border bg-muted/30',
  };
  const gainStyles = {
    high: 'bg-red-500/15 text-red-600 border-red-500/30',
    medium: 'bg-orange-500/15 text-orange-600 border-orange-500/30',
    quick: 'bg-green-500/15 text-green-600 border-green-500/30',
    advanced: 'bg-purple-500/15 text-purple-600 border-purple-500/30',
    default: 'bg-primary/15 text-primary border-primary/30',
  };
  return (
    <div className={cn('p-4 rounded-lg border space-y-2', variantStyles[variant])}>
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      <Badge className={cn('text-[10px] border', gainStyles[variant])}>{estimatedGain}</Badge>
    </div>
  );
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
            <p className="text-sm mt-1">We couldn&apos;t find any URLs from the sitemap or Search Console for this property.</p>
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

// --- Full AI Audit Display ---

function AiAuditDisplay({ aiResult, onRegenerate, isLoading }: {
  aiResult: AnalyzePageSpeedOutput;
  onRegenerate: () => void;
  isLoading: boolean;
}) {
  const healthColors = {
    excellent: 'border-green-500/30 bg-green-500/5 text-green-600',
    good: 'border-blue-500/30 bg-blue-500/5 text-blue-600',
    'needs-work': 'border-orange-500/30 bg-orange-500/5 text-orange-600',
    critical: 'border-red-500/30 bg-red-500/5 text-red-600',
  };

  const cwvMetrics = [
    { key: 'lcp', label: 'LCP', fullLabel: 'Largest Contentful Paint', metric: aiResult.coreWebVitals.lcp },
    { key: 'inp', label: 'INP', fullLabel: 'Interaction to Next Paint', metric: aiResult.coreWebVitals.inp },
    { key: 'fcp', label: 'FCP', fullLabel: 'First Contentful Paint', metric: aiResult.coreWebVitals.fcp },
    { key: 'cls', label: 'CLS', fullLabel: 'Cumulative Layout Shift', metric: aiResult.coreWebVitals.cls },
    { key: 'tbt', label: 'TBT', fullLabel: 'Total Blocking Time', metric: aiResult.coreWebVitals.tbt },
    { key: 'si', label: 'Speed Index', fullLabel: 'Speed Index', metric: aiResult.coreWebVitals.speedIndex },
    { key: 'tti', label: 'TTI', fullLabel: 'Time to Interactive', metric: aiResult.coreWebVitals.tti },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Summary + Health Status */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-lg">Blazly SEO Audit</h3>
          </div>
          <div className="flex items-center gap-2">
            <Badge className={cn('capitalize border text-xs', healthColors[aiResult.overallHealthStatus])}>
              {aiResult.overallHealthStatus.replace('-', ' ')}
            </Badge>
            <Button variant="ghost" size="sm" onClick={onRegenerate} disabled={isLoading} className="h-7 gap-1">
              <RefreshCw className="w-3 h-3" /> Refresh
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">{aiResult.summary}</p>
      </div>

      {/* Overall Verdict */}
      <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-3">
        <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">Priority Action</p>
          <p className="text-sm font-medium leading-relaxed">{aiResult.priorityStatus}</p>
        </div>
      </div>
      <div className="p-4 rounded-lg bg-muted/50 border border-border flex items-start gap-3">
        <Target className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
        <p className="text-sm leading-relaxed italic">&ldquo;{aiResult.overallVerdict}&rdquo;</p>
      </div>

      <Accordion type="multiple" defaultValue={['cwv', 'critical', 'action']} className="space-y-3">

        {/* 2+3. Mobile & Desktop Performance */}
        <AccordionItem value="mobile-desktop" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={MonitorSmartphone} title="Mobile & Desktop Analysis" iconColor="text-blue-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <MonitorSmartphone className="w-4 h-4 text-blue-500" />
                  <h4 className="font-semibold text-sm">Mobile</h4>
                </div>
                <InsightRow label="Loading Issues" value={aiResult.mobileAnalysis.loadingIssues} />
                <InsightRow label="Rendering Bottlenecks" value={aiResult.mobileAnalysis.renderingBottlenecks} />
                <InsightRow label="UX Recommendations" value={aiResult.mobileAnalysis.uxRecommendations} />
                <InsightRow label="Core Web Vitals" value={aiResult.mobileAnalysis.coreWebVitalsReview} />
              </div>
              <div className="space-y-3 md:border-l md:pl-5 border-border">
                <div className="flex items-center gap-2 mb-3">
                  <Monitor className="w-4 h-4 text-indigo-500" />
                  <h4 className="font-semibold text-sm">Desktop</h4>
                </div>
                <InsightRow label="Loading Review" value={aiResult.desktopAnalysis.loadingReview} />
                <InsightRow label="Rendering Optimization" value={aiResult.desktopAnalysis.renderingOptimization} />
                <InsightRow label="UX Analysis" value={aiResult.desktopAnalysis.uxAnalysis} />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 4-9. Core Web Vitals */}
        <AccordionItem value="cwv" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={Activity} title="Core Web Vitals — Deep Dive" iconColor="text-primary" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-4">
              {cwvMetrics.map(({ key, label, fullLabel, metric }) => (
                <div key={key} className="rounded-lg border border-border/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded mr-2">{label}</span>
                      <span className="text-sm font-semibold">{fullLabel}</span>
                    </div>
                    <StatusBadge status={metric.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">{metric.status}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-muted/40 rounded p-2 space-y-1">
                      <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">SEO Impact</p>
                      <p className="leading-relaxed">{metric.seoImpact}</p>
                    </div>
                    <div className="bg-muted/40 rounded p-2 space-y-1">
                      <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">UX Impact</p>
                      <p className="leading-relaxed">{metric.uxImpact}</p>
                    </div>
                    <div className="bg-muted/40 rounded p-2 space-y-1">
                      <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">AI Crawl Impact</p>
                      <p className="leading-relaxed">{metric.aiCrawlabilityImpact}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 pt-1">
                    <Lightbulb className="w-3.5 h-3.5 text-orange-500 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-muted-foreground leading-relaxed"><span className="font-semibold text-foreground">Fix: </span>{metric.fix}</p>
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 10-17. Technical Analysis */}
        <AccordionItem value="technical" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={Code} title="Technical Performance Analysis" iconColor="text-purple-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { icon: FileCode, label: 'Render-Blocking Resources', value: aiResult.technicalAnalysis.renderBlocking, color: 'text-red-500' },
                { icon: Zap, label: 'JavaScript Execution', value: aiResult.technicalAnalysis.javascriptExecution, color: 'text-yellow-500' },
                { icon: FileType, label: 'CSS Optimization', value: aiResult.technicalAnalysis.cssOptimization, color: 'text-blue-500' },
                { icon: Database, label: 'Unused Code', value: aiResult.technicalAnalysis.unusedCode, color: 'text-orange-500' },
                { icon: Wifi, label: 'Third-Party Impact', value: aiResult.technicalAnalysis.thirdPartyImpact, color: 'text-pink-500' },
                { icon: Eye, label: 'Lazy Loading', value: aiResult.technicalAnalysis.lazyLoading, color: 'text-teal-500' },
                { icon: ImageIcon, label: 'Image Optimization', value: aiResult.technicalAnalysis.imageOptimization, color: 'text-indigo-500' },
                { icon: Server, label: 'Server Response Time', value: aiResult.technicalAnalysis.serverResponse, color: 'text-green-500' },
              ].map(({ icon: Icon, label, value, color }) => (
                <div key={label} className="rounded-lg border border-border/60 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Icon className={cn('w-4 h-4 flex-shrink-0', color)} />
                    <p className="text-xs font-semibold">{label}</p>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{value}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 19-20. SEO & GEO Analysis */}
        <AccordionItem value="seo-geo" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={Bot} title="SEO & AI Search Performance" iconColor="text-green-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-3">
              <InsightRow label="Crawl Efficiency" value={aiResult.seoGeoAnalysis.crawlEfficiency} />
              <InsightRow label="AI Search Readiness (Google AI Overview, ChatGPT, Gemini)" value={aiResult.seoGeoAnalysis.aiSearchReadiness} />
              <InsightRow label="GEO Opportunities" value={aiResult.seoGeoAnalysis.geoOpportunities} />
              <InsightRow label="AI Discoverability" value={aiResult.seoGeoAnalysis.aiDiscoverability} />
              <InsightRow label="Indexability Impact" value={aiResult.seoGeoAnalysis.indexabilityImpact} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Conversion Analysis */}
        <AccordionItem value="conversion" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={TrendingUp} title="Conversion & Revenue Impact" iconColor="text-orange-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-3">
              <InsightRow label="Performance Friction Points" value={aiResult.conversionAnalysis.frictionPoints} />
              <InsightRow label="Bounce Risk Factors" value={aiResult.conversionAnalysis.bounceRisks} />
              <div className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/20">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 mb-1">Revenue Impact</p>
                <p className="text-sm leading-relaxed">{aiResult.conversionAnalysis.conversionImpact}</p>
              </div>
              <InsightRow label="Engagement Opportunities" value={aiResult.conversionAnalysis.engagementOpportunities} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 21. Priority Fixes — Opportunity Breakdown */}
        <AccordionItem value="opportunities" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={BarChart3} title="Priority Fixes & Opportunities" iconColor="text-red-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-5">
              {aiResult.opportunityBreakdown.highImpact.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-red-500 mb-3 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> High Impact
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiResult.opportunityBreakdown.highImpact.map((o, i) => (
                      <OpportunityCard key={i} {...o} variant="high" />
                    ))}
                  </div>
                </div>
              )}
              {aiResult.opportunityBreakdown.mediumImpact.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-500 mb-3 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" /> Medium Impact
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiResult.opportunityBreakdown.mediumImpact.map((o, i) => (
                      <OpportunityCard key={i} {...o} variant="medium" />
                    ))}
                  </div>
                </div>
              )}
              {aiResult.opportunityBreakdown.quickWins.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-green-500 mb-3 flex items-center gap-1.5">
                    <ArrowUpCircle className="w-3.5 h-3.5" /> Quick Wins (under 1 hour)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiResult.opportunityBreakdown.quickWins.map((o, i) => (
                      <OpportunityCard key={i} {...o} variant="quick" />
                    ))}
                  </div>
                </div>
              )}
              {aiResult.opportunityBreakdown.advanced.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-purple-500 mb-3 flex items-center gap-1.5">
                    <Rocket className="w-3.5 h-3.5" /> Advanced Optimizations
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiResult.opportunityBreakdown.advanced.map((o, i) => (
                      <OpportunityCard key={i} {...o} variant="advanced" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 22. Actionable Recommendations — Action Plan */}
        <AccordionItem value="action" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={ListChecks} title="Actionable Recommendations" iconColor="text-primary" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-3">
              {aiResult.actionPlan.map((item, i) => (
                <div key={i} className="flex gap-4 p-4 rounded-lg border border-border/70 bg-muted/20">
                  <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-bold text-primary">{item.priority}</span>
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-sm font-semibold leading-snug">{item.action}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="flex items-start gap-1.5">
                        <Search className="w-3 h-3 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-muted-foreground leading-relaxed">{item.seoImpact}</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <Eye className="w-3 h-3 text-blue-500 mt-0.5 flex-shrink-0" />
                        <span className="text-muted-foreground leading-relaxed">{item.uxImpact}</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <Bot className="w-3 h-3 text-purple-500 mt-0.5 flex-shrink-0" />
                        <span className="text-muted-foreground leading-relaxed">{item.aiVisibilityImprovement}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Critical Issues */}
        <AccordionItem value="critical" className="border rounded-xl px-5">
          <AccordionTrigger className="hover:no-underline py-4">
            <SectionHeader icon={AlertTriangle} title="Critical Issues to Fix Now" iconColor="text-red-500" />
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            <div className="space-y-3">
              {aiResult.criticalIssues.map((issue, i) => (
                <div key={i} className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <ImpactBadge impact={issue.impact} />
                    <p className="text-sm font-semibold">{issue.title}</p>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Why it&apos;s hurting you</p>
                      <p className="text-xs leading-relaxed">{issue.explanation}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">How to fix</p>
                      <p className="text-xs leading-relaxed">{issue.fix}</p>
                    </div>
                    {issue.codeExample && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                          <Code className="w-3 h-3" /> Code Example
                        </p>
                        <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto whitespace-pre-wrap border font-mono">
                          <code>{issue.codeExample}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

      </Accordion>
    </div>
  );
}

// --- URL Detail View ---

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
        metrics: {
          firstContentfulPaint: result.metrics.firstContentfulPaint,
          largestContentfulPaint: result.metrics.largestContentfulPaint,
          interactionToNextPaint: result.metrics.interactionToNextPaint || 'N/A',
          totalBlockingTime: result.metrics.totalBlockingTime,
          cumulativeLayoutShift: result.metrics.cumulativeLayoutShift,
          speedIndex: result.metrics.speedIndex,
          timeToInteractive: result.metrics.timeToInteractive,
        },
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
          Analyzed on {new Date(result.fetchTime).toLocaleString()} · {result.strategy}
        </p>
      </div>

      {/* 1. Overall Performance Score */}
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

      {/* 4. Core Web Vitals — raw metrics */}
      <div>
        <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
          <Activity className="w-4 h-4 text-primary" /> Core Web Vitals
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <MetricCard label="First Contentful Paint" value={result.metrics.firstContentfulPaint} icon={Timer} />
          <MetricCard label="Largest Contentful Paint" value={result.metrics.largestContentfulPaint} icon={LayoutTemplate} />
          <MetricCard label="Total Blocking Time" value={result.metrics.totalBlockingTime} icon={AlertTriangle} />
          <MetricCard label="Cumulative Layout Shift" value={result.metrics.cumulativeLayoutShift} icon={LayoutTemplate} />
          <MetricCard label="Speed Index" value={result.metrics.speedIndex} icon={Zap} />
          <MetricCard label="Time to Interactive" value={result.metrics.timeToInteractive} icon={Timer} />
        </div>
      </div>

      {/* AI Audit Panel */}
      <Card className="border-primary/30 bg-primary/[0.02]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-primary" /> AI Performance Advisor
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!aiResult && !isAiLoading && (
            <div className="text-center py-6">
              <p className="text-sm text-muted-foreground mb-4">
                Get a complete Blazly SEO audit — Core Web Vitals deep dive, GEO opportunities, conversion impact analysis, and a prioritized fix plan with code examples.
              </p>
              <Button onClick={handleGetAiRecommendations}>
                <Sparkles className="w-4 h-4 mr-2" /> Run Full Audit
              </Button>
            </div>
          )}

          {isAiLoading && (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Blazly SEO AI is auditing this page...</p>
            </div>
          )}

          {aiResult && (
            <AiAuditDisplay
              aiResult={aiResult}
              onRegenerate={handleGetAiRecommendations}
              isLoading={isAiLoading}
            />
          )}
        </CardContent>
      </Card>

      {/* Lighthouse Opportunities */}
      {result.opportunities.length > 0 && (
        <div>
          <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
            <Zap className="w-4 h-4 text-orange-500" /> Lighthouse Opportunities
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
          <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-500" /> Diagnostics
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
