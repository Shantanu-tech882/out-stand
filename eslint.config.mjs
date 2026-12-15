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
];

export default eslintConfig;
