import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Separate output folder for the local end-to-end run, so it never clobbers the normal build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // @base-org/account's node entry pulls @coinbase/cdp-sdk, whose optional x402 extras aren't installed. Keep it out of the server bundle.
  serverExternalPackages: ["@base-org/account", "@coinbase/cdp-sdk"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
