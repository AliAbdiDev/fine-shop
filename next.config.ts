import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ['msw', '@mswjs/interceptors'],
  images: {
    formats: ['image/webp'],
    qualities: [75, 85],
    maximumDiskCacheSize: 500 * 1024 * 1024, // 500 MB cap
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 's3.us-east-005.backblazeb2.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost', // for local development with Docker
        port: '8080',
        pathname: '/**',
      },
      {
        protocol: 'http', // this temp
        hostname: 'localhost',
        port: '',
        pathname: '/**',
      },
    ],
  },
  typedRoutes: true,
  async headers() {
    return [
      {
        source: '/(.*)', // all of routes
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' }
        ],
      },
    ]
  },
};

export default nextConfig;
