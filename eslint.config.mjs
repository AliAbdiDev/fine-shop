import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettierConfig from "eslint-config-prettier";
import eslintPluginImport from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";

const config = [
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"] },
  js.configs.recommended,
  ...nextVitals,
  ...nextTs,

  {
    plugins: {
      import: eslintPluginImport,
      "unused-imports": unusedImports,
    },
    settings: {
      "import/resolver": { typescript: true, node: true },
    },

    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          args: "after-used",
          argsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "import/order": [
        "warn",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            ["parent", "sibling", "index"],
            "type",
          ],
          pathGroups: [
            { pattern: "react", group: "external", position: "before" },
            { pattern: "react-dom", group: "external", position: "before" },
            { pattern: "next", group: "external", position: "before" },
            { pattern: "next/**", group: "external", position: "before" },
            { pattern: "@/core/**", group: "internal", position: "before" },
            {
              pattern: "@/core/features/**",
              group: "internal",
              position: "after",
            },
          ],
          pathGroupsExcludedImportTypes: ["builtin"],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            // ====================  Core ====================
            {
              target: "./src/core/*",
              from: "./src/core/features/**",
              message: "Core layer cannot import from features.",
            },
            {
              target: "./src/core/features/*/utils/**",
              from: ["./src/core/**/state/**", "./src/core/**/components/**"],
              message: "Utils must be pure.",
            },
            {
              target: "./src/core/components/ui/**",
              from: ["./src/core/features/**", "./src/core/**/state/**"],
              message: "Core UI cannot import from features or state.",
            },

            // ====================  Services ====================
            {
              target: "./src/core/services/domains/*/*-queries.ts",
              from: [
                "./src/core/services/domains/*/*-cache.ts",
                "./src/core/services/shared/cache-tags.ts",
                "./src/core/services/shared/cookies.ts",
              ],
              message:
                "Client service queries (*-queries.ts) cannot import server-only cache, tag, or cookie modules.",
            },
            {
              target: "./src/core/services/domains/*/*-cache.ts",
              from: "./src/core/services/domains/*/*-queries.ts",
              message:
                "Server cache modules (*-cache.ts) cannot import client query hooks (*-queries.ts).",
            },
            {
              target: "./src/core/services/domains/*/*-api.ts",
              from: [
                "./src/core/services/domains/*/*-queries.ts",
                "./src/core/services/domains/*/*-cache.ts",
                "./src/core/services/domains/*/*-actions.ts",
                "./src/core/services/shared/cache-tags.ts",
                "./src/core/services/shared/cookies.ts",
                "./src/core/services/shared/revalidate-actions.ts",
              ],
              message:
                "Pure domain API modules (*-api.ts) must stay runtime-agnostic.",
            },
            {
              target: "./src/core/services/domains/*/*-keys.ts",
              from: [
                "./src/core/services/domains/*/*-queries.ts",
                "./src/core/services/domains/*/*-cache.ts",
                "./src/core/services/domains/*/*-actions.ts",
                "./src/core/services/shared/cache-tags.ts",
                "./src/core/services/shared/cookies.ts",
                "./src/core/services/shared/revalidate-actions.ts",
              ],
              message:
                "Pure domain key modules (*-keys.ts) must stay runtime-agnostic.",
            },
            {
              target: "./src/core/services/domains/*/*-types.ts",
              from: [
                "./src/core/services/domains/*/*-queries.ts",
                "./src/core/services/domains/*/*-cache.ts",
                "./src/core/services/domains/*/*-actions.ts",
                "./src/core/services/shared/cache-tags.ts",
                "./src/core/services/shared/cookies.ts",
                "./src/core/services/shared/revalidate-actions.ts",
              ],
              message:
                "Pure domain type modules (*-types.ts) must stay runtime-agnostic.",
            },

            // ====================  Features (Fractal Boundaries) ====================
            {
              target: "./src/core/features/shop/**",
              from: [
                "./src/core/features/admin/**",
                "./src/core/features/signin/**",
              ],
              message:
                "Feature 'shop' cannot import from other features ('admin' or 'signin').",
            },
            {
              target: "./src/core/features/admin/**",
              from: [
                "./src/core/features/shop/**",
                "./src/core/features/signin/**",
              ],
              message:
                "Feature 'admin' cannot import from other features ('shop' or 'signin').",
            },
            {
              target: "./src/core/features/signin/**",
              from: [
                "./src/core/features/shop/**",
                "./src/core/features/admin/**",
              ],
              message:
                "Feature 'signin' cannot import from other features ('shop' or 'admin').",
            },

            // Shop sub-features: shared cannot depend on slices, slices cannot cross-import
            {
              target: "./src/core/features/shop/shared/**",
              from: [
                "./src/core/features/shop/shop-explore/**",
                "./src/core/features/shop/product-detail/**",
                "./src/core/features/shop/profile/**",
                "./src/core/features/shop/cart/**",
                "./src/core/features/shop/landing/**",
              ],
              message:
                "Shop shared modules cannot import from shop sub-feature slices.",
            },
            {
              target: "./src/core/features/shop/shop-explore/**",
              from: [
                "./src/core/features/shop/product-detail/**",
                "./src/core/features/shop/profile/**",
                "./src/core/features/shop/cart/**",
                "./src/core/features/shop/landing/**",
              ],
              message:
                "Shop slices cannot cross-import each other; use shop/shared or core.",
            },
            {
              target: "./src/core/features/shop/product-detail/**",
              from: [
                "./src/core/features/shop/shop-explore/**",
                "./src/core/features/shop/profile/**",
                "./src/core/features/shop/cart/**",
                "./src/core/features/shop/landing/**",
              ],
              message:
                "Shop slices cannot cross-import each other; use shop/shared or core.",
            },
            {
              target: "./src/core/features/shop/profile/**",
              from: [
                "./src/core/features/shop/shop-explore/**",
                "./src/core/features/shop/product-detail/**",
                "./src/core/features/shop/cart/**",
                "./src/core/features/shop/landing/**",
              ],
              message:
                "Shop slices cannot cross-import each other; use shop/shared or core.",
            },
            {
              target: "./src/core/features/shop/cart/**",
              from: [
                "./src/core/features/shop/shop-explore/**",
                "./src/core/features/shop/product-detail/**",
                "./src/core/features/shop/profile/**",
                "./src/core/features/shop/landing/**",
              ],
              message:
                "Shop slices cannot cross-import each other; use shop/shared or core.",
            },
            {
              target: "./src/core/features/shop/landing/**",
              from: [
                "./src/core/features/shop/shop-explore/**",
                "./src/core/features/shop/product-detail/**",
                "./src/core/features/shop/profile/**",
                "./src/core/features/shop/cart/**",
              ],
              message:
                "Shop slices cannot cross-import each other; use shop/shared or core.",
            },

            // Admin sub-features: shared cannot depend on slices, slices cannot cross-import
            {
              target: "./src/core/features/admin/shared/**",
              from: [
                "./src/core/features/admin/products/**",
                "./src/core/features/admin/users/**",
                "./src/core/features/admin/profile/**",
              ],
              message:
                "Admin shared modules cannot import from admin sub-feature slices.",
            },
            {
              target: "./src/core/features/admin/products/**",
              from: [
                "./src/core/features/admin/users/**",
                "./src/core/features/admin/profile/**",
              ],
              message:
                "Admin slices cannot cross-import each other; use admin/shared or core.",
            },
            {
              target: "./src/core/features/admin/users/**",
              from: [
                "./src/core/features/admin/products/**",
                "./src/core/features/admin/profile/**",
              ],
              message:
                "Admin slices cannot cross-import each other; use admin/shared or core.",
            },
            {
              target: "./src/core/features/admin/profile/**",
              from: [
                "./src/core/features/admin/products/**",
                "./src/core/features/admin/users/**",
              ],
              message:
                "Admin slices cannot cross-import each other; use admin/shared or core.",
            },

            // ====================  Features (Purity & Entrypoints) ====================
            {
              target: "./src/core/features/**/utils/**",
              from: [
                "./src/core/features/**/*.tsx",
                "./src/core/features/**/use*.ts",
                "./src/core/features/**/state/**",
                "./src/core/features/**/*store*.ts",
              ],
              message:
                "Feature utils must be pure (cannot import from UI components, hooks, or state).",
            },
            {
              target: "./src/core/features/**/*-utils.ts",
              from: [
                "./src/core/features/**/*.tsx",
                "./src/core/features/**/use*.ts",
                "./src/core/features/**/state/**",
                "./src/core/features/**/*store*.ts",
              ],
              message:
                "Feature *-utils.ts modules must be pure (cannot import from UI components, hooks, or state).",
            },
            {
              target: "./src/core/features/**/*SearchParams.ts",
              from: [
                "./src/core/features/**/*.tsx",
                "./src/core/features/**/use*.ts",
                "./src/core/features/**/state/**",
              ],
              message:
                "Feature search param schemas must stay pure and runtime-safe.",
            },
            {
              target: "./src/core/features/**/*Palette.ts",
              from: [
                "./src/core/features/**/*.tsx",
                "./src/core/features/**/use*.ts",
                "./src/core/features/**/state/**",
              ],
              message:
                "Feature palette/data constants must stay pure.",
            },
            {
              target: "./src/core/features/**/*-data.ts",
              from: [
                "./src/core/features/**/*.tsx",
                "./src/core/features/**/use*.ts",
                "./src/core/features/**/state/**",
              ],
              message:
                "Feature static data modules must stay pure.",
            },
            {
              target: "./src/core/features/**/use*.ts",
              from: "./src/core/features/**/*.tsx",
              message:
                "Feature hooks cannot import UI (.tsx) components.",
            },
            {
              target: "./src/app/**",
              from: [
                "./src/core/features/shop/shop-explore/ExploreCatalog.tsx",
                "./src/core/features/shop/shop-explore/FilterPanel.tsx",
                "./src/core/features/shop/shop-explore/useExploreFilters.ts",
                "./src/core/features/shop/shop-explore/colorPalette.ts",
              ],
              message:
                "Import shop-explore UI via its index entrypoint (use filterSearchParams only for server metadata).",
            },
          ],
        },
      ],
    },
  },

  prettierConfig,
];

export default config;
