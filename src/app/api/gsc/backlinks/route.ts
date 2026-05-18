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

    const [pagePerformanceRes, pageQueryRes] = await Promise.all([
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
    ]);

    const pages: any[] = [];
    if (pagePerformanceRes.ok) {
      const data = await pagePerformanceRes.json();
      (data.rows || []).forEach((row: any) => {
        pages.push({
          url: row.keys[0],
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: +((row.clicks / Math.max(row.impressions, 1)) * 100).toFixed(2),
          position: +(row.position || 0).toFixed(1),
        });
      });
    }

    const keywordsMap: Record<string, { keywords: string[]; count: number }> = {};
    if (pageQueryRes.ok) {
      const data = await pageQueryRes.json();
      (data.rows || []).forEach((row: any) => {
        const pageUrl = row.keys[0];
        const keyword = row.keys[1];
        if (!keywordsMap[pageUrl]) {
          keywordsMap[pageUrl] = { keywords: [], count: 0 };
        }
        keywordsMap[pageUrl].keywords.push(keyword);
        keywordsMap[pageUrl].count++;
      });
    }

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

    const totalClicks = internalPages.reduce((s, p) => s + p.clicks, 0);
    const totalImpressions = internalPages.reduce((s, p) => s + p.impressions, 0);
    const avgPosition = internalPages.length > 0
      ? +(internalPages.reduce((s, p) => s + p.position, 0) / internalPages.length).toFixed(1)
      : 0;
    const avgCtr = totalImpressions > 0
      ? +((totalClicks / totalImpressions) * 100).toFixed(2)
      : 0;

    const orphanPageCount = internalPages.filter(p => p.searchKeywordCount === 0).length;
    const topPages = [...internalPages].sort((a, b) => b.clicks - a.clicks).slice(0, 20);
    const needsLinks = internalPages.filter(p => p.impressions > 10 && p.clicks === 0).slice(0, 20);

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
        orphanPageCount,
      },
      internalPages,
      topPages,
      needsLinks,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error fetching page performance data:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
