import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { compile } from "tailwindcss";
import ts from "typescript";

import {
  DEFAULT_CONFIG_PATH,
  DEFAULT_OUTPUT_PATH,
  generateBreakpointsCss,
  syncBreakpoints,
  validateBreakpointConfig,
} from "./sync-breakpoints.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const VALID_CONFIG = {
  baseFontSizePx: 16,
  breakpoints: {
    "mobile-lg": 480,
    "tablet-sm": 640,
    tablet: 768,
    laptop: 1024,
    desktop: 1280,
    wide: 1536,
  },
  defaultMobile: "tablet",
};

test("validateBreakpointConfig accepts valid ascending config", () => {
  assert.deepEqual(validateBreakpointConfig(VALID_CONFIG), VALID_CONFIG);
});

test("validateBreakpointConfig rejects invalid configs", () => {
  assert.throws(() => validateBreakpointConfig(null), /plain object/);
  assert.throws(
    () => validateBreakpointConfig({ ...VALID_CONFIG, baseFontSizePx: 0 }),
    /baseFontSizePx/,
  );
  assert.throws(
    () => validateBreakpointConfig({ ...VALID_CONFIG, breakpoints: {} }),
    /at least one entry/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        breakpoints: { initial: 480 },
        defaultMobile: "initial",
      }),
    /Invalid breakpoint key/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        breakpoints: { Tablet: 768 },
        defaultMobile: "Tablet",
      }),
    /Invalid breakpoint key/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        breakpoints: { tablet: 768.5 },
        defaultMobile: "tablet",
      }),
    /positive integer/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        breakpoints: { tablet: 768, laptop: 768 },
        defaultMobile: "tablet",
      }),
    /strictly greater/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        breakpoints: { tablet: 1024, laptop: 768 },
        defaultMobile: "tablet",
      }),
    /strictly greater/,
  );
  assert.throws(
    () =>
      validateBreakpointConfig({
        ...VALID_CONFIG,
        defaultMobile: "missing",
      }),
    /defaultMobile/,
  );
});

