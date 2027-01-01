import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  // Dev only: keep pages and API routes ready. By default idle ones are dropped after a minute, and the
  // next answer someone submits then waits seconds for a recompile.
  onDemandEntries: { maxInactiveAge: 6 * 60 * 60 * 1000, pagesBufferLength: 100 },
  // Forest, camp animations, and SIT floor map assets are large and rarely change, so browsers keep them for a week.
  headers: async () => [
    {
      source: "/forest/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    },
    {
      source: "/camps/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    },
    {
      source: "/maps/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    },
  ],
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
