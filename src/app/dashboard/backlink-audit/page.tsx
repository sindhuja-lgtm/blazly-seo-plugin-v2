'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import {
  getGSCConnection, saveBacklinkResult, getBacklinkResult,
  saveBacklinkAudit, getBacklinkAudit,
} from '@/lib/firebase/firestoreService';
import { analyzeBacklinks, type AnalyzeBacklinksOutput } from '@/ai/flows/analyze-backlinks';
import type { GSCConnection, GSCProperty } from '@/types/gsc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import {
  Globe, ExternalLink, Loader2, ChevronRight, ArrowLeft,
  Search, Link2, FileText, TrendingUp, RefreshCw,
  ArrowUpRight, ArrowDownRight, MousePointerClick,
  AlertTriangle, CheckCircle2, ChevronDown, ChevronUp,
  CalendarDays, Unlink, BrainCircuit, Shield, Target,
  Rocket, Lightbulb, Activity, Zap, BarChart3, Bot,
  ListChecks, MessageSquare, Star, Network, Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

// ─── Types ───────────────────────────────────────────────────────────────────

interface PageLink {
  url: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  type: 'internal';
  searchKeywordCount: number;
  searchKeywords: string[];
}

interface BacklinkData {
  propertyUrl: string;
  domain: string;
  dateRange: { startDate: string; endDate: string };
  stats: {
    totalPages: number;
    totalClicks: number;
    totalImpressions: number;
    avgPosition: number;
    avgCtr: number;
    orphanPageCount: number;
  };
  internalPages: PageLink[];
  topPages: PageLink[];
  needsLinks: PageLink[];
  fetchedAt: string;
}

// ─── Shared UI primitives ────────────────────────────────────────────────────

function ScoreCircle({ score, label, size = 'md' }: { score: number; label: string; size?: 'sm' | 'md' | 'lg' }) {
  const getColor = (s: number) => {
    if (s >= 80) return 'text-green-500';
    if (s >= 65) return 'text-blue-500';
    if (s >= 45) return 'text-orange-500';
    return 'text-red-500';
  };
  const color = getColor(score);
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
            className={cn('transition-all duration-1000 ease-out', color)} />
        </svg>
        <span className={cn('font-bold', s.text, color)}>{score}</span>
      </div>
      <span className={cn('font-medium text-muted-foreground text-center', s.label)}>{label}</span>
    </div>
  );
}

function RiskBadge({ level }: { level: 'low' | 'medium' | 'high' }) {
  const map = {
    low: 'bg-green-500/15 text-green-600 border-green-500/30',
    medium: 'bg-orange-500/15 text-orange-600 border-orange-500/30',
    high: 'bg-red-500/15 text-red-600 border-red-500/30',
  };
  return <Badge className={cn(map[level], 'capitalize')}>{level} Risk</Badge>;
}

function ImpactBadge({ level }: { level: 'high' | 'medium' | 'low' }) {
  const map = {
    high: 'bg-red-500/15 text-red-600 border-red-500/30',
    medium: 'bg-orange-500/15 text-orange-600 border-orange-500/30',
    low: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
  };
  return <Badge variant="outline" className={cn(map[level], 'text-[10px] capitalize')}>{level} impact</Badge>;
}

function EffortBadge({ level }: { level: 'low' | 'medium' | 'high' }) {
  const map = {
    low: 'bg-green-500/15 text-green-600 border-green-500/30',
    medium: 'bg-orange-500/15 text-orange-600 border-orange-500/30',
    high: 'bg-purple-500/15 text-purple-600 border-purple-500/30',
  };
  return <Badge variant="outline" className={cn(map[level], 'text-[10px] capitalize')}>{level} effort</Badge>;
}

function DifficultyBadge({ level }: { level: 'easy' | 'medium' | 'hard' }) {
  const map = {
    easy: 'bg-green-500/15 text-green-600 border-green-500/30',
    medium: 'bg-orange-500/15 text-orange-600 border-orange-500/30',
    hard: 'bg-red-500/15 text-red-600 border-red-500/30',
  };
  return <Badge variant="outline" className={cn(map[level], 'text-[10px] capitalize')}>{level}</Badge>;
}

