// El juego vive en gamehub.family/cronos (rewrite del hub que conserva el prefijo) y también en su propio dominio.
/** @type {import('next').NextConfig} */
export default {
  basePath: "/cronos",
  // El hub usa barra final y el rewrite la quita: sin esto habría un bucle de redirecciones
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      { source: "/", destination: "/cronos", basePath: false, permanent: false },
      { source: "/sala/:codigo", destination: "/cronos/sala/:codigo", basePath: false, permanent: false },
      { source: "/api/:ruta*", destination: "/cronos/api/:ruta*", basePath: false, permanent: false },
    ];
  },
};
