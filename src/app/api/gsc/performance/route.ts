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
    const { userId, propertyUrl, startDate, endDate, dimensions, rowLimit } = await request.json();

    if (!userId || !propertyUrl || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'userId, propertyUrl, startDate, and endDate are required' },
        { status: 400 }
      );
    }

    const connection = await getGSCConnection(userId);
    if (!connection) {
      return NextResponse.json({ error: 'No GSC connection found' }, { status: 404 });
    }

    const accessToken = await getValidAccessToken(connection);

    const dims = dimensions || ['query', 'page'];
    const limit = rowLimit || 1000;

    // Find original property URL for API calls (sc-domain: format)
    const property = connection.properties?.find((p: any) => p.propertyUrl === propertyUrl);
    const apiPropertyUrl = property?.originalPropertyUrl || propertyUrl;
    const encodedUrl = encodeURIComponent(apiPropertyUrl);

    const apiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodedUrl}/searchAnalytics/query`;

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        startDate,
        endDate,
        dimensions: dims,
        rowLimit: limit,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('GSC performance API error:', res.status, errText);
      return NextResponse.json(
        { error: `GSC API error (${res.status}): ${errText}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    const rows = data.rows || [];

    const performanceData = rows.map((row: any) => {
      const keys = row.keys || [];
      const queryIndex = dims.indexOf('query');
      const pageIndex = dims.indexOf('page');
      const deviceIndex = dims.indexOf('device');
      const countryIndex = dims.indexOf('country');

      return {
        query: queryIndex >= 0 ? keys[queryIndex] : undefined,
        page: pageIndex >= 0 ? keys[pageIndex] : undefined,
        device: deviceIndex >= 0 ? keys[deviceIndex] : undefined,
        country: countryIndex >= 0 ? keys[countryIndex] : undefined,
        clicks: row.clicks || 0,
        impressions: row.impressions || 0,
        ctr: row.ctr || 0,
        position: row.position || 0,
      };
    });

    return NextResponse.json({ data: performanceData, totalRows: rows.length });
  } catch (error: any) {
    console.error('Error fetching GSC performance:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
