import type { NextConfig } from "next";

const development = process.env.NODE_ENV === "development";
const demo = development && process.env.SUC_LOCAL_DEMO === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(development && { distDir: ".next-dev" }),
  ...(demo && {
    distDir: process.env.SUC_DEMO_TEST === "1" ? ".next-demo-test" : ".next-demo",
    devIndicators: false as const,
  }),
  ...((demo || process.env.SUC_LOW_DISK === "1") && {
    webpack(config) {
      config.cache = { type: "memory" };
      return config;
    },
  }),
  serverExternalPackages: ["bcryptjs"],
  experimental: {
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
