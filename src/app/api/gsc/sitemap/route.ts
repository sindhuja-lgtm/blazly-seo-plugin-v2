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

async function fetchSitemapUrls(siteUrl: string): Promise<string[]> {
  const urls: string[] = [];
  const baseUrl = siteUrl.replace(/\/$/, '');
  const sitemapLocations = [
    `${baseUrl}/sitemap.xml`,
    `${baseUrl}/sitemap_index.xml`,
    `${baseUrl}/wp-sitemap.xml`,
  ];

  for (const sitemapUrl of sitemapLocations) {
    try {
      const res = await fetch(sitemapUrl, {
        headers: { 'User-Agent': 'BlazlySEO-Bot/1.0' },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) continue;

      const text = await res.text();

      // Check if it's a sitemap index (contains <sitemapindex>)
      if (text.includes('<sitemapindex')) {
        const sitemapMatches = text.match(/<loc>\s*(https?:\/\/[^<\s]+)\s*<\/loc>/gi) || [];
        const childSitemapUrls = sitemapMatches
          .map(m => m.replace(/<\/?loc>/gi, '').trim())
          .slice(0, 5); // Limit to first 5 child sitemaps

        for (const childUrl of childSitemapUrls) {
          try {
            const childRes = await fetch(childUrl, {
              headers: { 'User-Agent': 'BlazlySEO-Bot/1.0' },
              signal: AbortSignal.timeout(10000),
            });
            if (!childRes.ok) continue;
            const childText = await childRes.text();
            const childMatches = childText.match(/<loc>\s*(https?:\/\/[^<\s]+)\s*<\/loc>/gi) || [];
            const childPageUrls = childMatches
              .map(m => m.replace(/<\/?loc>/gi, '').trim())
              .filter(u => !u.endsWith('.xml'));
            urls.push(...childPageUrls);
          } catch {
            // Skip failed child sitemaps
          }
        }
      } else {
        // Regular sitemap
        const locMatches = text.match(/<loc>\s*(https?:\/\/[^<\s]+)\s*<\/loc>/gi) || [];
        const pageUrls = locMatches
          .map(m => m.replace(/<\/?loc>/gi, '').trim())
          .filter(u => !u.endsWith('.xml'));
        urls.push(...pageUrls);
      }

      if (urls.length > 0) break; // Found URLs, stop trying other sitemap locations
    } catch {
      continue;
    }
  }

  // Deduplicate and limit
  const unique = [...new Set(urls)];
  return unique.slice(0, 100);
}

async function fetchUrlsFromGSC(
  accessToken: string,
  propertyUrl: string,
  originalPropertyUrl?: string
): Promise<string[]> {
  const apiPropertyUrl = originalPropertyUrl || propertyUrl;
  const encodedUrl = encodeURIComponent(apiPropertyUrl);

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 30);

  const apiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`;
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      dimensions: ['page'],
      rowLimit: 100,
    }),
  });

  if (!res.ok) return [];

  const data = await res.json();
  const rows = data.rows || [];
  return rows.map((r: any) => r.keys[0]).filter(Boolean);
}

export async function POST(request: Request) {
  try {
    const { userId, propertyUrl } = await request.json();

    if (!userId || !propertyUrl) {
      return NextResponse.json({ error: 'userId and propertyUrl are required' }, { status: 400 });
    }

    let urls: string[] = [];

    // Strategy 1: Try fetching from sitemap
    urls = await fetchSitemapUrls(propertyUrl);

    // Strategy 2: If sitemap has few/no results, supplement from GSC Search Analytics
    if (urls.length < 10) {
      const connection = await getGSCConnection(userId);
      if (connection) {
        try {
          const accessToken = await getValidAccessToken(connection);
          const property = connection.properties?.find((p: any) => p.propertyUrl === propertyUrl);
          const gscUrls = await fetchUrlsFromGSC(accessToken, propertyUrl, property?.originalPropertyUrl);
          const existingSet = new Set(urls);
          for (const u of gscUrls) {
            if (!existingSet.has(u)) {
              urls.push(u);
              existingSet.add(u);
            }
          }
        } catch (e) {
          console.error('Error fetching URLs from GSC:', e);
        }
      }
    }

    // Strategy 3: If still no URLs, add the homepage
    if (urls.length === 0) {
      urls = [propertyUrl.replace(/\/$/, '') + '/'];
    }

    return NextResponse.json({ urls, total: urls.length });
  } catch (error: any) {
    console.error('Sitemap fetch error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
