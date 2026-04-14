import { NextResponse } from 'next/server';
import { getGSCConnection, saveGSCConnection } from '@/lib/firebase/firestoreService';

function normalizePropertyUrl(propertyUrl: string): string {
  if (propertyUrl.startsWith('sc-domain:')) {
    return `https://${propertyUrl.replace('sc-domain:', '')}`;
  } else if (!propertyUrl.startsWith('http://') && !propertyUrl.startsWith('https://')) {
    return `https://${propertyUrl}`;
  } else if (propertyUrl.startsWith('http://')) {
    return propertyUrl.replace('http://', 'https://');
  }
  return propertyUrl.replace(/\/$/, '');
}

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
  if (!connection.refreshToken) throw new Error('No refresh token available. Please reconnect.');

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
  const newAccessToken = data.access_token;
  const expiresIn = data.expires_in || 3600;

  await saveGSCConnection(connection.userId, {
    accessToken: newAccessToken,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
    ...(data.refresh_token ? { refreshToken: data.refresh_token } : {}),
  });

  return newAccessToken;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const userId = url.searchParams.get('userId');
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const connection = await getGSCConnection(userId);
    if (!connection) {
      return NextResponse.json({ error: 'No GSC connection found' }, { status: 404 });
    }

    const accessToken = await getValidAccessToken(connection);

    const res = await fetch('https://www.googleapis.com/webmasters/v3/sites', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json({ error: `Failed to fetch properties: ${err}` }, { status: res.status });
    }

    const data = await res.json();
    const sites = data.siteEntry || [];

    const properties = sites.map((site: any) => {
      const originalUrl = site.siteUrl;
      const normalizedUrl = normalizePropertyUrl(originalUrl);
      return {
        propertyUrl: normalizedUrl,
        propertyType: originalUrl.startsWith('sc-domain:') ? 'domain' : 'url-prefix',
        verified: true,
        connectedAt: new Date().toISOString(),
        ...(originalUrl.startsWith('sc-domain:') ? { originalPropertyUrl: originalUrl } : {}),
      };
    });

    await saveGSCConnection(userId, { properties });

    return NextResponse.json({ properties });
  } catch (error: any) {
    console.error('Error fetching GSC properties:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
