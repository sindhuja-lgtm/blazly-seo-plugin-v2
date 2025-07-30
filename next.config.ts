import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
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
    ],
  },
  experimental: {
    // This allows the PayPal SDK script to be loaded.
    // It's a security measure to prevent arbitrary scripts.
    scriptLoader: [
      {
        test: /www\.paypal\.com\/sdk\/js/,
      },
    ],
  },
};

export default nextConfig;
