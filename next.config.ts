import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // El layout raíz vive en `[lang]` (spec 0011): el 404 de una dirección sin ruta necesita
  // su propia página, `global-not-found.tsx`.
  experimental: { globalNotFound: true },
  // Next usa las carpetas con `@` para rutas paralelas: `/@usuario` vive en `/perfil`
  // (spec 0006). `routes.profile` construye la URL pública.
  async rewrites() {
    return [
      { source: "/:lang/@:usuario", destination: "/:lang/perfil/:usuario" },
      {
        source: "/:lang/@:usuario/:lista(seguidores|siguiendo)",
        destination: "/:lang/perfil/:usuario/:lista",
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
