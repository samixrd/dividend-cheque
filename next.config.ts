import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      { source: "/.well-known/actions.json", destination: "/api/actions/discovery" },
    ];
  },
};
export default nextConfig;