function StatusBanner({ status }: { status: 'excellent' | 'good' | 'needs-work' | 'critical' }) {
  const map = {
    excellent: { label: 'Excellent', className: 'bg-green-500/15 text-green-600 border-green-500/30' },
    good: { label: 'Good', className: 'bg-blue-500/15 text-blue-600 border-blue-500/30' },
    'needs-work': { label: 'Needs Work', className: 'bg-orange-500/15 text-orange-600 border-orange-500/30' },
    critical: { label: 'Critical', className: 'bg-red-500/15 text-red-600 border-red-500/30' },
  };
  const { label, className } = map[status];
  return <Badge className={cn(className, 'text-sm px-3 py-1')}>{label}</Badge>;
}

function SectionList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 mt-2">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
          <ChevronRight className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function StatCard({ icon: Icon, label, value, sub, accent, onClick }: {
  icon: any; label: string; value: string | number; sub?: string; accent?: string; onClick?: () => void;
}) {
  return (
    <Card className={cn('p-4', onClick && 'cursor-pointer hover:border-primary/40 transition-colors')} onClick={onClick}>
      <div className="flex items-start gap-3">
        <div className={cn('p-2 rounded-sm', accent || 'bg-gradient-subtle')}>
          <Icon className={cn('h-4 w-4', accent ? 'text-white' : 'text-primary')} />
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</p>
          <p className="text-xl font-bold mt-0.5">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          {onClick && <p className="text-[10px] text-primary font-medium mt-1">Click to view</p>}
        </div>
      </div>
    </Card>
  );
}

