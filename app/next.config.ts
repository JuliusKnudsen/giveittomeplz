import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Firebase Admin and gRPC use native/dynamic requires that must not be bundled.
  serverExternalPackages: ["firebase-admin"],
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
