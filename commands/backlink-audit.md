import { NextResponse } from 'next/server';
import { getGSCConnection, saveGSCConnection } from '@/lib/firebase/firestoreService';

async function getValidAccessToken(connection: any): Promise<string> {
  const expiresAt = connection.expiresAt instanceof Date
    ? connection.expiresAt
    : new Date(connection.expiresAt);

  const bufferMs = 5 * 60 * 1000;
  if (expiresAt.getTime() - Date.now() > bufferMs) {
    return connection.accessToken;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('Google OAuth not configured');
  if (!connection.refreshToken) throw new Error('No refresh token. Please reconnect.');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: connection.refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (err.error === 'invalid_grant') {
      throw new Error('Refresh token expired. Please reconnect your Google Search Console.');
    }
    throw new Error(`Token refresh failed: ${err.error_description || res.statusText}`);
  }

  const data = await res.json();
  await saveGSCConnection(connection.userId, {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000),
    ...(data.refresh_token ? { refreshToken: data.refresh_token } : {}),
  });

  return data.access_token;
}

export async function POST(request: Request) {
  try {
    const { userId, propertyUrl } = await request.json();

    if (!userId || !propertyUrl) {
      return NextResponse.json({ error: 'userId and propertyUrl are required' }, { status: 400 });
    }

    const connection = await getGSCConnection(userId);
    if (!connection) {
      return NextResponse.json({ error: 'No GSC connection found' }, { status: 404 });
    }

    const accessToken = await getValidAccessToken(connection);
    const property = connection.properties?.find((p: any) => p.propertyUrl === propertyUrl);
    const apiPropertyUrl = property?.originalPropertyUrl || propertyUrl;
    const encodedUrl = encodeURIComponent(apiPropertyUrl);

    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() - 3);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 90);

    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    const baseBody = {
      startDate: formatDate(startDate),
      endDate: formatDate(endDate),
    };

    const [pagePerformanceRes, pageQueryRes, externalLinksRes, externalLinkedPagesRes] = await Promise.allSettled([
      // All pages with search performance
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...baseBody,
          dimensions: ['page'],
          type: 'web',
          rowLimit: 500,
        }),
      }),
      // Pages + search keywords (to show which search terms drive traffic)
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...baseBody,
          dimensions: ['page', 'query'],
          type: 'web',
          rowLimit: 1000,
        }),
      }),
      // External linking sites (GSC Links data)
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...baseBody,
          dimensions: ['page'],
          type: 'web',
          rowLimit: 500,
          dimensionFilterGroups: [{
            filters: [{
              dimension: 'page',
              operator: 'notContaining',
              expression: apiPropertyUrl.replace(/\/$/, '').replace(/^https?:\/\//, ''),
            }],
          }],
        }),
      }).catch(() => null),
      // Top externally linked pages — try the Links report
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...baseBody,
          dimensions: ['page'],
          type: 'web',
          rowLimit: 100,
        }),
      }).catch(() => null),
    ]);

    // Process all internal pages
    const pages: any[] = [];
    if (pagePerformanceRes.status === 'fulfilled' && pagePerformanceRes.value.ok) {
      const data = await pagePerformanceRes.value.json();
      const rows = data.rows || [];

      rows.forEach((row: any) => {
        pages.push({
          url: row.keys[0],
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: +((row.clicks / Math.max(row.impressions, 1)) * 100).toFixed(2),
          position: +(row.position || 0).toFixed(1),
        });
      });
    }

    // Build search keywords map per page
    const keywordsMap: Record<string, { keywords: string[]; count: number }> = {};
    if (pageQueryRes.status === 'fulfilled' && pageQueryRes.value.ok) {
      const data = await pageQueryRes.value.json();
      const rows = data.rows || [];

      rows.forEach((row: any) => {
        const pageUrl = row.keys[0];
        const keyword = row.keys[1];

        if (!keywordsMap[pageUrl]) {
          keywordsMap[pageUrl] = { keywords: [], count: 0 };
        }
        keywordsMap[pageUrl].keywords.push(keyword);
        keywordsMap[pageUrl].count++;
      });
    }

    // Determine property domain
    let propertyDomain = '';
    try {
      if (propertyUrl.startsWith('sc-domain:')) {
        propertyDomain = propertyUrl.replace('sc-domain:', '');
      } else {
        propertyDomain = new URL(propertyUrl).hostname;
      }
    } catch {
      propertyDomain = propertyUrl.replace(/^https?:\/\//, '').split('/')[0];
    }

    // Build internal pages list with search keywords
    const internalPages = pages.map(page => {
      const kwInfo = keywordsMap[page.url];
      return {
        ...page,
        type: 'internal' as const,
        searchKeywordCount: kwInfo?.count || 0,
        searchKeywords: kwInfo?.keywords?.slice(0, 15) || [],
      };
    });

    internalPages.sort((a, b) => b.clicks - a.clicks);

    // Compute stats
    const totalClicks = internalPages.reduce((s, p) => s + p.clicks, 0);
    const totalImpressions = internalPages.reduce((s, p) => s + p.impressions, 0);
    const avgPosition = internalPages.length > 0
      ? +(internalPages.reduce((s, p) => s + p.position, 0) / internalPages.length).toFixed(1)
      : 0;
    const avgCtr = totalImpressions > 0
      ? +((totalClicks / totalImpressions) * 100).toFixed(2)
      : 0;

    const orphanPages = internalPages.filter(p => p.searchKeywordCount === 0);
    const topPages = [...internalPages].sort((a, b) => b.clicks - a.clicks).slice(0, 20);
    const needsLinks = internalPages.filter(p => p.impressions > 10 && p.clicks === 0).slice(0, 20);

    // Build linked pages data with search keywords included for drill-down
    const topLinkedPages: Array<{ page: string; linkCount: number; keywords: string[] }> = [];

    const pagesByKeywords = [...internalPages]
      .filter(p => p.searchKeywordCount > 0)
      .sort((a, b) => b.searchKeywordCount - a.searchKeywordCount)
      .slice(0, 20);

    pagesByKeywords.forEach(p => {
      const allKeywords = keywordsMap[p.url]?.keywords || [];
      topLinkedPages.push({
        page: p.url,
        linkCount: p.searchKeywordCount,
        keywords: allKeywords,
      });
    });

    // Group linking sites from internal pages
    const topLinkingSites: Array<{ site: string; linkCount: number }> = [];
    const domainCounts: Record<string, number> = {};
    internalPages.forEach(p => {
      try {
        const pageHost = new URL(p.url).hostname;
        const parts = pageHost.split('.');
        const baseDomain = parts.slice(-2).join('.');
        if (baseDomain !== propertyDomain) {
          domainCounts[baseDomain] = (domainCounts[baseDomain] || 0) + 1;
        }
      } catch { /* skip */ }
    });

    Object.entries(domainCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .forEach(([site, count]) => {
        topLinkingSites.push({ site, linkCount: count });
      });

    const externalBacklinkCount = topLinkedPages.reduce((s, p) => s + p.linkCount, 0);

    return NextResponse.json({
      propertyUrl,
      domain: propertyDomain,
      dateRange: {
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
      },
      stats: {
        totalPages: internalPages.length,
        totalClicks,
        totalImpressions,
        avgPosition,
        avgCtr,
        orphanPageCount: orphanPages.length,
        externalBacklinkCount,
        topLinkingSitesCount: topLinkingSites.length,
      },
      internalPages,
      topPages,
      needsLinks,
      externalLinks: {
        topLinkingSites,
        topLinkedPages,
      },
      fetchedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error fetching backlink data:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getGSCConnection, saveBacklinkResult, getBacklinkResult } from '@/lib/firebase/firestoreService';
import type { GSCConnection, GSCProperty } from '@/types/gsc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import {
  Globe, ExternalLink, Loader2, ChevronRight, ArrowLeft,
  Search, Link2, FileText, TrendingUp, MapPin, RefreshCw,
  ArrowUpRight, ArrowDownRight, Eye, MousePointerClick,
  AlertTriangle, CheckCircle2, ChevronDown, ChevronUp,
  CalendarDays, LinkIcon, Unlink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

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

interface ExternalBacklink {
  linkingUrl: string;
  targetPage: string;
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
    externalBacklinkCount: number;
    topLinkingSitesCount: number;
  };
  internalPages: PageLink[];
  topPages: PageLink[];
  needsLinks: PageLink[];
  externalLinks: {
    topLinkingSites: Array<{ site: string; linkCount: number }>;
    topLinkedPages: Array<{ page: string; linkCount: number; keywords?: string[] }>;
  };
  fetchedAt: string;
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
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 font-semibold">Search keywords people used to find this page</p>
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

function LinkedPageRow({ page }: { page: { page: string; linkCount: number; keywords?: string[] } }) {
  const [expanded, setExpanded] = useState(false);
  const [linkData, setLinkData] = useState<{ internalLinks: string[]; externalLinks: string[] } | null>(null);
  const [isLoadingLinks, setIsLoadingLinks] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const handleToggle = async () => {
    const willExpand = !expanded;
    setExpanded(willExpand);

    if (willExpand && !linkData && !isLoadingLinks) {
      setIsLoadingLinks(true);
      setLinkError(null);
      try {
        const res = await fetch('/api/gsc/page-links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pageUrl: page.page }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Failed to fetch links');
        }
        const data = await res.json();
        setLinkData({ internalLinks: data.internalLinks, externalLinks: data.externalLinks });
      } catch (err: any) {
        setLinkError(err.message);
      } finally {
        setIsLoadingLinks(false);
      }
    }
  };

  return (
    <div className="border-b last:border-b-0">
      <div
        className="flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors cursor-pointer"
        onClick={handleToggle}
      >
        <ChevronRight className={cn('h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform', expanded && 'rotate-90')} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
            <span className="text-sm truncate">{page.page}</span>
            <a
              href={page.page}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary" />
            </a>
          </div>
        </div>
        <div className="text-center min-w-[80px]">
          <Badge variant="secondary" className="text-xs">{linkData ? linkData.externalLinks.length : page.linkCount}</Badge>
        </div>
      </div>
      {expanded && (
        <div className="px-4 pb-3 pl-10 space-y-3">
          {isLoadingLinks && (
            <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Crawling page for backlinks...
            </div>
          )}

          {linkError && (
            <div className="flex items-center gap-2 py-2 text-xs text-red-500">
              <AlertTriangle className="h-3.5 w-3.5" />
              {linkError}
            </div>
          )}

          {linkData && (
            <>
              {/* External Links */}
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">
                  External Links ({linkData.externalLinks.length})
                </p>
                {linkData.externalLinks.length > 0 ? (
                  <div className="space-y-1 max-h-[300px] overflow-y-auto">
                    {linkData.externalLinks.map((url, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded-sm bg-muted/50 border">
                        <ExternalLink className="h-3 w-3 text-primary shrink-0" />
                        <a href={url} target="_blank" rel="noopener noreferrer" className="truncate hover:text-primary hover:underline">
                          {url}
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No external links found on this page.</p>
                )}
              </div>

              {/* Internal Links */}
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">
                  Internal Links ({linkData.internalLinks.length})
                </p>
                {linkData.internalLinks.length > 0 ? (
                  <div className="space-y-1 max-h-[300px] overflow-y-auto">
                    {linkData.internalLinks.map((url, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded-sm bg-muted/50 border">
                        <Link2 className="h-3 w-3 text-muted-foreground shrink-0" />
                        <a href={url} target="_blank" rel="noopener noreferrer" className="truncate hover:text-primary hover:underline">
                          {url}
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No internal links found on this page.</p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// --- Project Selection ---

function ProjectSelectionView({ properties, onSelect }: {
  properties: GSCProperty[];
  onSelect: (property: GSCProperty) => void;
}) {
  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Backlink Audit</h1>
        <p className="text-muted-foreground mt-1">Select a project to view internal and external link data.</p>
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

// --- Tab content helper to avoid repetition ---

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

// --- Backlink Results ---

function BacklinkResultsView({ property, data, isLoading, onFetch, onBack }: {
  property: GSCProperty;
  data: BacklinkData | null;
  isLoading: boolean;
  onFetch: () => void;
  onBack: () => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showOrphanPages, setShowOrphanPages] = useState(false);

  const getFilteredPages = () => {
    if (!data) return [];
    let pages: PageLink[] = [];

    switch (activeTab) {
      case 'top':
        pages = data.topPages;
        break;
      case 'needs-links':
        pages = data.needsLinks;
        break;
      default:
        pages = data.internalPages;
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
          <p className="text-xs text-muted-foreground">Backlink Audit</p>
        </div>
        <Button variant="outline" size="sm" onClick={onFetch} disabled={isLoading}>
          {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
          {data ? 'Refresh Data' : 'Fetch Links'}
        </Button>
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

      {/* Loading */}
      {isLoading && !data && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Fetching link data from Google Search Console...</p>
            <p className="text-xs text-muted-foreground">Analyzing pages, external backlinks, and performance metrics.</p>
          </div>
        </Card>
      )}

      {/* No data */}
      {!data && !isLoading && (
        <Card className="p-12">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="p-3 rounded-sm bg-gradient-subtle">
              <Link2 className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Ready to Analyze Links</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                Click &quot;Fetch Links&quot; to pull all internal pages, external backlinks, and search performance from Google Search Console.
              </p>
            </div>
            <Button onClick={onFetch}>
              <Search className="h-4 w-4 mr-2" />
              Fetch Link Data
            </Button>
          </div>
        </Card>
      )}

      {/* Results */}
      {data && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard icon={FileText} label="Internal Pages" value={data.stats.totalPages} />
            <StatCard icon={LinkIcon} label="External Backlinks" value={data.stats.externalBacklinkCount ?? 0} />
            <StatCard icon={Globe} label="Linking Sites" value={data.stats.topLinkingSitesCount ?? 0} />
            <StatCard icon={MousePointerClick} label="Total Clicks" value={data.stats.totalClicks.toLocaleString()} />
            <StatCard icon={TrendingUp} label="Avg. Position" value={data.stats.avgPosition} />
            <StatCard
              icon={Unlink}
              label="Orphan Pages"
              value={data.stats.orphanPageCount}
              accent={data.stats.orphanPageCount > 0 ? 'bg-amber-500' : 'bg-green-500'}
              onClick={data.stats.orphanPageCount > 0 ? () => setShowOrphanPages(!showOrphanPages) : undefined}
            />
          </div>

          {/* Orphan Pages List */}
          {showOrphanPages && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Unlink className="h-4 w-4 text-amber-500" />
                    Orphan Pages ({data.internalPages.filter(p => p.searchKeywordCount === 0).length})
                  </CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowOrphanPages(false)}>
                    Hide
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  These pages appear in search results but have no search keywords associated. They may lack internal links, have thin content, or need better optimization.
                </p>
              </CardHeader>
              <CardContent className="p-0">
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
                  {data.internalPages.filter(p => p.searchKeywordCount === 0).map((page, i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-3 border-b last:border-b-0 hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Unlink className="h-3 w-3 text-amber-500 shrink-0" />
                          <span className="text-sm truncate">{page.url}</span>
                          <a href={page.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                            <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary" />
                          </a>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-xs">
                        <div className="text-center">
                          <p className="font-bold text-sm">{page.clicks.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className="font-bold text-sm">{page.impressions.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className={cn('font-bold text-sm', page.ctr < 1 ? 'text-red-500' : '')}>{page.ctr}%</p>
                        </div>
                        <div className="text-center">
                          <p className={cn('font-bold text-sm', page.position > 30 ? 'text-red-500' : '')}>{page.position}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* External Backlinks Section */}
          {(data.externalLinks?.topLinkingSites?.length > 0 || data.externalLinks?.topLinkedPages?.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Top Linking Sites (External) */}
              {data.externalLinks?.topLinkingSites?.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />
                      Top External Linking Sites
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="border-t">
                      <div className="flex items-center gap-3 px-3 py-2 bg-muted/50 text-xs font-medium text-muted-foreground border-b">
                        <div className="flex-1">External Site</div>
                        <div className="text-center min-w-[80px]">Backlinks</div>
                      </div>
                      {data.externalLinks.topLinkingSites.map((site, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 border-b last:border-b-0 hover:bg-muted/30 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                              <span className="text-sm truncate">{site.site}</span>
                            </div>
                          </div>
                          <div className="text-center min-w-[80px]">
                            <Badge variant="secondary" className="text-xs">{site.linkCount}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Top Externally Linked Pages (Your pages that get the most backlinks) */}
              {data.externalLinks?.topLinkedPages?.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <LinkIcon className="h-4 w-4 text-primary" />
                      Most Linked Pages (External)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="border-t">
                      <div className="flex items-center gap-3 px-3 py-2 bg-muted/50 text-xs font-medium text-muted-foreground border-b">
                        <div className="flex-1">Your Page</div>
                        <div className="text-center min-w-[80px]">Links</div>
                      </div>
                      {data.externalLinks.topLinkedPages.map((page, i) => (
                        <LinkedPageRow key={i} page={page} />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Internal Pages Table */}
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
                    <TabsTrigger value="all" className="text-xs">
                      All Pages ({data.internalPages.length})
                    </TabsTrigger>
                    <TabsTrigger value="top" className="text-xs">
                      <ArrowUpRight className="h-3 w-3 mr-1" />
                      Top Performing ({data.topPages.length})
                    </TabsTrigger>
                    <TabsTrigger value="needs-links" className="text-xs">
                      <ArrowDownRight className="h-3 w-3 mr-1" />
                      Needs Attention ({data.needsLinks.length})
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
                        These pages have impressions but zero clicks. They need better titles, meta descriptions, or more internal links.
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
        </>
      )}
    </div>
  );
}

// --- Main Page ---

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
        body: JSON.stringify({
          userId: currentUser.uid,
          propertyUrl: selectedProperty.propertyUrl,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to fetch link data');
      }

      const result: BacklinkData = await res.json();
      setBacklinkData(result);

      await saveBacklinkResult(currentUser.uid, selectedProperty.propertyUrl, result);

      toast({ title: 'Link Data Fetched', description: `Found ${result.stats.totalPages} internal pages and ${result.stats.externalBacklinkCount} external backlinks.` });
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
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  orderBy,
  Timestamp,
  runTransaction,
  setDoc,
  arrayUnion,
  or,
} from 'firebase/firestore';
import { app } from '@/lib/firebase';
import type { Blog } from '@/types/blog';
import type { SavedKeyword } from '@/types/keyword';
import { GenerateContentStrategyOutputSchema } from '@/ai/types';
import type { GenerateContentStrategyOutput as Strategy, Topic } from '@/ai/types';
import type { Integration } from '@/types/integration';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import type { Subscription } from '@/types/subscription';
import type { UserProfile } from '@/types/user';
import type { GSCConnection, GSCProperty } from '@/types/gsc';

const db = getFirestore(app);
const blogsCollection = collection(db, 'blogs');
const savedKeywordsCollection = collection(db, 'saved_keywords');
const savedStrategiesCollection = collection(db, 'saved_strategies');
const deploysCollection = collection(db, 'deploys');
const integrationsCollection = collection(db, 'integrations');
const knowledgeBaseCollection = collection(db, 'knowledge_base_items');
const subscriptionsCollection = collection(db, 'subscriptions');
const dailyUsageCollection = collection(db, 'daily_usage');
const usersCollection = collection(db, 'users');
const appsumoSignupsCollection = collection(db, 'appsumo_signups');
const workspacesCollection = collection(db, 'workspaces');
const gscConnectionsCollection = collection(db, 'gsc_connections');

// --- Blog Functions ---

export const addBlogPost = async (blogData: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
  const docRef = await addDoc(blogsCollection, {
    ...blogData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: blogData.status || 'Generated',
  });
  return docRef.id;
};

export const getUserBlogPosts = async (userId: string): Promise<Blog[]> => {
  const q = query(blogsCollection, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  const blogs: Blog[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    blogs.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog);
  });
  return blogs.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

export const getBlogPost = async (blogId: string): Promise<Blog | null> => {
  if (!blogId) return null;
  const docRef = doc(db, 'blogs', blogId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog;
  }
  return null;
};

export const updateBlogPost = async (blogId: string, dataToUpdate: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
  const docRef = doc(db, 'blogs', blogId);
  await updateDoc(docRef, {
    ...dataToUpdate,
    updatedAt: serverTimestamp(),
  });
};

export const deleteBlogPost = async (blogId: string) => {
  const docRef = doc(db, 'blogs', blogId);
  await deleteDoc(docRef);
};

// --- Workspace Functions ---

export interface Workspace {
  id: string;
  userId: string;
  name: string;
  createdAt: Date;
  participants?: string[];
}

export const addWorkspace = async (workspaceData: { userId: string; name: string }) => {
  const docRef = await addDoc(workspacesCollection, {
    ...workspaceData,
    participants: [workspaceData.userId],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getUserWorkspaces = async (userId: string): Promise<Workspace[]> => {
  const q = query(
    workspacesCollection,
    or(where('userId', '==', userId), where('participants', 'array-contains', userId))
  );
  const querySnapshot = await getDocs(q);
  const workspaces: Workspace[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    workspaces.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate() || new Date(),
    } as Workspace);
  });
  return workspaces.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const getWorkspace = async (workspaceId: string): Promise<Workspace | null> => {
  const docRef = doc(db, 'workspaces', workspaceId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return { id: docSnap.id, ...data, createdAt: data.createdAt?.toDate() } as Workspace;
  }
  return null;
};

export const joinWorkspace = async (workspaceId: string, userId: string) => {
  const docRef = doc(db, 'workspaces', workspaceId);
  await updateDoc(docRef, {
    participants: arrayUnion(userId)
  });
};

export const deleteWorkspace = async (workspaceId: string) => {
  const docRef = doc(db, 'workspaces', workspaceId);
  await deleteDoc(docRef);
};

export const getWorkspaceBlogs = async (workspaceId: string): Promise<Blog[]> => {
  const q = query(blogsCollection, where('workspaceId', '==', workspaceId));
  const querySnapshot = await getDocs(q);
  const blogs: Blog[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    blogs.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog);
  });
  return blogs;
};

// --- Keyword Functions ---

export const addSavedKeyword = async (keywordData: Omit<SavedKeyword, 'id' | 'createdAt'>) => {
  const docRef = await addDoc(savedKeywordsCollection, {
    ...keywordData,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getSavedKeywords = async (userId: string): Promise<SavedKeyword[]> => {
  const q = query(savedKeywordsCollection, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  const keywords: SavedKeyword[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    keywords.push({
      id: doc.id,
      userId: data.userId,
      keyword: data.keyword,
      avgMonthlySearches: data.avgMonthlySearches,
      competition: data.competition,
      createdAt: data.createdAt?.toDate(),
    } as SavedKeyword);
  });
  return keywords.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const deleteSavedKeyword = async (keywordId: string) => {
    const docRef = doc(db, 'saved_keywords', keywordId);
    await deleteDoc(docRef);
};

// --- Strategy Functions ---

export type SavedStrategy = Strategy & {
    id?: string;
    userId: string;
    createdAt?: Date;
    keyword: string;
};
export type { Topic };

export const addSavedStrategy = async (strategyData: Omit<SavedStrategy, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(savedStrategiesCollection, {
        ...strategyData,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
};

export const getSavedStrategies = async (userId: string): Promise<SavedStrategy[]> => {
    const q = query(savedStrategiesCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const strategies: SavedStrategy[] = [];
    const defaultDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.pillarTopic && !data.pillarTopic.publishDate) {
            data.pillarTopic.publishDate = defaultDate;
        }
        if (data.clusterTopics && Array.isArray(data.clusterTopics)) {
            data.clusterTopics.forEach((topic: any) => {
                if (topic && !topic.publishDate) {
                    topic.publishDate = defaultDate;
                }
            });
        }
        const parsedStrategy = GenerateContentStrategyOutputSchema.parse(data);
        strategies.push({
            id: doc.id,
            ...parsedStrategy,
            userId: data.userId,
            keyword: data.keyword,
            createdAt: data.createdAt?.toDate(),
        });
    });
    return strategies.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

export const getSavedStrategy = async (strategyId: string): Promise<SavedStrategy | null> => {
  if (!strategyId) return null;
  const docRef = doc(db, 'saved_strategies', strategyId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
    } as SavedStrategy;
  }
  return null;
}

export const deleteSavedStrategy = async (strategyId: string): Promise<void> => {
    const docRef = doc(db, 'saved_strategies', strategyId);
    await deleteDoc(docRef);
};

// --- Deploy Functions ---

export type Deploy = SavedStrategy & {
    id: string;
    strategyId: string;
};

export const addDeploy = async (strategy: SavedStrategy): Promise<string> => {
    if (!strategy.id || !strategy.userId) {
        throw new Error("Strategy must have an ID and userId to be deployed.");
    }
    const deployData = {
        userId: strategy.userId,
        strategyId: strategy.id,
        keyword: strategy.keyword,
        pillarTopic: strategy.pillarTopic,
        clusterTopics: strategy.clusterTopics,
        rankingProbability: strategy.rankingProbability,
        strategySummary: strategy.strategySummary,
        competition: strategy.competition,
        language: strategy.language,
        createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(deploysCollection, deployData);
    return docRef.id;
};

export const getDeploy = async (deployId: string): Promise<Deploy | null> => {
    if (!deployId) return null;
    const docRef = doc(db, 'deploys', deployId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        return {
            id: docSnap.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
        } as Deploy;
    }
    return null;
};

// --- Integration Functions ---
export const addIntegration = async (integrationData: Omit<Integration, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(integrationsCollection, {
        ...integrationData,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
};

export const getIntegrations = async (userId: string): Promise<Integration[]> => {
    const q = query(integrationsCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const integrations: Integration[] = [];
    querySnapshot.forEach(doc => {
        const data = doc.data();
        integrations.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt.toDate(),
        } as Integration);
    });
    return integrations;
};

export const updateIntegration = async (integrationId: string, credentials: Integration['credentials']) => {
    const docRef = doc(db, 'integrations', integrationId);
    await updateDoc(docRef, {
        credentials,
        updatedAt: serverTimestamp(),
    });
};

export const deleteIntegration = async (integrationId: string): Promise<void> => {
    const docRef = doc(db, 'integrations', integrationId);
    await deleteDoc(docRef);
};

// --- Knowledge Base Functions ---

export const saveToKnowledgeBase = async (itemData: Omit<KnowledgeBaseItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(knowledgeBaseCollection, {
    ...itemData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getKnowledgeBaseItems = async (userId: string): Promise<KnowledgeBaseItem[]> => {
    const q = query(knowledgeBaseCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const items: KnowledgeBaseItem[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      items.push({
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      } as KnowledgeBaseItem);
    });
    return items.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

export const deleteKnowledgeBaseItem = async (itemId: string): Promise<void> => {
    const docRef = doc(db, 'knowledge_base_items', itemId);
    await deleteDoc(docRef);
};

// --- User Profile Functions ---
export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
    if (!userId) return null;
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        return {
            id: docSnap.id,
            ...data,
            trialStartDate: data.trialStartDate?.toDate(),
            trialEndDate: data.trialEndDate?.toDate(),
            updatedAt: data.updatedAt?.toDate(),
        } as UserProfile;
    }
    return null;
};

export const updateUserProfile = async (userId: string, data: Partial<UserProfile>): Promise<void> => {
    const docRef = doc(db, 'users', userId);
    await setDoc(docRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
};

// --- Usage Tracking Functions ---
export const getDailyUsage = async (userId: string): Promise<{ blogGenerations: number }> => {
    if (!userId) return { blogGenerations: 0 };
    const today = new Date().toISOString().split('T')[0];
    const usageDocId = `${userId}_${today}`;
    const docRef = doc(db, 'daily_usage', usageDocId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { blogGenerations: docSnap.data().blogGenerations || 0 };
    }
    return { blogGenerations: 0 };
};

export const checkAndIncrementUsage = async (userId: string, usageType: 'blogGenerations', limit: number): Promise<void> => {
    const today = new Date().toISOString().split('T')[0];
    const usageDocId = `${userId}_${today}`;
    const docRef = doc(db, 'daily_usage', usageDocId);
    try {
        await runTransaction(db, async (transaction) => {
            const usageDoc = await transaction.get(docRef);
            if (!usageDoc.exists()) {
                transaction.set(docRef, {
                    userId: userId,
                    date: today,
                    [usageType]: 1,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                });
            } else {
                const currentUsage = usageDoc.data()[usageType] || 0;
                if (currentUsage >= limit) {
                    throw new Error("Usage limit reached for today.");
                }
                transaction.update(docRef, {
                    [usageType]: currentUsage + 1,
                    updatedAt: serverTimestamp(),
                });
            }
        });
    } catch (error: any) {
        throw error;
    }
};

// --- Subscription and Stripe Management ---
const STRIPE_PRICE_TO_PLAN_ID: Record<string, 'standard' | 'pro'> = {
    'price_1SoJa2Bb9vurwv8FschJLMYV': 'standard',
    'price_1SoJayBb9vurwv8FAZzqTTqL': 'standard',
    'price_1SoLGYBb9vurwv8Fhu51r5Wd': 'pro',
    'price_1SoJcMBb9vurwv8Ftm7EIhYp': 'pro',
};

export const manageUserSubscription = async ({
  userId,
  stripeCustomerId,
  stripeSubscriptionId,
  isSubscribed,
  planId,
}: {
  userId?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId: string;
  isSubscribed: boolean;
  planId?: string;
}) => {
  let internalUserId = userId;
  if (!internalUserId) {
    const q = query(usersCollection, where('stripeSubscriptionId', '==', stripeSubscriptionId));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return;
    internalUserId = querySnapshot.docs[0].id;
  }
  const userDocRef = doc(db, 'users', internalUserId);
  const dataToUpdate: Partial<UserProfile> = {
    isPaid: isSubscribed,
    stripeSubscriptionId: stripeSubscriptionId,
    planId: planId ? STRIPE_PRICE_TO_PLAN_ID[planId] : undefined,
    trialStatus: 'trial_expired',
  };
  if (stripeCustomerId) dataToUpdate.stripeCustomerId = stripeCustomerId;
  await setDoc(userDocRef, dataToUpdate, { merge: true });
};

export const activateAppSumoLicense = async (userId: string, licenseKey: string, tier: string): Promise<void> => {
  const userRef = doc(db, 'users', userId);
  const signupDocRef = doc(db, 'appsumo_signups', licenseKey);
  await setDoc(signupDocRef, { userId, licenseKey, tier, activatedAt: serverTimestamp() }, { merge: true });
  await setDoc(userRef, { lifetimeTier: tier, isPaid: true, planId: 'pro', licenseKey, trialStatus: 'trial_expired' }, { merge: true });
};

export const syncAppSumoLicense = async (userId: string): Promise<boolean> => {
  const q = query(appsumoSignupsCollection, where('userId', '==', userId));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return false;

  const signupDoc = snapshot.docs[0];
  const data = signupDoc.data();
  const { tier, licenseKey } = data;

  if (!tier) return false;

  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  const userData = userSnap.data();

  if (userData?.isPaid && userData?.lifetimeTier === tier) return false;

  await setDoc(userRef, {
    lifetimeTier: tier,
    isPaid: true,
    planId: 'pro',
    licenseKey: licenseKey || signupDoc.id,
    trialStatus: 'trial_expired',
  }, { merge: true });

  return true;
};

// --- Google Search Console Functions ---

export const getGSCConnection = async (userId: string): Promise<GSCConnection | null> => {
  if (!userId) return null;
  const docRef = doc(db, 'gsc_connections', userId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      expiresAt: data.expiresAt?.toDate?.() ?? new Date(data.expiresAt),
      createdAt: data.createdAt?.toDate?.() ?? new Date(data.createdAt),
      updatedAt: data.updatedAt?.toDate?.() ?? new Date(data.updatedAt),
      properties: (data.properties || []).map((p: any) => ({
        ...p,
        connectedAt: p.connectedAt?.toDate?.() ?? new Date(p.connectedAt),
      })),
    } as GSCConnection;
  }
  return null;
};

export const saveGSCConnection = async (userId: string, data: Partial<GSCConnection>): Promise<void> => {
  const docRef = doc(db, 'gsc_connections', userId);
  await setDoc(docRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
};

export const deleteGSCConnection = async (userId: string): Promise<void> => {
  const docRef = doc(db, 'gsc_connections', userId);
  await deleteDoc(docRef);
};

// --- PageSpeed Results Functions ---

export const savePageSpeedResult = async (
  userId: string,
  propertyUrl: string,
  pageUrl: string,
  strategy: string,
  result: any
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${strategy}_${pageUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'pagespeed_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    pageUrl,
    strategy,
    result,
    analyzedAt: serverTimestamp(),
  }, { merge: true });
};

export const getPageSpeedResults = async (
  userId: string,
  propertyUrl: string,
  strategy: string
): Promise<Record<string, any>> => {
  const q = query(
    collection(db, 'pagespeed_results'),
    where('userId', '==', userId),
    where('propertyUrl', '==', propertyUrl),
    where('strategy', '==', strategy)
  );
  const snap = await getDocs(q);
  const results: Record<string, any> = {};
  snap.forEach((d) => {
    const data = d.data();
    results[data.pageUrl] = {
      ...data.result,
      analyzedAt: data.analyzedAt?.toDate?.()?.toISOString() ?? null,
    };
  });
  return results;
};

// --- SEO Audit Results Functions ---

export const saveSeoAuditResult = async (
  userId: string,
  propertyUrl: string,
  auditData: any,
  aiAnalysis: any
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'seo_audit_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    auditData,
    aiAnalysis,
    auditedAt: serverTimestamp(),
  }, { merge: true });
};

export const getSeoAuditResult = async (
  userId: string,
  propertyUrl: string
): Promise<any | null> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'seo_audit_results', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    auditedAt: data.auditedAt?.toDate?.()?.toISOString() ?? null,
  };
};

// --- Backlink Audit Results Functions ---

export const saveBacklinkResult = async (
  userId: string,
  propertyUrl: string,
  backlinkData: any,
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    backlinkData,
    fetchedAt: serverTimestamp(),
  }, { merge: true });
};

export const getBacklinkResult = async (
  userId: string,
  propertyUrl: string
): Promise<any | null> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_results', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    fetchedAt: data.fetchedAt?.toDate?.()?.toISOString() ?? null,
  };
};
