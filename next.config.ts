import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  // The temporary preview database loads its .wasm/.data files at runtime, so they must ship with the functions.
  outputFileTracingIncludes: {
    '/*': ['./node_modules/@electric-sql/pglite/dist/*.{js,cjs,wasm,data}'],
  },
  async redirects() {
    return [
      { source: '/home', destination: '/', permanent: false },
      { source: '/live-music', destination: '/events', permanent: false },
      { source: '/book', destination: '/booking', permanent: false },
      { source: '/parties', destination: '/booking#private', permanent: false },
      { source: '/about', destination: '/our-story', permanent: false },
      { source: '/visit', destination: '/contact', permanent: false },
      { source: '/reservations', destination: '/booking', permanent: false },
      { source: '/private-parties', destination: '/booking#private', permanent: false },
      { source: '/spaces', destination: '/our-spaces', permanent: false },
      { source: '/gallery', destination: '/our-spaces', permanent: false },
      { source: '/jobs', destination: '/contact?topic=Jobs#message', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      { source: '/img/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/vendor/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, immutable' }] },
    ];
  },
};
export default config;
