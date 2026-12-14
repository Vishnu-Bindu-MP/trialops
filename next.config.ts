import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Content Security Policy: where the browser may load things from.
// Everything must come from TrialOps itself ('self').
const csp = [
  "default-src 'self'",
  // Next.js needs inline scripts; dev mode also needs eval for hot reload
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // Dev mode uses a websocket for live reload
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "frame-ancestors 'none'", // no one may put TrialOps inside their site
  "base-uri 'self'",
  "form-action 'self'", // forms can only submit to TrialOps
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Stops "clickjacking" (hiding TrialOps inside another page)
  { key: "X-Frame-Options", value: "DENY" },
  // Browser must trust the file type we send, not guess it
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Don't leak full page addresses to other websites
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // TrialOps never needs the camera, microphone or location
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Always use HTTPS (2 years)
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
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
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;