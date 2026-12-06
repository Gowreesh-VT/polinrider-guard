import { promises as fs } from "node:fs";
import path from "node:path";
import type { ScanFile } from "../core/types.js";

// AppData and the system folders are caches the user did not write; many files there are locked or unreadable
const SKIP_DIRS = new Set([".git", "node_modules", ".next", "dist", "build", ".venv", "AppData", "$Recycle.Bin", "System Volume Information"]);
const MAX_BYTES = 5_000_000;

/** Files and folders that could not be read (locked, no permission) and were skipped. */
export const walkStats = { skipped: 0 };

/** Walk a working tree and yield files. Never follows symlinks, never executes anything. Unreadable entries are skipped, not fatal. */
export async function* walk(root: string, rel = ""): AsyncGenerator<ScanFile> {
  let entries;
  try {
    entries = await fs.readdir(path.join(root, rel), { withFileTypes: true });
  } catch (e) {
    if (!rel) throw e; // the folder you asked for must be readable
    walkStats.skipped++;
    return;
  }
  for (const e of entries) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      yield* walk(root, r);
    } else if (e.isFile()) {
      const full = path.join(root, r);
      let content: Buffer;
      try {
        const st = await fs.stat(full);
        if (st.size > MAX_BYTES) continue;
        content = await fs.readFile(full);
      } catch {
        walkStats.skipped++;
        continue;
      }
      yield { path: r, content };
    }
  }
}
