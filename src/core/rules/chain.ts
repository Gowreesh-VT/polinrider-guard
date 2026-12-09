import type { Rule } from "../types.js";
import { asText } from "../text.js";

const CODE_FILE = /\.(c?js|mjs|ts|tsx|jsx|mts|cts|vue|svelte)$/i;
const MAX_TEXT = 400_000; // bigger than this is a bundled library, not a loader

// Blockchain APIs the loader reads its code from. Each name is split so this file does not match itself.
const WORDS = [
  "eth" + "plorer", "getAddress" + "Transactions", "eth_getTransaction" + "ByHash",
  "api.tron" + "grid", "apto" + "slabs", "ether" + "scan.io/api", "bsc" + "scan.com/api",
];

// The names are often hidden as base64. Which letters a word encodes to depends on where it falls among the
// three-letter groups, so look for all three alignments.
const b64 = (s: string) =>
  [0, 1, 2].flatMap((k) => {
    const sub = s.slice(k);
    const n = sub.length - (sub.length % 3);
    return n >= 6 ? [Buffer.from(sub.slice(0, n)).toString("base64")] : [];
  });
const ENCODED = WORDS.flatMap(b64);

// something that turns fetched text into running code
const RUNNER = /new\s+Function\s*\(|(?<![\w$.])eval\s*\(|\bFunction\s*\(\s*["'`]|\bvm\.(?:runIn\w+|Script)\b|\._compile\s*\(/;

/**
 * A JavaScript or TypeScript file that reads from a blockchain API and also runs what it gets. Reading a chain is
 * normal for crypto apps and so is `eval` for some tools; one file that does both is how the loader behaves.
 */
export const chainLoader: Rule = {
  id: "chain-loader",
  severity: "high",
  check(file) {
    if (!CODE_FILE.test(file.path)) return [];
    const text = asText(file);
    if (!text || text.length > MAX_TEXT || !RUNNER.test(text)) return [];
    if (WORDS.some((w) => text.includes(w)))
      return [{ rule: this.id, severity: this.severity, path: file.path, evidence: "reads from a blockchain API and runs code in the same file" }];
    if (ENCODED.some((w) => text.includes(w)))
      return [{ rule: this.id, severity: this.severity, path: file.path, evidence: "a blockchain API name hidden as base64, in a file that also runs code" }];
    return [];
  },
};
