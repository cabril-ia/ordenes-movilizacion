import type { NextConfig } from "next";

// =====================================================
// CABECERAS DE SEGURIDAD
// =====================================================
// Se envían en todas las respuestas de la app.

const esDesarrollo = process.env.NODE_ENV !== "production";

// Supabase: la app solo se conecta a su propio proyecto.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : "https://*.supabase.co";
const supabaseWs = supabase.replace(/^http/, "ws");

// Content-Security-Policy: de dónde puede cargar cosas la página.
// 'unsafe-inline' en scripts lo necesita Next.js para arrancar la página;
// 'unsafe-eval' solo en desarrollo (recarga en caliente).
const politicaContenido = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${esDesarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs}${esDesarrollo ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nadie puede meter la app dentro de otra página (clickjacking).
  "frame-ancestors 'none'",
].join("; ");

const cabecerasSeguridad = [
  { key: "Content-Security-Policy", value: politicaContenido },
  // Lo mismo que frame-ancestors, para navegadores antiguos.
  { key: "X-Frame-Options", value: "DENY" },
  // El navegador no "adivina" el tipo de los archivos.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // No enviar la dirección completa de la app a otros sitios.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La app no usa cámara, micrófono ni ubicación.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  // Usar siempre HTTPS (los navegadores lo ignoran en http://localhost).
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // No anunciar "X-Powered-By: Next.js".
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: cabecerasSeguridad }];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // exceljs se carga directo desde node_modules (no se empaqueta).
  serverExternalPackages: ["exceljs"],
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
