import type { NextConfig } from 'next';

// Messages only previews pages under 1 MB, and the book is larger, so link
// previews get a small page with the same tags at the book's address.
// https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages
const previewReaders = '(?:WhatsApp/.*|.*(?:facebookexternalhit|Facebot|Twitterbot).*)';

const nextConfig: NextConfig = {
  rewrites: async () => ({
    beforeFiles: [
      {
        source: '/read/592b56ff4da8.html',
        has: [{ type: 'header', key: 'user-agent', value: previewReaders }],
        destination: '/read/592b56ff4da8-preview.html',
      },
    ],
    afterFiles: [{ source: '/nemo', destination: '/nemo.html' }],
    fallback: [],
  }),
};

export default nextConfig;
