import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Pacotes do monorepo estão em TypeScript puro; o Next compila junto.
  transpilePackages: ["@evo/core", "@evo/data", "@evo/ui-tokens"],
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
