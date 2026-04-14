'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getGSCConnection, saveSeoAuditResult, getSeoAuditResult } from '@/lib/firebase/firestoreService';
import type { GSCConnection, GSCProperty } from '@/types/gsc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Globe, ExternalLink, Loader2, AlertTriangle, CheckCircle2,
  ChevronRight, ArrowLeft, Search, Shield, FileWarning,
  Sparkles, AlertCircle, Info, Lightbulb,
  Clock, TrendingUp, MonitorSmartphone, FileText, MapPin,
  RefreshCw, Code,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface AuditIssue {
  id: string;
  category: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  description: string;
  affectedUrls: Array<Record<string, any>>;
}

interface IssueFix {
  issueId: string;
  priority: string;
  title: string;
  explanation: string;
  steps: string[];
  codeExample?: string;
  estimatedImpact: string;
}

interface AuditData {
  propertyUrl: string;
  auditDate: string;
  stats: {
    totalPages: number;
    totalClicks: number;
    totalImpressions: number;
    avgPosition: number;
    avgCtr: number;
    sitemaps?: Array<{
      path: string;
      lastSubmitted: string;
      errors: number;
      warnings: number;
    }>;
    deviceBreakdown?: Array<{
      device: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }>;
  };
  issues: AuditIssue[];
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
}

// --- Shared UI ---

function SeverityIcon({ severity }: { severity: string }) {
  if (severity === 'error') return <AlertCircle className="h-4 w-4 text-red-500" />;
  if (severity === 'warning') return <AlertTriangle className="h-4 w-4 text-amber-500" />;
  return <Info className="h-4 w-4 text-blue-500" />;
}

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    error: { label: 'Error', cls: 'bg-red-100 text-red-700 border-red-200' },
    warning: { label: 'Warning', cls: 'bg-amber-100 text-amber-700 border-amber-200' },
    info: { label: 'Info', cls: 'bg-blue-100 text-blue-700 border-blue-200' },
    critical: { label: 'Critical', cls: 'bg-red-100 text-red-700 border-red-200' },
    high: { label: 'High', cls: 'bg-orange-100 text-orange-700 border-orange-200' },
    medium: { label: 'Medium', cls: 'bg-amber-100 text-amber-700 border-amber-200' },
    low: { label: 'Low', cls: 'bg-green-100 text-green-700 border-green-200' },
  };
  const item = map[severity] || map.info;
  return <Badge variant="outline" className={cn('text-[10px] font-bold uppercase tracking-wider', item.cls)}>{item.label}</Badge>;
}

function StatCard({ icon: Icon, label, value, sub }: { icon: any; label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-sm bg-gradient-subtle">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</p>
          <p className="text-xl font-bold mt-0.5">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </div>
    </Card>
  );
}

// --- Issue Card with per-issue AI ---

