import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/nemo', destination: '/nemo.html' }];
  },
};

export default nextConfig;
