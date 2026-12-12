import type { NextConfig } from "next";
import { widgetCorsHeaders } from "./lib/embed/cors";

const nextConfig: NextConfig = {
  // The embeddable widget (public/widget/) runs on other sites.
  async headers() {
    return widgetCorsHeaders();
  },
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
