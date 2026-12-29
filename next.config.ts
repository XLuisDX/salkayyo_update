import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { PHOTO_WIDTHS } from "./src/lib/photos";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const noindexPaths = [
  'admin/:path*',
  'cart',
  'checkout',
  'orders/:path*',
  'profile',
  'recipients/:path*',
  'wishlist',
  'login',
  'register',
  'forgot-password',
  'verify-email',
];

const nextConfig: NextConfig = {
  images: {
    // Photos are resized by our own /img route instead of Vercel, whose monthly
    // quota ran out and left new products without a photo (see lib/photos.ts).
    loader: 'custom',
    loaderFile: './src/lib/photo-loader.ts',
    deviceSizes: PHOTO_WIDTHS.filter((width) => width >= 640),
    imageSizes: PHOTO_WIDTHS.filter((width) => width < 640),
  },
  async headers() {
    return noindexPaths.map((path) => ({
      source: `/:locale/${path}`,
      headers: [
        {
          key: 'X-Robots-Tag',
          value: 'noindex, nofollow',
        },
      ],
    }));
  },
};

export default withNextIntl(nextConfig);
