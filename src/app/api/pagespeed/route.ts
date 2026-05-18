import { NextResponse } from 'next/server';
import { getGSCConnection, saveGSCConnection } from '@/lib/firebase/firestoreService';

const PAGESPEED_API_URL = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

async function getValidAccessToken(userId: string): Promise<string | null> {
  const connection = await getGSCConnection(userId);
  if (!connection) return null;

  const expiresAt = connection.expiresAt instanceof Date
    ? connection.expiresAt
    : new Date(connection.expiresAt);

  const bufferMs = 5 * 60 * 1000;
  if (expiresAt.getTime() - Date.now() > bufferMs) {
    return connection.accessToken;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !connection.refreshToken) return null;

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

  if (!res.ok) return null;

  const data = await res.json();
  await saveGSCConnection(userId, {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000),
    ...(data.refresh_token ? { refreshToken: data.refresh_token } : {}),
  });

  return data.access_token;
}

export async function POST(request: Request) {
  try {
    const { url, strategy = 'mobile', userId } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
    const categoryParams = categories.map(c => `category=${c}`).join('&');
    const apiUrl = `${PAGESPEED_API_URL}?url=${encodeURIComponent(url)}&strategy=${strategy}&${categoryParams}`;

    // Get OAuth access token from the user's GSC connection
    let accessToken: string | null = null;
    if (userId) {
      accessToken = await getValidAccessToken(userId);
    }

    const headers: Record<string, string> = {};
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const res = await fetch(apiUrl, { cache: 'no-store', headers });

    if (!res.ok) {
      const errText = await res.text();
      console.error('PageSpeed API error:', res.status, errText);
      return NextResponse.json(
        { error: `PageSpeed API error: ${res.status}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    const lighthouseResult = data.lighthouseResult;

    if (!lighthouseResult) {
      return NextResponse.json({ error: 'No lighthouse data returned' }, { status: 500 });
    }

    const cats = lighthouseResult.categories || {};
    const audits = lighthouseResult.audits || {};

    const result = {
      url: lighthouseResult.finalUrl || url,
      fetchTime: lighthouseResult.fetchTime,
      strategy,
      scores: {
        performance: Math.round((cats.performance?.score || 0) * 100),
        accessibility: Math.round((cats.accessibility?.score || 0) * 100),
        bestPractices: Math.round((cats['best-practices']?.score || 0) * 100),
        seo: Math.round((cats.seo?.score || 0) * 100),
      },
      metrics: {
        firstContentfulPaint: audits['first-contentful-paint']?.displayValue || 'N/A',
        largestContentfulPaint: audits['largest-contentful-paint']?.displayValue || 'N/A',
        interactionToNextPaint: audits['interaction-to-next-paint']?.displayValue || 'N/A',
        totalBlockingTime: audits['total-blocking-time']?.displayValue || 'N/A',
        cumulativeLayoutShift: audits['cumulative-layout-shift']?.displayValue || 'N/A',
        speedIndex: audits['speed-index']?.displayValue || 'N/A',
        timeToInteractive: audits['interactive']?.displayValue || 'N/A',
      },
      opportunities: Object.values(audits)
        .filter((a: any) => a.details?.type === 'opportunity' && a.score !== null && a.score < 1)
        .map((a: any) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          score: a.score,
          displayValue: a.displayValue || '',
          savings: a.details?.overallSavingsMs
            ? `${Math.round(a.details.overallSavingsMs)} ms`
            : a.details?.overallSavingsBytes
              ? `${Math.round(a.details.overallSavingsBytes / 1024)} KB`
              : '',
        }))
        .sort((a: any, b: any) => (a.score || 0) - (b.score || 0))
        .slice(0, 10),
      diagnostics: Object.values(audits)
        .filter((a: any) => a.details?.type === 'table' && a.score !== null && a.score < 1 && !a.details?.overallSavingsMs)
        .map((a: any) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          displayValue: a.displayValue || '',
        }))
        .slice(0, 10),
    };

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('PageSpeed analysis error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
