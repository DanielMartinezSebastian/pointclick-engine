import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.18.131", "192.168.0.105", "100.105.191.78"],
  // Los paquetes llevan su contenido en el nombre: el navegador puede quedárselos sin volver a preguntar.
  headers: async () => [{ source: "/assets/packs/:game/:file([0-9a-f]+\\.bin)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }],
  // Las rutas y páginas que leen el disco lo hacen al compilar o solo en desarrollo: sin esto, sus funciones publicadas
  // cargarían con todas las imágenes (Vercel admite 250 MB).
  outputFileTracingExcludes: { "/**": ["./public/**/*", "./assets-src/**/*"] },
  turbopack: {
    root: path.join(__dirname, "../../"),
  },
};

export default nextConfig;
