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
