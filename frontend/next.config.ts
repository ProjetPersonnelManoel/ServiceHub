import type { NextConfig } from "next";

// URL du backend Express (côté serveur uniquement).
// Attention : les rewrites sont calculés au BUILD. Avec Docker, BACKEND_URL doit donc
// être connu pendant "npm run build" (voir ARG dans le Dockerfile), pas seulement au lancement.
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3001";

// En-têtes de sécurité ajoutés à toutes les réponses (l'API a déjà les siens grâce à Helmet)
const SECURITY_HEADERS = [
  // Interdit d'afficher le site dans une iframe d'un autre site (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HTTPS obligatoire pendant 1 an (ignoré par les navigateurs tant que le site est en HTTP)
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  // Pas de bannière "X-Powered-By: Next.js"
  poweredByHeader: false,

  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },

  // Produit .next/standalone : un server.js avec seulement les dépendances utiles (image Docker légère)
  output: "standalone",

  // Le navigateur appelle /api/... sur Next, qui relaie vers Express.
  // Même origine : le cookie httpOnly est posé sur le domaine du frontend (pas de CORS).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
