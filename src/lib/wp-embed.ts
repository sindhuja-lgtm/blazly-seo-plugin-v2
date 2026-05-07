/**
 * WordPress admin embed: plugin loads the app in an iframe with ?wp_embed=1.
 * We persist that in sessionStorage so redirects (login → dashboard) keep the flag.
 */

export const WP_EMBED_QUERY = 'wp_embed';
export const WP_EMBED_SESSION_KEY = 'blazly_wp_embed';

export function persistWpEmbedFromSearchParams(
  searchParams: { get(name: string): string | null },
): void {
  if (typeof window === 'undefined') return;
  const v = searchParams.get(WP_EMBED_QUERY);
  if (v === '1' || v === 'true') {
    sessionStorage.setItem(WP_EMBED_SESSION_KEY, '1');
  }
}

export function isWpEmbedSession(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(WP_EMBED_SESSION_KEY) === '1';
}

/** Append wp_embed=1 if the user arrived from the WordPress iframe flow. */
export function mergeWpEmbedIntoParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  if (isWpEmbedSession()) {
    next.set(WP_EMBED_QUERY, '1');
  }
  return next;
}
