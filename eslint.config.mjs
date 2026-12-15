import { readdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import tailwind from "eslint-plugin-tailwindcss";

const rootDir = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: rootDir });

const modules = readdirSync(`${rootDir}/src/modules`, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const frameworkImports = [
  { group: ["next", "next/*", "react", "react/*", "react-dom", "react-dom/*"], message: "application/ and ports/ are pure TypeScript: no framework import." },
  { group: ["@prisma/client", "@prisma/client/*", "@/shared/persistence", "@/shared/persistence/*"], message: "Prisma is only allowed in adapters/out/." },
  { group: ["**/adapters", "**/adapters/**"], message: "application/ and ports/ must not depend on adapters." },
];

const otherModuleInternals = (current) =>
  modules
    .filter((name) => name !== current)
    .flatMap((name) => [
      `@/modules/${name}/application`,
      `@/modules/${name}/application/**`,
      `@/modules/${name}/adapters/out`,
      `@/modules/${name}/adapters/out/**`,
      `../**/${name}/application/**`,
      `../**/${name}/adapters/**`,
    ]);

const moduleBoundaries = modules.map((name) => ({
  files: [`src/modules/${name}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: otherModuleInternals(name),
            message: `Module "${name}" may only use the public ports of other modules.`,
          },
        ],
      },
    ],
  },
}));

const pureLayers = modules.map((name) => ({
  files: [`src/modules/${name}/application/**/*.ts`, `src/modules/${name}/ports/**/*.ts`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          ...frameworkImports,
          { group: otherModuleInternals(name), message: `Module "${name}" may only use the public ports of other modules.` },
        ],
      },
    ],
    "no-restricted-globals": ["error", { name: "process", message: "Inject configuration through a port." }],
    "no-restricted-syntax": [
      "error",
      { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: "Use the injected Clock port." },
      { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "Use the injected Clock port." },
    ],
  },
}));

// The kernel is shared by every module: pure TypeScript, no framework, no Prisma, no environment (the clock
// implementation is the one place allowed to read the date).
const pureKernel = {
  files: ["src/shared/kernel/**/*.ts"],
  rules: {
    "no-restricted-imports": ["error", { patterns: [...frameworkImports, { group: ["@/modules/**"], message: "The kernel must not depend on a module." }] }],
    "no-restricted-globals": ["error", { name: "process", message: "Inject configuration through a port." }],
  },
};

// Pages, layouts and route handlers are left-hand adapters: they reach the data through the composition root only.
const appLayer = {
  files: ["src/app/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": ["error", { patterns: [{ group: ["@prisma/client", "@prisma/client/*", "@/shared/persistence", "@/shared/persistence/*"], message: "Prisma stays in adapters/out/: go through the composition root." }] }],
  },
};

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "maquette/**",
      "graphic_charter/**",
      ".data/**",
      ".claude/worktrees/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
      "src/styles/ltdd-tailwind-preset.cjs",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  ...tailwind.configs["flat/recommended"],
  {
    settings: {
      tailwindcss: { config: `${rootDir}/tailwind.config.ts`, callees: ["cn", "clsx"] },
    },
    rules: {
      "tailwindcss/no-arbitrary-value": "error",
      "tailwindcss/no-custom-classname": "off",
      "no-console": "error",
      "no-debugger": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
  {
    files: ["scripts/**/*.mjs", "prisma/seed/**/*.ts", "src/modules/*/adapters/in/cli/**/*.ts"],
    rules: { "no-console": "off" },
  },
  ...moduleBoundaries,
  ...pureLayers,
  pureKernel,
  appLayer,
];

export default config;