function IssueCard({ issue, stats, propertyUrl, cachedFix, onFixLoaded }: {
  issue: AuditIssue;
  stats: AuditData['stats'];
  propertyUrl: string;
  cachedFix: IssueFix | null;
  onFixLoaded: (issueId: string, fix: IssueFix) => void;
}) {
  const [fix, setFix] = useState<IssueFix | null>(cachedFix);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (cachedFix) setFix(cachedFix);
  }, [cachedFix]);

  const handleGetFix = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/gsc/audit-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyUrl, stats, issue }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'AI analysis failed');
      }

      const data = await res.json();
      if (data.fix) {
        setFix(data.fix);
        onFixLoaded(issue.id, data.fix);
      }
    } catch (error: any) {
      toast({ title: 'AI Analysis Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      {/* Issue Header */}
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <SeverityIcon severity={issue.severity} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold">{issue.title}</span>
            <SeverityBadge severity={issue.severity} />
            <Badge variant="secondary" className="text-[10px]">{issue.category}</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{issue.description}</p>
        </div>
        <ChevronRight className={cn('h-4 w-4 text-muted-foreground shrink-0 transition-transform mt-1', isExpanded && 'rotate-90')} />
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="border-t px-4 pb-4 space-y-4">
          {/* Affected URLs */}
          {issue.affectedUrls.length > 0 && (
            <div className="pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Affected URLs</p>
              <div className="space-y-1">
                {issue.affectedUrls.slice(0, 10).map((u, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-xs p-2 rounded-sm bg-muted/50 border">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                      <span className="truncate font-mono">{u.url || 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap pl-5 sm:pl-0">
                      {u.position && <span className="text-muted-foreground shrink-0">Pos: {u.position}</span>}
                      {u.ctr !== undefined && <span className="text-muted-foreground shrink-0">CTR: {u.ctr}%</span>}
                      {u.impressions && <span className="text-muted-foreground shrink-0">Imp: {u.impressions}</span>}
                      {u.errors && <span className="text-red-500 shrink-0">Errors: {u.errors}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Fix Section */}
          {!fix ? (
            <div className="pt-2">
              <Button size="sm" onClick={handleGetFix} disabled={isLoading} className="w-full sm:w-auto">
                {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
                Get AI Recommendation
              </Button>
            </div>
          ) : (
            <div className="pt-2 space-y-3 border-t">
              <div className="flex items-center gap-2 pt-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold">AI Recommendation</span>
                <SeverityBadge severity={fix.priority} />
              </div>

              <p className="text-sm text-muted-foreground">{fix.explanation}</p>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Steps to Fix</p>
                <ol className="space-y-1.5">
                  {fix.steps.map((step, si) => (
                    <li key={si} className="flex items-start gap-2 text-sm">
                      <span className="flex items-center justify-center h-5 w-5 rounded-sm bg-primary text-white text-[10px] font-bold shrink-0 mt-0.5">
                        {si + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              {fix.codeExample && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                    <Code className="h-3 w-3" /> Code Example
                  </p>
                  <pre className="p-3 rounded-sm bg-foreground text-background text-xs overflow-x-auto font-code">
                    <code>{fix.codeExample}</code>
                  </pre>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs p-2 rounded-sm bg-green-50 border border-green-200 text-green-700">
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="font-semibold">Expected Impact:</span> {fix.estimatedImpact}
              </div>

              <Button size="sm" variant="outline" onClick={handleGetFix} disabled={isLoading}>
                {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
                Regenerate
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// --- Project Selection View ---

function ProjectSelectionView({ properties, onSelect }: {
  properties: GSCProperty[];
  onSelect: (property: GSCProperty) => void;
}) {
  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">SEO Audit</h1>
        <p className="text-muted-foreground mt-1">Select a project to run a technical SEO audit.</p>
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

// --- Audit Results View ---

function AuditResultsView({ property, auditData, isAuditing, cachedFixes, onRunAudit, onFixLoaded, onBack }: {
  property: GSCProperty;
  auditData: AuditData | null;
  isAuditing: boolean;
  cachedFixes: Record<string, IssueFix>;
  onRunAudit: () => void;
  onFixLoaded: (issueId: string, fix: IssueFix) => void;
  onBack: () => void;
}) {
  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="h-8 w-8">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight truncate">{property.propertyUrl.replace(/^https?:\/\//, '')}</h1>
          <p className="text-xs text-muted-foreground">SEO Audit</p>
        </div>
        <Button variant="outline" size="sm" onClick={onRunAudit} disabled={isAuditing}>
          {isAuditing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
          {auditData ? 'Re-run Audit' : 'Run Audit'}
        </Button>
      </div>

      {/* Loading state */}
      {isAuditing && !auditData && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Running SEO audit...</p>
            <p className="text-xs text-muted-foreground">Analyzing indexing, sitemaps, mobile usability, and performance data.</p>
          </div>
        </Card>
      )}

      {/* No data yet */}
      {!auditData && !isAuditing && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="p-3 rounded-sm bg-gradient-subtle">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Ready to Audit</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                Click &quot;Run Audit&quot; to analyze your site for technical SEO issues using Google Search Console data.
              </p>
            </div>
            <Button onClick={onRunAudit}>
              <Search className="h-4 w-4 mr-2" />
              Run SEO Audit
            </Button>
          </div>
        </Card>
      )}

      {/* Audit Results */}
      {auditData && (
        <>
          {/* Stats Overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard icon={FileText} label="Pages Indexed" value={auditData.stats.totalPages} />
            <StatCard icon={TrendingUp} label="Total Clicks" value={auditData.stats.totalClicks.toLocaleString()} sub="Last 28 days" />
            <StatCard icon={Search} label="Avg. Position" value={auditData.stats.avgPosition} />
            <StatCard icon={MapPin} label="Avg. CTR" value={`${auditData.stats.avgCtr}%`} />
          </div>

          {/* Issues Summary Bar */}
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap text-xs sm:text-sm">
            <span className="text-sm font-semibold">{auditData.totalIssues} Technical Issues Found</span>
            {auditData.errorCount > 0 && (
              <div className="flex items-center gap-1.5 text-red-600">
                <AlertCircle className="h-3.5 w-3.5" />
                <span className="text-xs font-semibold">{auditData.errorCount} Errors</span>
              </div>
            )}
            {auditData.warningCount > 0 && (
              <div className="flex items-center gap-1.5 text-amber-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="text-xs font-semibold">{auditData.warningCount} Warnings</span>
              </div>
            )}
            {auditData.infoCount > 0 && (
              <div className="flex items-center gap-1.5 text-blue-600">
                <Info className="h-3.5 w-3.5" />
                <span className="text-xs font-semibold">{auditData.infoCount} Info</span>
              </div>
            )}
            <span className="text-xs text-muted-foreground ml-auto">
              Audited: {new Date(auditData.auditDate).toLocaleDateString()} {new Date(auditData.auditDate).toLocaleTimeString()}
            </span>
          </div>

          {/* Device Breakdown */}
          {auditData.stats.deviceBreakdown && auditData.stats.deviceBreakdown.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MonitorSmartphone className="h-4 w-4 text-primary" />
                  Device Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {auditData.stats.deviceBreakdown.map((d) => (
                    <div key={d.device} className="p-3 rounded-sm bg-muted/50 border">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{d.device}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        <div><span className="text-muted-foreground">Clicks:</span> <span className="font-semibold">{d.clicks.toLocaleString()}</span></div>
                        <div><span className="text-muted-foreground">CTR:</span> <span className="font-semibold">{d.ctr}%</span></div>
                        <div><span className="text-muted-foreground">Impressions:</span> <span className="font-semibold">{d.impressions.toLocaleString()}</span></div>
                        <div><span className="text-muted-foreground">Avg Pos:</span> <span className="font-semibold">{d.position}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Issues List - Each with its own AI button */}
          {auditData.issues.length > 0 ? (
            <div className="space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-primary" />
                Technical Issues
              </h2>
              {auditData.issues.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  stats={auditData.stats}
                  propertyUrl={auditData.propertyUrl}
                  cachedFix={cachedFixes[issue.id] || null}
                  onFixLoaded={onFixLoaded}
                />
              ))}
            </div>
          ) : (
            <Card className="p-8">
              <div className="flex flex-col items-center gap-3 text-center">
                <CheckCircle2 className="h-8 w-8 text-green-500" />
                <p className="font-semibold">No technical issues detected</p>
                <p className="text-sm text-muted-foreground">Your site appears to be in good shape based on the available GSC data.</p>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// --- Main Page ---

export default function SeoAuditPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [selectedProperty, setSelectedProperty] = useState<GSCProperty | null>(null);
  const [auditData, setAuditData] = useState<AuditData | null>(null);
  const [cachedFixes, setCachedFixes] = useState<Record<string, IssueFix>>({});
  const [isAuditing, setIsAuditing] = useState(false);

  const { data: gscConnection, isLoading: isLoadingGsc } = useQuery<GSCConnection | null>({
    queryKey: ['gscConnection', currentUser?.uid],
    queryFn: () => getGSCConnection(currentUser!.uid),
    enabled: !!currentUser,
  });

  useEffect(() => {
    if (!selectedProperty || !currentUser) return;
    let cancelled = false;

    getSeoAuditResult(currentUser.uid, selectedProperty.propertyUrl).then((cached) => {
      if (cancelled || !cached) return;
      if (cached.auditData) setAuditData(cached.auditData);
      if (cached.aiAnalysis?.fixes) {
        const fixMap: Record<string, IssueFix> = {};
        cached.aiAnalysis.fixes.forEach((f: IssueFix) => { fixMap[f.issueId] = f; });
        setCachedFixes(fixMap);
      }
    });

    return () => { cancelled = true; };
  }, [selectedProperty, currentUser]);

  const handleFixLoaded = useCallback(async (issueId: string, fix: IssueFix) => {
    setCachedFixes(prev => {
      const updated = { ...prev, [issueId]: fix };

      if (currentUser && selectedProperty && auditData) {
        const allFixes = Object.values(updated);
        saveSeoAuditResult(currentUser.uid, selectedProperty.propertyUrl, auditData, { fixes: allFixes });
      }

      return updated;
    });
  }, [currentUser, selectedProperty, auditData]);

  const handleRunAudit = useCallback(async () => {
    if (!currentUser || !selectedProperty) return;
    setIsAuditing(true);
    setAuditData(null);
    setCachedFixes({});

    try {
      const res = await fetch('/api/gsc/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.uid,
          propertyUrl: selectedProperty.propertyUrl,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Audit failed');
      }

      const data: AuditData = await res.json();
      setAuditData(data);

      await saveSeoAuditResult(currentUser.uid, selectedProperty.propertyUrl, data, null);

      toast({ title: 'Audit Complete', description: `Found ${data.totalIssues} technical issues.` });
    } catch (error: any) {
      toast({ title: 'Audit Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsAuditing(false);
    }
  }, [currentUser, selectedProperty, toast]);

  const handleBack = () => {
    setSelectedProperty(null);
    setAuditData(null);
    setCachedFixes({});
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
                To run an SEO audit, connect your Google Search Console account first.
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
    <AuditResultsView
      property={selectedProperty}
      auditData={auditData}
      isAuditing={isAuditing}
      cachedFixes={cachedFixes}
      onRunAudit={handleRunAudit}
      onFixLoaded={handleFixLoaded}
      onBack={handleBack}
    />
  );
}
