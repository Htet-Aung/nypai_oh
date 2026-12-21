import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  webpack: (config, { dev }) => {
    if (dev) {
      // The local SQLite file (data/quest.db) is written on every /api/state poll.
      // Without this, each write triggers a dev rebuild that cancels client navigations.
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**", "**/data/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
