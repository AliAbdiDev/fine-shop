#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CHECKABLE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".css"]);
const PERSIAN_OR_ARABIC_RE = /[\u0600-\u06FF]/;
const RAW_BREAKPOINT_RE = /(?:^|[\s"'`:])(?:max-|min-)?(?:xs|sm|md|lg|xl|2xl):(?![/])/g;
const DEEP_RELATIVE_IMPORT_RE = /^(?:['"`])(?:\.\.\/){3,}/;
const EXPLICIT_ANY_RE = /:\s*any\b|\bas\s+any\b|<any>|Array<\s*any\s*>|Promise<\s*any\s*>|Record<[^,>]+,\s*any\s*>|\bany\[\]/g;
const EMPTY_CATCH_RE = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/g;
const MANUAL_TYPE_GUARD_RE = /\btypeof\s+\w+\s*===\s*["']|===\s*(?:null|undefined)\b|!==\s*(?:null|undefined)\b/g;
const CONSOLE_LOG_RE = /\bconsole\.log\s*\(/g;
const RAW_FONT_BOLD_RE = /(?:^|[\s"'`:])font-bold(?=$|[\s"'`])/g;

function printHelp() {
  console.log(`Usage:
  node .agents/skills/spec-to-code-harness/scripts/check-fe-slice.mjs [options]

Options:
  --files <paths...>   Check only the specified file paths (space or comma separated)
  --strict             Exit non-zero on warnings as well as failures
  -h, --help           Show this help message and exit 0

Without --files, checks modified/untracked files under src/ via git status.`);
}

function parseArgs(argv) {
  const files = [];
  let strict = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    }
    if (arg === "--strict") {
      strict = true;
      continue;
    }
    if (arg === "--files") {
      for (let j = i + 1; j < argv.length; j += 1) {
        if (argv[j].startsWith("--") || argv[j] === "-h") {
          break;
        }
        for (const piece of argv[j].split(",")) {
          const trimmed = piece.trim();
          if (trimmed) {
            files.push(trimmed);
          }
        }
        i = j;
      }
      continue;
    }
    console.error(`[FAIL] Unknown option: ${arg}`);
    process.exit(2);
  }
  return { files, strict };
}

function getChangedSrcFiles(cwd) {
  try {
    const output = execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    const result = [];
    for (const rawLine of output.split(/\r?\n/)) {
      if (!rawLine || rawLine.length < 4) {
        continue;
      }
      const status = rawLine.slice(0, 2);
      if (status.includes("D")) {
        continue;
      }
      let filePath = rawLine.slice(3).trim();
      if (filePath.includes(" -> ")) {
        filePath = filePath.split(" -> ").pop().trim();
      }
      filePath = filePath.replace(/^"|"$/g, "");
      const normalized = filePath.replace(/\\/g, "/");
      if (normalized.startsWith("src/")) {
        result.push(filePath);
      }
    }
    return result;
  } catch (err) {
    console.error(`[FAIL] Could not read changed files from git status: ${err.message}`);
    process.exit(2);
  }
}

// Split source into comments, string literals, and plain code with accurate line numbers.
function tokenizeSource(content, isCss) {
  const comments = [];
  const codeLines = [];
  const stringLiterals = [];

  let i = 0;
  let line = 1;
  let currentCodeLine = "";
  const len = content.length;

  const pushNewline = () => {
    codeLines.push({ line, text: currentCodeLine });
    currentCodeLine = "";
    line += 1;
  };

  while (i < len) {
    const ch = content[i];
    const next = i + 1 < len ? content[i + 1] : "";

    // Line comment (JS/TS only).
    if (!isCss && ch === "/" && next === "/") {
      const startLine = line;
      let commentText = "";
      i += 2;
      while (i < len && content[i] !== "\n") {
        if (content[i] !== "\r") {
          commentText += content[i];
        }
        i += 1;
      }
      comments.push({ line: startLine, text: commentText });
      continue;
    }

    // Block comment.
    if (ch === "/" && next === "*") {
      const startLine = line;
      let commentText = "";
      i += 2;
      while (i < len && !(content[i] === "*" && content[i + 1] === "/")) {
        if (content[i] === "\n") {
          comments.push({ line: startLine, text: commentText });
          commentText = "";
          pushNewline();
        } else if (content[i] !== "\r") {
          commentText += content[i];
        }
        i += 1;
      }
      if (commentText) {
        comments.push({ line, text: commentText });
      }
      i += 2;
      continue;
    }

    // Skip regex literals in JS/TS so "/" or quotes inside patterns do not desync tokenization.
    if (
      !isCss &&
      ch === "/" &&
      next !== "/" &&
      next !== "*" &&
      /(?:^|[=(,[!:&|?{};]|\breturn|\bcase|\bin|\bof|\bthrow|\btypeof)\s*$/.test(currentCodeLine)
    ) {
      let inCharClass = false;
      currentCodeLine += "/";
      i += 1;
      while (i < len && content[i] !== "\n") {
        const rc = content[i];
        currentCodeLine += rc;
        if (rc === "\\" && i + 1 < len) {
          i += 1;
          currentCodeLine += content[i];
        } else if (rc === "[") {
          inCharClass = true;
        } else if (rc === "]") {
          inCharClass = false;
        } else if (rc === "/" && !inCharClass) {
          i += 1;
          while (i < len && /[a-z]/i.test(content[i])) {
            currentCodeLine += content[i];
            i += 1;
          }
          break;
        }
        i += 1;
      }
      continue;
    }

    // String or template literal.
    if (ch === "'" || ch === '"' || (!isCss && ch === "`")) {
      const quote = ch;
      const startLine = line;
      let strText = "";
      currentCodeLine += quote;
      i += 1;
      while (i < len) {
        const sc = content[i];
        if (sc === "\\" && i + 1 < len) {
          strText += sc + content[i + 1];
          if (content[i + 1] === "\n") {
            pushNewline();
          }
          i += 2;
          continue;
        }
        if (sc === quote) {
          stringLiterals.push({ line: startLine, text: quote + strText + quote });
          currentCodeLine += quote;
          i += 1;
          break;
        }
        if (sc === "\n") {
          stringLiterals.push({ line, text: quote + strText + quote });
          strText = "";
          pushNewline();
        } else if (sc !== "\r") {
          strText += sc;
        }
        i += 1;
      }
      continue;
    }

    if (ch === "\n") {
      pushNewline();
    } else if (ch !== "\r") {
      currentCodeLine += ch;
    }
    i += 1;
  }

  if (currentCodeLine.length > 0) {
    codeLines.push({ line, text: currentCodeLine });
  }

  return { comments, codeLines, stringLiterals };
}

function checkFile(absPath, displayPath) {
  const ext = path.extname(absPath).toLowerCase();
  if (!CHECKABLE_EXTENSIONS.has(ext)) {
    return [];
  }
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    return [];
  }

  const content = fs.readFileSync(absPath, "utf8");
  const isCss = ext === ".css";
  const isTsOrJs = !isCss;
  const isTestFile = /\.test\.(?:ts|tsx|js|mjs)$/.test(displayPath);
  const findings = [];
  const add = (severity, line, rule, message) => {
    findings.push({ severity, path: displayPath, line, rule, message });
  };

  const { comments, codeLines, stringLiterals } = tokenizeSource(content, isCss);

  // 1. Persian/Arabic characters inside comments.
  for (const comment of comments) {
    if (PERSIAN_OR_ARABIC_RE.test(comment.text)) {
      add("FAIL", comment.line, "english-comments", "Comment contains non-English (Persian/Arabic) text");
    }
  }

  // 2. Raw Tailwind breakpoints, font-bold reminders, and deep relative imports inside non-comment string literals.
  for (const literal of stringLiterals) {
    if (isTsOrJs && DEEP_RELATIVE_IMPORT_RE.test(literal.text)) {
      add("FAIL", literal.line, "path-aliases", "Deep relative import (../../../+) found; use @/core/... or @/...");
    }

    if (literal.text.includes("http://") || literal.text.includes("https://")) {
      continue;
    }

    RAW_BREAKPOINT_RE.lastIndex = 0;
    const match = RAW_BREAKPOINT_RE.exec(literal.text);
    if (match) {
      const matchedToken = match[0].replace(/^[\s"'`:]+/, "").trim();
      add(
        "FAIL",
        literal.line,
        "semantic-breakpoints",
        `Raw breakpoint "${matchedToken}" found; use semantic breakpoints (mobile-lg:, tablet-sm:, tablet:, laptop:, desktop:, wide:)`,
      );
    }

    if (!isTestFile) {
      RAW_FONT_BOLD_RE.lastIndex = 0;
      if (RAW_FONT_BOLD_RE.test(literal.text)) {
        add("WARN", literal.line, "font-vazir-bold", 'Use "font-vazir-bold" instead of "font-bold" per AGENTS.md Rule 10');
      }
    }
  }

  // 3. Checks on stripped code lines (no comments or string literal contents).
  if (isTsOrJs) {
    for (const entry of codeLines) {
      EXPLICIT_ANY_RE.lastIndex = 0;
      if (EXPLICIT_ANY_RE.test(entry.text)) {
        add("FAIL", entry.line, "no-any", 'Explicit "any" type detected');
      }

      MANUAL_TYPE_GUARD_RE.lastIndex = 0;
      if (MANUAL_TYPE_GUARD_RE.test(entry.text)) {
        add("WARN", entry.line, "sindresorhus-is", "Consider using @sindresorhus/is guard instead of manual typeof/null/undefined check");
      }

      if (!isTestFile) {
        CONSOLE_LOG_RE.lastIndex = 0;
        if (CONSOLE_LOG_RE.test(entry.text)) {
          add("WARN", entry.line, "no-console-log", "Remove stray console.log before completing slice");
        }
      }
    }

    // 4. Empty catch blocks (across joined stripped code to catch multi-line empty catches).
    const joinedCode = codeLines.map((c) => c.text).join("\n");
    EMPTY_CATCH_RE.lastIndex = 0;
    let catchMatch;
    while ((catchMatch = EMPTY_CATCH_RE.exec(joinedCode)) !== null) {
      const lineNum = joinedCode.slice(0, catchMatch.index).split("\n").length;
      add("WARN", lineNum, "no-empty-catch", "Empty catch block detected");
    }
  }

  return findings;
}

function main() {
  const cwd = process.cwd();
  const { files, strict } = parseArgs(process.argv.slice(2));
  const targets = files.length > 0 ? files : getChangedSrcFiles(cwd);

  if (targets.length === 0) {
    console.log("[PASS] Checked 0 file(s): 0 fail(s), 0 warning(s)");
    process.exit(0);
  }

  const allFindings = [];
  let checkedCount = 0;

  for (const target of targets) {
    const absPath = path.isAbsolute(target) ? target : path.resolve(cwd, target);
    const displayPath = path.isAbsolute(target) ? path.relative(cwd, absPath) || target : target;
    if (!CHECKABLE_EXTENSIONS.has(path.extname(absPath).toLowerCase())) {
      continue;
    }
    if (!fs.existsSync(absPath)) {
      continue;
    }
    checkedCount += 1;
    allFindings.push(...checkFile(absPath, displayPath.replace(/\\/g, "/")));
  }

  let failCount = 0;
  let warnCount = 0;
  for (const finding of allFindings) {
    if (finding.severity === "FAIL") {
      failCount += 1;
    } else {
      warnCount += 1;
    }
    console.log(`[${finding.severity}] ${finding.path}:${finding.line} (${finding.rule}) ${finding.message}`);
  }

  const statusTag = failCount > 0 || (strict && warnCount > 0) ? "FAIL" : "PASS";
  console.log(`[${statusTag}] Checked ${checkedCount} file(s): ${failCount} fail(s), ${warnCount} warning(s)`);
  process.exit(statusTag === "FAIL" ? 1 : 0);
}

main();