test("generateBreakpointsCss emits Tailwind v4 reset and ascending rem tokens with LF", () => {
  const css = generateBreakpointsCss(VALID_CONFIG);

  assert.equal(css.includes("\r\n"), false);
  assert.match(css, /@theme \{/);
  assert.match(css, /--breakpoint-\*: initial;/);
  assert.match(css, /--breakpoint-mobile-lg: 30rem; \/\* 480px \*\//);
  assert.match(css, /--breakpoint-tablet-sm: 40rem; \/\* 640px \*\//);
  assert.match(css, /--breakpoint-tablet: 48rem; \/\* 768px \*\//);
  assert.match(css, /--breakpoint-laptop: 64rem; \/\* 1024px \*\//);
  assert.match(css, /--breakpoint-desktop: 80rem; \/\* 1280px \*\//);
  assert.match(css, /--breakpoint-wide: 96rem; \/\* 1536px \*\//);

  const nonIntCss = generateBreakpointsCss({
    baseFontSizePx: 16,
    breakpoints: { compact: 500 },
    defaultMobile: "compact",
  });
  assert.match(nonIntCss, /--breakpoint-compact: 31\.25rem; \/\* 500px \*\//);
});

test("syncBreakpoints writes, verifies idempotency, and catches drift", () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "bp-sync-test-"));
  const configPath = path.join(tmpDir, "breakpoints.json");
  const outputPath = path.join(tmpDir, "breakpoints.generated.css");

  try {
    writeFileSync(configPath, JSON.stringify(VALID_CONFIG, null, 2), "utf8");

    assert.throws(
      () => syncBreakpoints({ configPath, outputPath, checkOnly: true }),
      /missing/,
    );

    assert.equal(syncBreakpoints({ configPath, outputPath }).status, "updated");
    assert.equal(
      syncBreakpoints({ configPath, outputPath }).status,
      "unchanged",
    );
    assert.equal(
      syncBreakpoints({ configPath, outputPath, checkOnly: true }).status,
      "in-sync",
    );

    writeFileSync(outputPath, "/* stale */\n", "utf8");
    assert.throws(
      () => syncBreakpoints({ configPath, outputPath, checkOnly: true }),
      /out of sync/,
    );
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("repo breakpoints.generated.css is in sync with breakpoints.json", () => {
  const result = syncBreakpoints({
    configPath: DEFAULT_CONFIG_PATH,
    outputPath: DEFAULT_OUTPUT_PATH,
    checkOnly: true,
  });
  assert.equal(result.status, "in-sync");
});

test("Tailwind CSS v4 compiles semantic breakpoints and disables raw default prefixes", async () => {
  const generatedCss = readFileSync(DEFAULT_OUTPUT_PATH, "utf8");
  const entryCss = `@import "tailwindcss";\n${generatedCss}\n`;

  const compiler = await compile(entryCss, {
    base: ROOT_DIR,
    onDependency: () => {},
    loadStylesheet: async (id, base) => {
      if (id === "tailwindcss") {
        const twPath = path.join(
          ROOT_DIR,
          "node_modules/tailwindcss/index.css",
        );
        return {
          path: twPath,
          base: path.dirname(twPath),
          content: readFileSync(twPath, "utf8"),
        };
      }
      const resolved = path.resolve(base, id);
      return {
        path: resolved,
        base: path.dirname(resolved),
        content: readFileSync(resolved, "utf8"),
      };
    },
  });

  const semanticCandidates = [
    "mobile-lg:grid-cols-2",
    "tablet-sm:flex",
    "tablet:hidden",
    "laptop:grid-cols-3",
    "desktop:grid-cols-4",
    "wide:grid-cols-5",
    "max-tablet:hidden",
  ];
  const legacyCandidates = [
    "xs:block",
    "sm:block",
    "md:block",
    "lg:block",
    "xl:block",
    "2xl:block",
    "max-md:block",
  ];

  const compiled = compiler.build([...semanticCandidates, ...legacyCandidates]);

  assert.match(compiled, /@media \(width >= 30rem\)/);
  assert.match(compiled, /@media \(width >= 40rem\)/);
  assert.match(compiled, /@media \(width >= 48rem\)/);
  assert.match(compiled, /@media \(width >= 64rem\)/);
  assert.match(compiled, /@media \(width >= 80rem\)/);
  assert.match(compiled, /@media \(width >= 96rem\)/);
  assert.match(compiled, /@media \(width < 48rem\)/);

  for (const semantic of semanticCandidates) {
    const escaped = semantic.replace(":", "\\:");
    assert.ok(
      compiled.includes(`.${escaped}`),
      `Expected compiled CSS to include semantic class "${semantic}".`,
    );
  }

  for (const legacy of legacyCandidates) {
    const escaped = legacy.replace(":", "\\:");
    assert.equal(
      compiled.includes(`.${escaped}`),
      false,
      `Expected legacy raw Tailwind class "${legacy}" to be disabled.`,
    );
  }
});

test("src has no leftover raw Tailwind breakpoint prefixes or duplicate globals.css definitions", () => {
  const globalsCss = readFileSync(
    path.join(ROOT_DIR, "src/app/globals.css"),
    "utf8",
  );
  assert.match(globalsCss, /@import "\.\/breakpoints\.generated\.css";/);
  assert.equal(/--breakpoint-/.test(globalsCss), false);

  const rawPrefixRegex =
    /(^|[^a-zA-Z0-9_-])(max-|min-)?(xs|sm|md|lg|xl|2xl):(?=[a-zA-Z0-9[!@#_-])/;
  const offenders = [];

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (full.includes(`${path.sep}core${path.sep}mocks`)) continue;
        walk(full);
      } else if (/\.(tsx|ts|css|mjs)$/.test(entry.name)) {
        if (entry.name === "breakpoints.generated.css") continue;
        const lines = readFileSync(full, "utf8").split(/\r?\n/);
        lines.forEach((line, index) => {
          if (rawPrefixRegex.test(line)) {
            offenders.push(`${path.relative(ROOT_DIR, full)}:${index + 1}`);
          }
        });
      }
    }
  }

  walk(path.join(ROOT_DIR, "src"));
  assert.deepEqual(offenders, []);
});

test("breakpoints.ts helpers match breakpoints.json and generate fractional-safe queries", async () => {
  const {
    BREAKPOINTS,
    DEFAULT_MOBILE_BREAKPOINT,
    DEFAULT_MOBILE_BREAKPOINT_KEY,
    getBreakpointQuery,
    getMaxWidthQuery,
    getMinWidthQuery,
  } = await import(
    new URL("../src/core/constants/breakpoints.ts", import.meta.url).href
  );

  const json = JSON.parse(readFileSync(DEFAULT_CONFIG_PATH, "utf8"));

  assert.deepEqual(BREAKPOINTS, json.breakpoints);
  assert.equal(DEFAULT_MOBILE_BREAKPOINT_KEY, json.defaultMobile);
  assert.equal(
    DEFAULT_MOBILE_BREAKPOINT,
    json.breakpoints[json.defaultMobile],
  );
  assert.equal(getMinWidthQuery(768), "(min-width: 768px)");
  assert.equal(getMaxWidthQuery(768), "(max-width: 767.98px)");
  assert.equal(getBreakpointQuery("tablet", "min"), "(min-width: 768px)");
  assert.equal(getBreakpointQuery("tablet", "max"), "(max-width: 767.98px)");
  assert.equal(getBreakpointQuery("tablet-sm", "max"), "(max-width: 639.98px)");
});

test("useIsMobile uses DEFAULT_MOBILE_BREAKPOINT, mql.matches, and cleans up listener", () => {
  const require = createRequire(import.meta.url);
  const bpSource = readFileSync(
    path.join(ROOT_DIR, "src/core/constants/breakpoints.ts"),
    "utf8",
  );
  const hookSource = readFileSync(
    path.join(ROOT_DIR, "src/core/hooks/use-mobile.ts"),
    "utf8",
  );

  function loadTsModule(source, customRequire) {
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
    });
    const mod = { exports: {} };
    const fn = new Function("exports", "require", "module", outputText);
    fn(mod.exports, customRequire, mod);
    return mod.exports;
  }

  const bpModule = loadTsModule(bpSource, (id) => {
    if (id === "./breakpoints.json") {
      return JSON.parse(readFileSync(DEFAULT_CONFIG_PATH, "utf8"));
    }
    return require(id);
  });

  // Minimal stateful hook harness for testing useIsMobile without extra deps.
  let stateValue;
  let effectCallback = null;
  const fakeReact = {
    useState(initial) {
      if (stateValue === undefined) {
        stateValue = typeof initial === "function" ? initial() : initial;
      }
      return [
        stateValue,
        (next) => {
          stateValue = typeof next === "function" ? next(stateValue) : next;
        },
      ];
    },
    useEffect(cb) {
      effectCallback = cb;
    },
  };

  let observedQuery = null;
  let changeListener = null;
  let removedListener = null;
  const fakeMql = {
    matches: true,
    addEventListener(type, cb) {
      if (type === "change") changeListener = cb;
    },
    removeEventListener(type, cb) {
      if (type === "change") removedListener = cb;
    },
  };

  const prevWindow = globalThis.window;
  globalThis.window = {
    matchMedia(query) {
      observedQuery = query;
      return fakeMql;
    },
  };

  try {
    const hookModule = loadTsModule(hookSource, (id) => {
      if (id === "react") return fakeReact;
      if (id === "@/core/constants/breakpoints") return bpModule;
      return require(id);
    });

    // Before effect runs (SSR / pre-hydration), returns undefined.
    assert.equal(hookModule.useIsMobile(), undefined);

    // After effect runs, queries default `tablet` threshold and syncs `mql.matches`.
    const cleanupCallback = effectCallback();
    assert.equal(observedQuery, "(max-width: 767.98px)");
    assert.equal(stateValue, true);

    // When viewport crosses threshold, updates from event.matches.
    changeListener({ matches: false });
    assert.equal(stateValue, false);

    // Cleanup detaches the exact same listener.
    cleanupCallback();
    assert.equal(removedListener, changeListener);
  } finally {
    globalThis.window = prevWindow;
  }
});
