import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      "node_modules/**",
      "apps/mobile/**",
      "dataconnect-generated/**",
      "next-env.d.ts",
    ],
  },
  {
    rules: {
      "@next/next/no-page-custom-font": "off",
      // React Compiler is not enabled; keep classic hooks rules strict without compiler-only constraints
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  {
    files: [
      "components/**/*.{ts,tsx}",
      "app/**/*client*.{ts,tsx}",
      "app/(auth)/**/*.{ts,tsx}",
      "app/(app)/settings/page.tsx",
      "app/(app)/error.tsx",
      "app/error.tsx",
      "app/global-error.tsx",
      "app/not-found.tsx",
      "app/offline/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/firebase/admin",
                "**/lib/firebase/admin",
                "@/lib/prisma",
                "**/lib/prisma",
                "@/lib/db/prisma",
                "**/lib/db/prisma",
                "@/lib/billing/payment-service",
                "**/lib/billing/payment-service",
                "@/lib/ai/credit-engine",
                "**/lib/ai/credit-engine",
                "@/lib/ai/subscription-engine",
                "**/lib/ai/subscription-engine",
                "@/lib/rate-limiter",
                "**/lib/rate-limiter",
                "firebase-admin",
                "firebase-admin/*",
              ],
              message:
                "Server-only infrastructure modules cannot be imported into client components.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
