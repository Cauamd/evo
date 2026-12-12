import type { NextConfig } from "next";

// Cabeçalhos de segurança de todas as páginas. As páginas públicas de link (/r, /o, /recibo) ainda
// escondem de onde o visitante veio (o código do link não pode vazar por Referer).
const seguranca = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [
      { source: "/:path*", headers: [...seguranca, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] },
      ...["/r/:path*", "/o/:path*", "/recibo/:path*"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      })),
    ];
  },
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
