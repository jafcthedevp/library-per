import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Next usa las carpetas con `@` para rutas paralelas: `/@usuario` vive en `/perfil`
  // (spec 0006). `routes.profile` construye la URL pública.
  async rewrites() {
    return [
      { source: "/@:usuario", destination: "/perfil/:usuario" },
      {
        source: "/@:usuario/:lista(seguidores|siguiendo)",
        destination: "/perfil/:usuario/:lista",
      },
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
