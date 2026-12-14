import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/research/studio",
      headers: [
        { key: "Content-Security-Policy", value: "img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; connect-src 'self'" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
      ],
    }];
  },
  async redirects() {
    return [{ source: "/", destination: "/research", permanent: false }];
  },
};

export default nextConfig;
