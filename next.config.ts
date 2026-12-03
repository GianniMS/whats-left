import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (the local-dev Postgres) ships WASM that must load from node_modules.
  serverExternalPackages: ["@electric-sql/pglite"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
