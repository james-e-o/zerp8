/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        // NOTE: your edge functions live on taqvdspohwdooaphrgrq.supabase.co. This host is a
        // different project. If images are stored in the current project's Storage, add its
        // hostname here too, or next/image will refuse to load them.
        hostname: 'gzqaoupdixaqsdjgzlid.supabase.co',
      },
    ],
  },
  allowedDevOrigins: [
    '192.168.1.204',
    '192.168.43.202',
    '192.168.142.204',
    '192.168.0.157',
    '192.168.0.156',
    '192.168.107.204',
    '192.168.137.1'
  ],
  async redirects() {
    return [
      // The username left the URL. Old bookmarks and already-sent emails keep working.
      // Temporary (307) on purpose while you test; switch to permanent: true later.
      { source: '/users', destination: '/dashboard', permanent: false },
      { source: '/users/:u/:path*', destination: '/dashboard/:path*', permanent: false },

      {
        source: '/dashboard/company/:companyId/branches/:branchId/modules/purchases',
        destination: '/dashboard/company/:companyId/branches/:branchId/modules/procurement',
        permanent: false,
      },
      {
        source: '/dashboard/company/:companyId/branches/:branchId/modules/purchases/:path*',
        destination: '/dashboard/company/:companyId/branches/:branchId/modules/procurement/:path*',
        permanent: false,
      },
    ]
  },
};

export default nextConfig;