import { NextResponse } from 'next/server';
import { saveGSCConnection } from '@/lib/firebase/firestoreService';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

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

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state'); // userId
    const error = url.searchParams.get('error');

    if (error) {
      console.error('GSC OAuth error:', error);
      return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=access_denied', request.url));
    }

    if (!code || !state) {
      return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=missing_params', request.url));
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      console.error('Missing Google OAuth credentials');
      return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=config_error', request.url));
    }

    const origin = url.origin;
    const redirectUri = `${origin}/api/gsc/callback`;

    // Exchange authorization code for tokens
    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const tokenError = await tokenResponse.json().catch(() => ({}));
      console.error('Token exchange failed:', tokenError);
      return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=token_exchange_failed', request.url));
    }

    const tokenData = await tokenResponse.json();
    const { access_token, refresh_token, expires_in } = tokenData;

    if (!access_token || !refresh_token) {
      console.error('Missing tokens in response:', { hasAccess: !!access_token, hasRefresh: !!refresh_token });
      return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=no_tokens', request.url));
    }

    // Get user email from Google
    const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    let email = '';
    if (userInfoResponse.ok) {
      const userInfo = await userInfoResponse.json();
      email = userInfo.email || '';
    }

    // Fetch GSC properties
    const sitesResponse = await fetch('https://www.googleapis.com/webmasters/v3/sites', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    let properties: any[] = [];
    if (sitesResponse.ok) {
      const sitesData = await sitesResponse.json();
      const sites = sitesData.siteEntry || [];
      properties = sites.map((site: any) => {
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
    }

    const expiresAt = new Date(Date.now() + (expires_in || 3600) * 1000);

    // Save connection to Firestore
    await saveGSCConnection(state, {
      userId: state,
      email,
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt,
      properties,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return NextResponse.redirect(new URL('/dashboard/integrations?gsc_success=true', request.url));
  } catch (error: any) {
    console.error('GSC callback error:', error);
    return NextResponse.redirect(new URL('/dashboard/integrations?gsc_error=unknown', request.url));
  }
}
