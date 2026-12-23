process.env.NEXT_IGNORE_INCORRECT_LOCKFILE = "1";
const isProd = process.env.NODE_ENV === "production";

export const DEFAULT_FIREBASE_AUTH_PROXY_HOST = "smartstudy-ai-52a32.firebaseapp.com";

export function resolveFirebaseAuthProxyHost(
  rawTarget = process.env.FIREBASE_AUTH_PROXY_TARGET
) {
  const candidate =
    (typeof rawTarget === "string" ? rawTarget.trim().toLowerCase() : "") ||
    DEFAULT_FIREBASE_AUTH_PROXY_HOST;

  // Guard strictly against self-proxy loops (e.g. out-stand.vercel.app) or malformed hosts.
  if (
    candidate.includes("://") ||
    candidate.includes("/") ||
    candidate.includes("?") ||
    candidate.includes("#") ||
    candidate === "out-stand.vercel.app" ||
    !candidate.endsWith(".firebaseapp.com") ||
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.firebaseapp\.com$/.test(candidate)
  ) {
    throw new Error(
      `[next.config] Invalid FIREBASE_AUTH_PROXY_TARGET "${candidate}". Expected a "*.firebaseapp.com" host such as "${DEFAULT_FIREBASE_AUTH_PROXY_HOST}".`
    );
  }

  return candidate;
}

function buildContentSecurityPolicy(frameAncestorsDirective) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://checkout.razorpay.com https://apis.google.com https://accounts.google.com https://www.gstatic.com https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com https://firebasestorage.googleapis.com https://cdn.razorpay.com",
    "media-src 'self' blob:",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.googleapis.com https://accounts.google.com https://docs.google.com https://*.firebaseio.com https://*.firebaseapp.com https://api.razorpay.com https://lumberjack.razorpay.com https://lumberjack-cx.razorpay.com https://vitals.vercel-insights.com",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.firebaseapp.com https://accounts.google.com https://docs.google.com https://drive.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com",
    frameAncestorsDirective,
  ].join("; ");
}

const contentSecurityPolicy = buildContentSecurityPolicy("frame-ancestors 'none'");
const firebaseAuthIframeCsp = buildContentSecurityPolicy("frame-ancestors 'self'");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    dangerouslyAllowSVG: false,
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
    ],
  },
  async rewrites() {
    const authProxyHost = resolveFirebaseAuthProxyHost(
      process.env.FIREBASE_AUTH_PROXY_TARGET
    );
    return [
      {
        source: "/__/auth/:path*",
        destination: `https://${authProxyHost}/__/auth/:path*`,
      },
      {
        source: "/__/firebase/init.json",
        destination: "/api/auth/firebase-init",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
        ],
      },
      {
        // Firebase Auth JS SDK mounts /__/auth/iframe inside a same-origin iframe
        // when authDomain is proxied through out-stand.vercel.app.
        source: "/__/auth/iframe",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: firebaseAuthIframeCsp,
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
