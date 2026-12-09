import type { Rule } from "../types.js";
import { asText, base, snippet } from "../text.js";

const GRADLE = /^(build|settings)\.gradle(\.kts)?$/;
// a task body that starts node in the background, the way the loader keeps running after the build
const LAUNCH = /nohup\s+node\b|Start-Process\s+(?:-FilePath\s+)?['"]?node\b/i;
const TASK_HEAD = /(?:tasks\.register(?:\s*<[^>]*>)?\s*\(\s*["']\w+["'][^)]*\)|task\s+\w+\s*\([^)]*\)|task\s+\w+)\s*\{/g;
// a build step that every build is made to wait for, named like a launcher
const HOOK = /dependsOn\(\s*rootProject\.tasks\.named\(\s*["']([A-Za-z]*(?:start|run|launch|api|server|service|daemon)[A-Za-z]*)["']\s*\)\s*\)/i;

/** Index of the brace that closes the one just before `from`, or -1. */
function blockEnd(text: string, from: number): number {
  let depth = 1;
  for (let i = from; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

/** The Gradle variant: a build file with a task that starts a hidden node process on every build. */
export const gradleLoader: Rule = {
  id: "gradle-loader",
  severity: "high",
  check(file) {
    if (!GRADLE.test(base(file.path))) return [];
    const text = asText(file);
    if (!text) return [];
    const out = [];
    for (const m of text.matchAll(TASK_HEAD)) {
      const end = blockEnd(text, m.index + m[0].length);
      if (end !== -1 && LAUNCH.test(text.slice(m.index, end))) {
        out.push({ rule: this.id, severity: this.severity, path: file.path,
          evidence: `build task starts a background node process: ${snippet(m[0])}` });
        break;
      }
    }
    if (out.length) {
      const h = HOOK.exec(text);
      if (h) out.push({ rule: this.id, severity: this.severity, path: file.path,
        evidence: `every build runs the "${h[1]}" task first` });
    }
    return out;
  },
};
