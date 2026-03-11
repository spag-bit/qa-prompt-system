import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No API routes in frontend — all API calls go to backend at NEXT_PUBLIC_API_URL
  reactStrictMode: true,
  output: "standalone",
};

export default nextConfig;
