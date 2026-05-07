import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
 
export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    const wpEmbed = request.nextUrl.searchParams.get('wp_embed')
    if (wpEmbed) {
      url.searchParams.set('wp_embed', wpEmbed)
    }
    return NextResponse.redirect(url)
  }
}
 
export const config = {
  matcher: '/',
}