function LinkRow({ page }: { page: PageLink }) {
  const [showKeywords, setShowKeywords] = useState(false);
  return (
    <div className="border-b last:border-b-0">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-3 hover:bg-muted/30 transition-colors">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium truncate">{page.url}</span>
            <a href={page.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
              <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary" />
            </a>
          </div>
          {page.searchKeywordCount > 0 && (
            <button
              onClick={() => setShowKeywords(!showKeywords)}
              className="flex items-center gap-1 mt-1 text-xs text-primary hover:underline"
            >
              <Search className="h-3 w-3" />
              {page.searchKeywordCount} search keywords
              {showKeywords ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-xs">
          <div className="text-center">
            <p className="text-muted-foreground">Clicks</p>
            <p className="font-bold text-sm">{page.clicks.toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">Impr.</p>
            <p className="font-bold text-sm">{page.impressions.toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">CTR</p>
            <p className={cn('font-bold text-sm', page.ctr >= 5 ? 'text-green-600' : page.ctr < 1 ? 'text-red-500' : '')}>{page.ctr}%</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">Pos.</p>
            <p className={cn('font-bold text-sm', page.position <= 10 ? 'text-green-600' : page.position > 30 ? 'text-red-500' : '')}>{page.position}</p>
          </div>
        </div>
      </div>
      {showKeywords && page.searchKeywords.length > 0 && (
        <div className="px-3 pb-3">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 font-semibold">Search keywords</p>
          <div className="flex flex-wrap gap-1.5">
            {page.searchKeywords.map((q, i) => (
              <Badge key={i} variant="secondary" className="text-[10px] font-normal">{q}</Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Project Selection ────────────────────────────────────────────────────────

function ProjectSelectionView({ properties, onSelect }: {
  properties: GSCProperty[];
  onSelect: (property: GSCProperty) => void;
}) {
  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Backlink Audit</h1>
        <p className="text-muted-foreground mt-1">Select a property to run an AI-powered backlink and authority audit.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((prop) => (
          <Card key={prop.propertyUrl} className="cursor-pointer group" onClick={() => onSelect(prop)}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-sm bg-gradient-subtle shrink-0">
                    <Globe className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{prop.propertyUrl.replace(/^https?:\/\//, '')}</p>
                    <p className="text-xs text-muted-foreground capitalize mt-0.5">{prop.propertyType}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0 mt-1" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── Page list helper ─────────────────────────────────────────────────────────

function PageListContent({ pages, searchTerm, emptyIcon, emptyMessage }: {
  pages: PageLink[];
  searchTerm: string;
  emptyIcon?: React.ReactNode;
  emptyMessage: string;
}) {
  return (
    <div className="border-t">
      <div className="hidden sm:flex items-center gap-3 px-3 py-2 bg-muted/50 text-xs font-medium text-muted-foreground border-b">
        <div className="flex-1">Page URL</div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-center">Clicks</div>
          <div className="text-center">Impr.</div>
          <div className="text-center">CTR</div>
          <div className="text-center">Pos.</div>
        </div>
      </div>
      {pages.length > 0 ? (
        pages.map((page, i) => <LinkRow key={i} page={page} />)
      ) : (
        <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          {emptyIcon}
          {searchTerm ? 'No pages match your search.' : emptyMessage}
        </div>
      )}
    </div>
  );
}

// ─── AI Audit Display ─────────────────────────────────────────────────────────

function BacklinkAuditDisplay({ audit, analyzedAt, onReAnalyze, isAnalyzing }: {
  audit: AnalyzeBacklinksOutput;
  analyzedAt?: string | null;
  onReAnalyze: () => void;
  isAnalyzing: boolean;
}) {
  const sectionIconClass = 'h-4 w-4 text-primary shrink-0';

  return (
    <div className="space-y-5">
      {/* Health Score Banner */}
      <Card className="border-2 border-primary/20 bg-gradient-subtle overflow-hidden">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <ScoreCircle score={audit.healthScore} label="Authority Score" size="lg" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBanner status={audit.healthStatus} />
                <span className="text-xs text-muted-foreground">Backlink &amp; Authority Audit</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">{audit.healthSummary}</p>
              <p className="text-xs font-semibold text-primary border-l-2 border-primary pl-3 italic">
                &ldquo;{audit.overallVerdict}&rdquo;
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-2">
              <Button variant="outline" size="sm" onClick={onReAnalyze} disabled={isAnalyzing}>
                {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
                Re-analyze
              </Button>
              {analyzedAt && (
                <p className="text-[10px] text-muted-foreground">
                  Analyzed {new Date(analyzedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Risk Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-sm bg-gradient-subtle">
              <Shield className={sectionIconClass} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Toxic Risk</p>
              <div className="mt-0.5"><RiskBadge level={audit.toxicBacklinks.riskLevel} /></div>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-sm bg-gradient-subtle">
              <AlertTriangle className={sectionIconClass} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Spam Risk</p>
              <div className="mt-0.5"><RiskBadge level={audit.spamScoreAnalysis.spamRisk} /></div>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-sm bg-gradient-subtle">
              <Star className={sectionIconClass} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Link Magnets</p>
              <p className="text-xl font-bold mt-0.5">{audit.topAuthorityBacklinks.linkMagnets.length}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Accordion Sections */}
      <Accordion type="multiple" className="space-y-2">

        {/* 1. Backlink Overview */}
        <AccordionItem value="overview" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Link2 className={sectionIconClass} />
              Backlink Overview
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.backlinkOverview.assessment}</p>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Key Findings</p>
              <SectionList items={audit.backlinkOverview.keyFindings} />
            </div>
            <div className="bg-muted/40 rounded-md p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Internal Strength</p>
              <p className="text-sm text-muted-foreground">{audit.backlinkOverview.internalStrength}</p>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 2. Referring Domains */}
        <AccordionItem value="referring-domains" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Globe className={sectionIconClass} />
              Referring Domains Analysis
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.referringDomainsAnalysis.assessment}</p>
            <div className="bg-muted/40 rounded-md p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Diversity Insight</p>
              <p className="text-sm text-muted-foreground">{audit.referringDomainsAnalysis.diversityInsight}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recommendations</p>
              <SectionList items={audit.referringDomainsAnalysis.recommendations} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 3. Domain Authority */}
        <AccordionItem value="domain-authority" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <TrendingUp className={sectionIconClass} />
              Domain Authority Review
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-muted/40 rounded-md p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Current Status</p>
                <p className="text-sm text-muted-foreground">{audit.domainAuthorityReview.currentStatus}</p>
              </div>
              <div className="bg-muted/40 rounded-md p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Growth Potential</p>
                <p className="text-sm text-muted-foreground">{audit.domainAuthorityReview.growthPotential}</p>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recommendations</p>
              <SectionList items={audit.domainAuthorityReview.recommendations} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 4. Toxic Backlinks */}
        <AccordionItem value="toxic" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Shield className={sectionIconClass} />
              Toxic Backlink Detection
              <RiskBadge level={audit.toxicBacklinks.riskLevel} />
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.toxicBacklinks.assessment}</p>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Warning Signals to Monitor</p>
              <SectionList items={audit.toxicBacklinks.warningSignals} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Protective Actions</p>
              <SectionList items={audit.toxicBacklinks.actions} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 5. Spam Score */}
        <AccordionItem value="spam" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className={sectionIconClass} />
              Spam Score Analysis
              <RiskBadge level={audit.spamScoreAnalysis.spamRisk} />
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.spamScoreAnalysis.assessment}</p>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Protection Steps</p>
              <SectionList items={audit.spamScoreAnalysis.protectionSteps} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 6. Anchor Text */}
        <AccordionItem value="anchor-text" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FileText className={sectionIconClass} />
              Anchor Text Analysis
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.anchorTextAnalysis.assessment}</p>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Ideal Distribution</p>
              <div className="space-y-2">
                {audit.anchorTextAnalysis.idealDistribution.map((item, i) => (
                  <div key={i} className="flex items-start gap-3 p-2.5 rounded-md bg-muted/40">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{item.type}</span>
                        <Badge variant="secondary" className="text-[10px]">{item.targetPercentage}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recommendations</p>
              <SectionList items={audit.anchorTextAnalysis.recommendations} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 7. Follow Breakdown */}
        <AccordionItem value="follow" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ArrowUpRight className={sectionIconClass} />
              Dofollow vs Nofollow Breakdown
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.followBreakdown.assessment}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-muted/40 rounded-md p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Recommendation</p>
                <p className="text-sm text-muted-foreground">{audit.followBreakdown.recommendation}</p>
              </div>
              <div className="bg-muted/40 rounded-md p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Strategy</p>
                <p className="text-sm text-muted-foreground">{audit.followBreakdown.strategy}</p>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 8. Lost & Broken */}
        <AccordionItem value="lost" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Unlink className={sectionIconClass} />
              Lost &amp; Broken Backlinks
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.lostBrokenLinks.assessment}</p>
            {audit.lostBrokenLinks.pagesAtRisk.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Pages at Risk</p>
                <div className="space-y-1.5">
                  {audit.lostBrokenLinks.pagesAtRisk.map((url, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                      <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
                      <span className="text-xs font-mono truncate">{url}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recovery Actions</p>
              <SectionList items={audit.lostBrokenLinks.recoveryActions} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 9. Competitor Gap */}
        <AccordionItem value="competitor" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Target className={sectionIconClass} />
              Competitor Backlink Gap Opportunities
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.competitorGap.assessment}</p>
            <div className="space-y-3">
              {audit.competitorGap.opportunities.map((opp, i) => (
                <div key={i} className="border rounded-md p-3 space-y-1">
                  <p className="text-sm font-medium">{opp.opportunity}</p>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold">Target:</span> {opp.targetTypes}</p>
                  <p className="text-xs text-primary font-medium">{opp.action}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 10. Top Authority / Link Magnets */}
        <AccordionItem value="magnets" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Star className={sectionIconClass} />
              Top Authority Backlinks &amp; Link Magnets
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.topAuthorityBacklinks.assessment}</p>
            <div className="space-y-3">
              {audit.topAuthorityBacklinks.linkMagnets.map((lm, i) => (
                <div key={i} className="border rounded-md p-3 space-y-1.5 bg-muted/20">
                  <div className="flex items-center gap-2">
                    <Star className="h-3 w-3 text-amber-500" />
                    <span className="text-xs font-mono font-medium truncate">{lm.url}</span>
                  </div>
                  <p className="text-xs text-muted-foreground pl-5"><span className="font-semibold text-foreground">Why:</span> {lm.reason}</p>
                  <p className="text-xs text-primary pl-5"><span className="font-semibold">Strategy:</span> {lm.strategy}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 11. Low-Quality Warnings */}
        <AccordionItem value="low-quality" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className={sectionIconClass} />
              Low-Quality Link Warnings
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.lowQualityWarnings.assessment}</p>
            <div className="space-y-3">
              {audit.lowQualityWarnings.warnings.map((w, i) => (
                <div key={i} className="border border-orange-500/20 bg-orange-500/5 rounded-md p-3 space-y-1">
                  <p className="text-sm font-medium">{w.warning}</p>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold">Risk:</span> {w.risk}</p>
                  <p className="text-xs text-primary font-medium">{w.action}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 12. GEO & AI Opportunities */}
        <AccordionItem value="geo" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <BrainCircuit className={sectionIconClass} />
              GEO &amp; AI Search Authority Opportunities
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.geoAiOpportunities.assessment}</p>
            <div className="space-y-3">
              {audit.geoAiOpportunities.opportunities.map((opp, i) => (
                <div key={i} className="border border-primary/20 bg-primary/5 rounded-md p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <Bot className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-semibold text-primary">{opp.channel}</span>
                  </div>
                  <p className="text-sm">{opp.opportunity}</p>
                  <p className="text-xs text-muted-foreground">{opp.action}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 13. Internal Linking */}
        <AccordionItem value="internal" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Network className={sectionIconClass} />
              Internal Linking Recommendations
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">{audit.internalLinkingRecommendations.assessment}</p>
            <div className="bg-muted/40 rounded-md p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Orphan Page Strategy</p>
              <p className="text-sm text-muted-foreground">{audit.internalLinkingRecommendations.orphanStrategy}</p>
            </div>
            {audit.internalLinkingRecommendations.linkingPairs.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recommended Link Pairs</p>
                <div className="space-y-2">
                  {audit.internalLinkingRecommendations.linkingPairs.map((pair, i) => (
                    <div key={i} className="border rounded-md p-2.5 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-[10px] truncate max-w-[45%]">{pair.fromPage}</span>
                        <ArrowUpRight className="h-3 w-3 text-primary" />
                        <span className="font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[10px] truncate max-w-[45%]">{pair.toPage}</span>
                      </div>
                      <p className="text-muted-foreground pl-0.5">{pair.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Priority Actions</p>
              <SectionList items={audit.internalLinkingRecommendations.priorityActions} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 14. Link Building Opportunities */}
        <AccordionItem value="link-building" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Rocket className={sectionIconClass} />
              Link Building Opportunities
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <div className="space-y-3">
              {audit.linkBuildingOpportunities.map((opp, i) => (
                <div key={i} className="border rounded-md p-3 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold">{opp.type}</p>
                    <ImpactBadge level={opp.impact} />
                    <DifficultyBadge level={opp.difficulty} />
                  </div>
                  <p className="text-sm text-muted-foreground">{opp.description}</p>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold">Target:</span> {opp.targetAudience}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 15. Outreach Suggestions */}
        <AccordionItem value="outreach" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquare className={sectionIconClass} />
              Outreach Suggestions
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-4 space-y-3">
            <div className="space-y-3">
              {audit.outreachSuggestions.map((s, i) => (
                <div key={i} className="border rounded-md p-3 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 text-primary" />
                    <p className="text-sm font-semibold">{s.campaignType}</p>
                  </div>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold">Target:</span> {s.target}</p>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold">Pitch:</span> {s.pitchAngle}</p>
                  <p className="text-xs text-primary font-medium">{s.expectedOutcome}</p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

      </Accordion>

      {/* Priority Fixes */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" />
            Priority Fixes — Ranked by Impact
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {audit.priorityFixes.map((fix, i) => (
              <div key={i} className="p-4 space-y-2">
                <div className="flex items-start gap-3">
                  <div className={cn(
                    'flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold shrink-0 mt-0.5',
                    fix.impact === 'high' ? 'bg-red-500/15 text-red-600' :
                    fix.impact === 'medium' ? 'bg-orange-500/15 text-orange-600' :
                    'bg-blue-500/15 text-blue-600'
                  )}>
                    {fix.priority}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">{fix.title}</p>
                      <ImpactBadge level={fix.impact} />
                      <EffortBadge level={fix.effort} />
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{fix.description}</p>
                    <div className="mt-2 space-y-1">
                      {fix.steps.map((step, j) => (
                        <div key={j} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <span className="bg-muted rounded px-1.5 py-0.5 font-mono font-medium shrink-0">{j + 1}</span>
                          {step}
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-primary font-medium mt-2">Timeframe: {fix.timeframe}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Growth Recommendations */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Actionable Growth Recommendations</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {audit.growthRecommendations.map((rec, i) => (
            <Card key={i} className="p-4 border-primary/10 hover:border-primary/30 transition-colors">
              <div className="space-y-1.5">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold">{rec.title}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed pl-6">{rec.description}</p>
                <div className="pl-6 space-y-0.5">
                  <p className="text-[10px] text-green-600 font-medium">Outcome: {rec.expectedOutcome}</p>
                  <p className="text-[10px] text-muted-foreground">Timeline: {rec.timeline}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Results View ────────────────────────────────────────────────────────

function BacklinkResultsView({ property, data, isLoading, onFetch, onBack }: {
  property: GSCProperty;
  data: BacklinkData | null;
  isLoading: boolean;
  onFetch: () => void;
  onBack: () => void;
}) {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showOrphanPages, setShowOrphanPages] = useState(false);
  const [auditResult, setAuditResult] = useState<AnalyzeBacklinksOutput | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeView, setActiveView] = useState<'audit' | 'pages'>('audit');

  useEffect(() => {
    if (!currentUser || !property) return;
    let cancelled = false;
    getBacklinkAudit(currentUser.uid, property.propertyUrl).then((cached) => {
      if (cancelled || !cached || !cached.auditResult) return;
      setAuditResult(cached.auditResult);
      setAnalyzedAt(cached.analyzedAt);
    });
    return () => { cancelled = true; };
  }, [currentUser, property]);

  const handleAnalyze = useCallback(async () => {
    if (!currentUser || !data) return;
    setIsAnalyzing(true);

    try {
      const result = await analyzeBacklinks({
        domain: data.domain,
        propertyUrl: data.propertyUrl,
        dateRange: data.dateRange,
        stats: data.stats,
        topPages: data.topPages.slice(0, 15).map(p => ({
          url: p.url,
          clicks: p.clicks,
          impressions: p.impressions,
          ctr: p.ctr,
          position: p.position,
          searchKeywords: p.searchKeywords,
        })),
        needsLinks: data.needsLinks.slice(0, 15).map(p => ({
          url: p.url,
          clicks: p.clicks,
          impressions: p.impressions,
          ctr: p.ctr,
          position: p.position,
        })),
      });

      setAuditResult(result);
      const now = new Date().toISOString();
      setAnalyzedAt(now);
      setActiveView('audit');

      await saveBacklinkAudit(currentUser.uid, property.propertyUrl, result);

      toast({ title: 'Audit Complete', description: `Authority score: ${result.healthScore}/100 — ${result.healthStatus}` });
    } catch (error: any) {
      toast({ title: 'Audit Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsAnalyzing(false);
    }
  }, [currentUser, data, property, toast]);

  const getFilteredPages = () => {
    if (!data) return [];
    let pages: PageLink[] = [];
    switch (activeTab) {
      case 'top': pages = data.topPages; break;
      case 'needs-links': pages = data.needsLinks; break;
      default: pages = data.internalPages;
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      pages = pages.filter(p =>
        p.url.toLowerCase().includes(term) ||
        p.searchKeywords.some(q => q.toLowerCase().includes(term))
      );
    }
    return pages;
  };

  const filteredPages = getFilteredPages();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="h-8 w-8">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight truncate">{property.propertyUrl.replace(/^https?:\/\//, '')}</h1>
          <p className="text-xs text-muted-foreground">Backlink &amp; Authority Audit</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onFetch} disabled={isLoading}>
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
            {data ? 'Refresh' : 'Fetch Data'}
          </Button>
          {data && (
            <Button size="sm" onClick={handleAnalyze} disabled={isAnalyzing || isLoading}>
              {isAnalyzing
                ? <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />Analyzing...</>
                : <><Sparkles className="h-3.5 w-3.5 mr-1.5" />{auditResult ? 'Re-analyze' : 'Run AI Audit'}</>
              }
            </Button>
          )}
        </div>
      </div>

      {/* Date Range Banner */}
      {data && (
        <Card className="p-3 bg-gradient-subtle border-primary/20">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-sm">
              <CalendarDays className="h-4 w-4 text-primary" />
              <span className="font-semibold">Date Range:</span>
              <span>{data.dateRange.startDate}</span>
              <span className="text-muted-foreground">to</span>
              <span>{data.dateRange.endDate}</span>
            </div>
            <span className="text-xs text-muted-foreground">
              Last fetched: {new Date(data.fetchedAt).toLocaleString()}
            </span>
          </div>
        </Card>
      )}

      {/* Loading state */}
      {isLoading && !data && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Fetching data from Google Search Console...</p>
            <p className="text-xs text-muted-foreground">Analyzing pages and search performance metrics.</p>
          </div>
        </Card>
      )}

      {/* No data state */}
      {!data && !isLoading && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="p-3 rounded-sm bg-gradient-subtle">
              <Activity className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Ready to Audit</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                Fetch your Google Search Console data first. Then run the AI audit to get your full backlink and authority analysis.
              </p>
            </div>
            <Button onClick={onFetch}>
              <Search className="h-4 w-4 mr-2" />
              Fetch GSC Data
            </Button>
          </div>
        </Card>
      )}

      {/* Results */}
      {data && (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <StatCard icon={FileText} label="Total Pages" value={data.stats.totalPages} />
            <StatCard icon={MousePointerClick} label="Total Clicks" value={data.stats.totalClicks.toLocaleString()} />
            <StatCard icon={TrendingUp} label="Avg. Position" value={data.stats.avgPosition} />
            <StatCard icon={Search} label="Avg. CTR" value={`${data.stats.avgCtr}%`} />
            <StatCard
              icon={Unlink}
              label="Orphan Pages"
              value={data.stats.orphanPageCount}
              accent={data.stats.orphanPageCount > 0 ? 'bg-amber-500' : 'bg-green-500'}
              onClick={data.stats.orphanPageCount > 0 ? () => setShowOrphanPages(!showOrphanPages) : undefined}
            />
          </div>

          {/* Orphan pages list */}
          {showOrphanPages && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Unlink className="h-4 w-4 text-amber-500" />
                    Pages With No Search Keywords ({data.internalPages.filter(p => p.searchKeywordCount === 0).length})
                  </CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowOrphanPages(false)}>Hide</Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="border-t divide-y">
                  {data.internalPages.filter(p => p.searchKeywordCount === 0).map((page, i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-3 hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <Unlink className="h-3 w-3 text-amber-500 shrink-0" />
                        <span className="text-sm truncate">{page.url}</span>
                        <a href={page.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                          <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary" />
                        </a>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 text-xs">
                        <div className="text-center"><p className="font-bold text-sm">{page.clicks.toLocaleString()}</p></div>
                        <div className="text-center"><p className="font-bold text-sm">{page.impressions.toLocaleString()}</p></div>
                        <div className="text-center"><p className={cn('font-bold text-sm', page.ctr < 1 ? 'text-red-500' : '')}>{page.ctr}%</p></div>
                        <div className="text-center"><p className={cn('font-bold text-sm', page.position > 30 ? 'text-red-500' : '')}>{page.position}</p></div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Analyzing state */}
          {isAnalyzing && (
            <Card className="p-8 border-primary/30">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="relative">
                  <BrainCircuit className="h-10 w-10 text-primary animate-pulse" />
                </div>
                <div>
                  <p className="font-semibold">Running AI Backlink Audit...</p>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                    Blazly SEO AI is analyzing your authority signals, link profile, and growth opportunities.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* No audit yet prompt */}
          {!auditResult && !isAnalyzing && (
            <Card className="p-6 border-dashed border-primary/30">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="p-3 rounded-sm bg-gradient-subtle shrink-0">
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="font-semibold">Run Your AI Backlink Audit</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Get a full authority analysis — backlink health score, toxic link detection, GEO opportunities, internal linking strategy, and a ranked fix list.
                  </p>
                </div>
                <Button onClick={handleAnalyze} disabled={isAnalyzing} className="shrink-0">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Audit
                </Button>
              </div>
            </Card>
          )}

          {/* Audit results */}
          {auditResult && !isAnalyzing && (
            <>
              {/* View toggle */}
              <div className="flex items-center gap-2 border-b pb-3">
                <Button
                  variant={activeView === 'audit' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveView('audit')}
                  className="text-xs"
                >
                  <BarChart3 className="h-3.5 w-3.5 mr-1.5" />
                  AI Audit Report
                </Button>
                <Button
                  variant={activeView === 'pages' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveView('pages')}
                  className="text-xs"
                >
                  <Link2 className="h-3.5 w-3.5 mr-1.5" />
                  Page Performance
                </Button>
              </div>

              {activeView === 'audit' && (
                <BacklinkAuditDisplay
                  audit={auditResult}
                  analyzedAt={analyzedAt}
                  onReAnalyze={handleAnalyze}
                  isAnalyzing={isAnalyzing}
                />
              )}
            </>
          )}

          {/* Page performance view */}
          {(!auditResult || activeView === 'pages') && !isAnalyzing && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-primary" />
                    Internal Pages &amp; Search Performance
                  </CardTitle>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search URLs or keywords..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8 h-8 text-xs"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <div className="px-4">
                    <TabsList className="w-full sm:w-auto">
                      <TabsTrigger value="all" className="text-xs">All Pages ({data.internalPages.length})</TabsTrigger>
                      <TabsTrigger value="top" className="text-xs">
                        <ArrowUpRight className="h-3 w-3 mr-1" />Top ({data.topPages.length})
                      </TabsTrigger>
                      <TabsTrigger value="needs-links" className="text-xs">
                        <ArrowDownRight className="h-3 w-3 mr-1" />Needs Attention ({data.needsLinks.length})
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <TabsContent value="all" className="mt-0">
                    <PageListContent pages={filteredPages} searchTerm={searchTerm} emptyMessage="No pages found." />
                  </TabsContent>
                  <TabsContent value="top" className="mt-0">
                    <PageListContent pages={filteredPages} searchTerm={searchTerm} emptyMessage="No top performing pages found." />
                  </TabsContent>
                  <TabsContent value="needs-links" className="mt-0">
                    <div className="border-t">
                      <div className="px-4 py-3 bg-amber-50 border-b">
                        <p className="text-xs text-amber-700 flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          These pages have impressions but zero clicks — they need better titles, descriptions, or more internal links.
                        </p>
                      </div>
                      <PageListContent
                        pages={filteredPages}
                        searchTerm={searchTerm}
                        emptyIcon={<CheckCircle2 className="h-6 w-6 text-green-500" />}
                        emptyMessage="All your pages are getting clicks."
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BacklinkAuditPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [selectedProperty, setSelectedProperty] = useState<GSCProperty | null>(null);
  const [backlinkData, setBacklinkData] = useState<BacklinkData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { data: gscConnection, isLoading: isLoadingGsc } = useQuery<GSCConnection | null>({
    queryKey: ['gscConnection', currentUser?.uid],
    queryFn: () => getGSCConnection(currentUser!.uid),
    enabled: !!currentUser,
  });

  useEffect(() => {
    if (!selectedProperty || !currentUser) return;
    let cancelled = false;
    getBacklinkResult(currentUser.uid, selectedProperty.propertyUrl).then((cached) => {
      if (cancelled || !cached || !cached.backlinkData) return;
      setBacklinkData(cached.backlinkData);
    });
    return () => { cancelled = true; };
  }, [selectedProperty, currentUser]);

  const handleFetch = useCallback(async () => {
    if (!currentUser || !selectedProperty) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/gsc/backlinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.uid, propertyUrl: selectedProperty.propertyUrl }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to fetch data');
      }
      const result: BacklinkData = await res.json();
      setBacklinkData(result);
      await saveBacklinkResult(currentUser.uid, selectedProperty.propertyUrl, result);
      toast({ title: 'Data Fetched', description: `Found ${result.stats.totalPages} pages.` });
    } catch (error: any) {
      toast({ title: 'Fetch Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, selectedProperty, toast]);

  const handleBack = () => {
    setSelectedProperty(null);
    setBacklinkData(null);
  };

  if (isLoadingGsc) {
    return (
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  if (!gscConnection || !gscConnection.properties || gscConnection.properties.length === 0) {
    return (
      <div className="p-4 sm:p-6 max-w-5xl mx-auto">
        <Card className="p-12">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="p-3 rounded-sm bg-gradient-subtle">
              <Globe className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Connect Google Search Console</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                To run a backlink audit, connect your Google Search Console account first.
              </p>
            </div>
            <Button asChild>
              <Link href="/dashboard/integrations">Go to Integrations</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!selectedProperty) {
    return <ProjectSelectionView properties={gscConnection.properties} onSelect={setSelectedProperty} />;
  }

  return (
    <BacklinkResultsView
      property={selectedProperty}
      data={backlinkData}
      isLoading={isLoading}
      onFetch={handleFetch}
      onBack={handleBack}
    />
  );
}
