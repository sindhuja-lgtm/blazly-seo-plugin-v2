
import type {NextConfig} from 'next';

/**
 * Allow the hosted app to render inside WordPress wp-admin only when you set
 * WORDPRESS_EMBED_ORIGINS (comma-separated origins, e.g. https://mysite.com,https://www.mysite.com).
 * For local WP + Next dev: WORDPRESS_EMBED_ALLOW_ANY=true (never use in production).
 */
function buildFrameAncestorsCsp(): string | null {
  if (process.env.WORDPRESS_EMBED_ALLOW_ANY === 'true') {
    return 'frame-ancestors *';
  }
  const raw = process.env.WORDPRESS_EMBED_ORIGINS?.trim();
  if (!raw) return null;
  const origins = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (!origins.length) return null;
  return `frame-ancestors 'self' ${origins.join(' ')}`;
}

const frameAncestorsCsp = buildFrameAncestorsCsp();

const nextConfig: NextConfig = {
  async headers() {
    if (!frameAncestorsCsp) return [];
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Content-Security-Policy', value: frameAncestorsCsp }],
      },
    ];
  },
  /* config options here */
  devServer: {
    port: 9002,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ibb.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'iili.io',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;

    