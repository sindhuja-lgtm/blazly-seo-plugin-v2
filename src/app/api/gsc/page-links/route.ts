import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { pageUrl } = await request.json();

    if (!pageUrl) {
      return NextResponse.json({ error: 'pageUrl is required' }, { status: 400 });
    }

    const res = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BlazlySEOBot/1.0)',
        'Accept': 'text/html',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Failed to fetch page: ${res.status}` }, { status: 502 });
    }

    const html = await res.text();

    let pageDomain = '';
    try {
      pageDomain = new URL(pageUrl).hostname.replace(/^www\./, '');
    } catch {
      return NextResponse.json({ error: 'Invalid page URL' }, { status: 400 });
    }

    const linkRegex = /<a\s+[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
    const internalLinks: string[] = [];
    const externalLinks: string[] = [];
    const seenUrls = new Set<string>();

    let match;
    while ((match = linkRegex.exec(html)) !== null) {
      let href = match[1].trim();

      if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) {
        continue;
      }

      // Resolve relative URLs
      try {
        const resolved = new URL(href, pageUrl).href;
        href = resolved;
      } catch {
        continue;
      }

      // Normalize and deduplicate
      const normalizedUrl = href.split('#')[0].split('?')[0];
      if (seenUrls.has(normalizedUrl)) continue;
      seenUrls.add(normalizedUrl);

      try {
        const linkDomain = new URL(href).hostname.replace(/^www\./, '');
        if (linkDomain === pageDomain) {
          internalLinks.push(href);
        } else {
          externalLinks.push(href);
        }
      } catch {
        continue;
      }
    }

    return NextResponse.json({
      pageUrl,
      internalLinks,
      externalLinks,
      internalCount: internalLinks.length,
      externalCount: externalLinks.length,
    });
  } catch (error: any) {
    console.error('Error fetching page links:', error);
    return NextResponse.json({ error: error.message || 'Failed to analyze page' }, { status: 500 });
  }
}
