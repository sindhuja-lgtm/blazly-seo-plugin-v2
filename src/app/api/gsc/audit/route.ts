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
    startDate.setDate(startDate.getDate() - 28);

    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    // Fetch multiple data sources in parallel
    const [
      indexStatusRes,
      sitemapsRes,
      performanceByPageRes,
      mobilePerformanceRes,
    ] = await Promise.allSettled([
      // URL Inspection (batch via Search Analytics with page dimension to find indexed pages)
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: formatDate(startDate),
          endDate: formatDate(endDate),
          dimensions: ['page'],
          rowLimit: 500,
        }),
      }),
      // Sitemaps
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/sitemaps`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
      // Performance by page (to find low-performing pages)
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: formatDate(startDate),
          endDate: formatDate(endDate),
          dimensions: ['page'],
          rowLimit: 100,
          dimensionFilterGroups: [],
        }),
      }),
      // Mobile usability (performance by device)
      fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: formatDate(startDate),
          endDate: formatDate(endDate),
          dimensions: ['device'],
          rowLimit: 10,
        }),
      }),
    ]);

    const issues: any[] = [];
    const stats: any = {
      totalPages: 0,
      totalClicks: 0,
      totalImpressions: 0,
      avgPosition: 0,
      avgCtr: 0,
    };

    // Process indexed pages
    if (indexStatusRes.status === 'fulfilled' && indexStatusRes.value.ok) {
      const data = await indexStatusRes.value.json();
      const rows = data.rows || [];
      stats.totalPages = rows.length;
      let totalClicks = 0, totalImpressions = 0, totalPosition = 0;

      rows.forEach((row: any) => {
        totalClicks += row.clicks || 0;
        totalImpressions += row.impressions || 0;
        totalPosition += row.position || 0;
      });

      stats.totalClicks = totalClicks;
      stats.totalImpressions = totalImpressions;
      stats.avgPosition = rows.length > 0 ? +(totalPosition / rows.length).toFixed(1) : 0;
      stats.avgCtr = totalImpressions > 0 ? +((totalClicks / totalImpressions) * 100).toFixed(2) : 0;

      // Find pages with zero clicks but impressions (poor CTR)
      const lowCtrPages = rows
        .filter((row: any) => row.impressions > 10 && row.clicks === 0)
        .slice(0, 10);

      if (lowCtrPages.length > 0) {
        issues.push({
          id: 'low-ctr-pages',
          category: 'Content',
          severity: 'warning',
          title: 'Pages with impressions but zero clicks',
          description: `${lowCtrPages.length} pages are appearing in search results but getting no clicks. This indicates poor title tags or meta descriptions.`,
          affectedUrls: lowCtrPages.map((r: any) => ({
            url: r.keys[0],
            impressions: r.impressions,
            position: +r.position.toFixed(1),
          })),
        });
      }

      // Find pages ranking beyond position 20 (deep in SERPs)
      const deepPages = rows
        .filter((row: any) => row.position > 20 && row.impressions > 5)
        .slice(0, 10);

      if (deepPages.length > 0) {
        issues.push({
          id: 'low-ranking-pages',
          category: 'Rankings',
          severity: 'info',
          title: 'Pages ranking beyond position 20',
          description: `${deepPages.length} pages rank below position 20 in search results. These pages need content optimization or backlink building.`,
          affectedUrls: deepPages.map((r: any) => ({
            url: r.keys[0],
            position: +r.position.toFixed(1),
            impressions: r.impressions,
          })),
        });
      }

      // Find pages with high position but low CTR
      const highPosBadCtr = rows
        .filter((row: any) => row.position <= 10 && row.impressions > 20 && (row.clicks / row.impressions) < 0.02)
        .slice(0, 10);

      if (highPosBadCtr.length > 0) {
        issues.push({
          id: 'high-position-low-ctr',
          category: 'Content',
          severity: 'error',
          title: 'Top-10 pages with very low click-through rate',
          description: `${highPosBadCtr.length} pages rank in the top 10 but have CTR below 2%. Improving title tags and meta descriptions could significantly increase traffic.`,
          affectedUrls: highPosBadCtr.map((r: any) => ({
            url: r.keys[0],
            position: +r.position.toFixed(1),
            ctr: +((r.clicks / r.impressions) * 100).toFixed(2),
            impressions: r.impressions,
          })),
        });
      }

      if (rows.length < 10) {
        issues.push({
          id: 'low-indexed-pages',
          category: 'Indexing',
          severity: 'error',
          title: 'Very few pages appearing in search results',
          description: `Only ${rows.length} pages are appearing in Google search results. This could indicate indexing issues, thin content, or a new website.`,
          affectedUrls: [],
        });
      }
    }

    // Process sitemaps
    if (sitemapsRes.status === 'fulfilled' && sitemapsRes.value.ok) {
      const data = await sitemapsRes.value.json();
      const sitemaps = data.sitemap || [];

      if (sitemaps.length === 0) {
        issues.push({
          id: 'no-sitemap',
          category: 'Technical',
          severity: 'error',
          title: 'No sitemap submitted to Google Search Console',
          description: 'No XML sitemap has been submitted. Sitemaps help Google discover and index your pages more efficiently.',
          affectedUrls: [],
        });
      } else {
        const sitemapsWithErrors = sitemaps.filter((s: any) => s.errors && parseInt(s.errors) > 0);
        if (sitemapsWithErrors.length > 0) {
          issues.push({
            id: 'sitemap-errors',
            category: 'Technical',
            severity: 'error',
            title: 'Sitemap contains errors',
            description: `${sitemapsWithErrors.length} sitemap(s) have errors that may prevent Google from indexing your pages.`,
            affectedUrls: sitemapsWithErrors.map((s: any) => ({
              url: s.path,
              errors: s.errors,
              warnings: s.warnings,
            })),
          });
        }

        const sitemapsWithWarnings = sitemaps.filter((s: any) => s.warnings && parseInt(s.warnings) > 0);
        if (sitemapsWithWarnings.length > 0) {
          issues.push({
            id: 'sitemap-warnings',
            category: 'Technical',
            severity: 'warning',
            title: 'Sitemap has warnings',
            description: `${sitemapsWithWarnings.length} sitemap(s) have warnings that should be reviewed.`,
            affectedUrls: sitemapsWithWarnings.map((s: any) => ({
              url: s.path,
              warnings: s.warnings,
            })),
          });
        }

        stats.sitemaps = sitemaps.map((s: any) => ({
          path: s.path,
          lastSubmitted: s.lastSubmitted,
          isPending: s.isPending,
          lastDownloaded: s.lastDownloaded,
          errors: parseInt(s.errors || '0'),
          warnings: parseInt(s.warnings || '0'),
        }));
      }
    }

    // Process device distribution (mobile vs desktop)
    if (mobilePerformanceRes.status === 'fulfilled' && mobilePerformanceRes.value.ok) {
      const data = await mobilePerformanceRes.value.json();
      const rows = data.rows || [];

      const deviceData = rows.map((r: any) => ({
        device: r.keys[0],
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: +((r.clicks / Math.max(r.impressions, 1)) * 100).toFixed(2),
        position: +r.position.toFixed(1),
      }));

      stats.deviceBreakdown = deviceData;

      const mobile = deviceData.find((d: any) => d.device === 'MOBILE');
      const desktop = deviceData.find((d: any) => d.device === 'DESKTOP');

      if (mobile && desktop && mobile.position > desktop.position + 5) {
        issues.push({
          id: 'mobile-ranking-gap',
          category: 'Mobile',
          severity: 'warning',
          title: 'Significant mobile vs desktop ranking gap',
          description: `Your mobile average position (${mobile.position}) is significantly worse than desktop (${desktop.position}). This may indicate mobile usability issues.`,
          affectedUrls: [],
        });
      }

      if (mobile && desktop && mobile.ctr < desktop.ctr * 0.5) {
        issues.push({
          id: 'mobile-ctr-gap',
          category: 'Mobile',
          severity: 'warning',
          title: 'Mobile CTR is significantly lower than desktop',
          description: `Mobile CTR (${mobile.ctr}%) is less than half of desktop CTR (${desktop.ctr}%). Mobile title tags and descriptions may need optimization.`,
          affectedUrls: [],
        });
      }
    }

    // Sort issues by severity
    const severityOrder: Record<string, number> = { error: 0, warning: 1, info: 2 };
    issues.sort((a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3));

    return NextResponse.json({
      propertyUrl,
      auditDate: new Date().toISOString(),
      stats,
      issues,
      totalIssues: issues.length,
      errorCount: issues.filter(i => i.severity === 'error').length,
      warningCount: issues.filter(i => i.severity === 'warning').length,
      infoCount: issues.filter(i => i.severity === 'info').length,
    });
  } catch (error: any) {
    console.error('Error running SEO audit:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
