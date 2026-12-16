import type { NextConfig } from "next";

const firebaseProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const usingAuthEmulator = Boolean(process.env.NEXT_PUBLIC_AUTH_EMULATOR_HOST);

const nextConfig: NextConfig = {
  output: "standalone",
  // Firebase Admin and gRPC use native/dynamic requires that must not be bundled.
  serverExternalPackages: ["firebase-admin"],
  // Redirect sign-in works in every browser only when the Firebase auth handler is served from
  // the app's own domain. Set NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN to that domain in production.
  async rewrites() {
    if (!firebaseProjectId || usingAuthEmulator) return [];
    const origin = `https://${firebaseProjectId}.firebaseapp.com`;
    return [
      { source: "/__/auth/:path*", destination: `${origin}/__/auth/:path*` },
      { source: "/__/firebase/init.json", destination: `${origin}/__/firebase/init.json` },
    ];
  },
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
