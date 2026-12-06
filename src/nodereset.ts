import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Sys } from "./host/sys.js";

/*
 * node-reset: delete project `node_modules` folders and, optionally, Node.js itself.
 * This is the only part of the tool that deletes things on the computer, so it is kept apart from the
 * read-only host checks. Everything here plans first; nothing is removed unless the caller asks for it.
 */

export interface Found { path: string; bytes: number }

// Folders that are never searched. node_modules inside them belong to apps, editors and tools, and deleting
// them would break those programs (VS Code extensions, Electron apps, globally installed commands).
const NEVER_ENTER = new Set([
  ".git", "Library", "AppData", ".Trash", "$Recycle.Bin", "System Volume Information", "Applications",
  "Program Files", "Program Files (x86)", "ProgramData", "Windows",
  ".cache", ".npm", ".nvm", ".volta", ".fnm", ".cargo", ".rustup", ".pyenv", ".conda", ".docker",
  ".vscode", ".vscode-server", ".vscode-insiders", ".cursor", ".windsurf", ".codex", ".gemini", ".claude", ".antigravity",
  "venv", ".venv", "site-packages", "__pycache__",
]);

const sizeOf = async (dir: string): Promise<number> => {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop()!;
    let entries;
    try { entries = await fs.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && !e.isSymbolicLink()) stack.push(p);
      else { try { total += (await fs.lstat(p)).size; } catch { /* vanished or locked */ } }
    }
  }
  return total;
};

/**
 * Project node_modules folders under the given roots: a folder named node_modules, next to a package.json,
 * that is a real directory (not a link), outside app/tool folders. Never descends into a node_modules, so
 * nested ones are removed together with their parent. Skips the folder this very program is running from.
 */
export async function findNodeModules(roots: string[], maxDepth = 12): Promise<{ found: Found[]; unreadable: number }> {
  const found = new Map<string, Found>();
  let unreadable = 0;
  const self = (() => { try { return fileURLToPath(import.meta.url); } catch { return ""; } })();
  const visit = async (dir: string, depth: number): Promise<void> => {
    if (depth > maxDepth) return;
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { unreadable++; return; }
    const hasPackageJson = entries.some((e) => e.name === "package.json" && e.isFile());
    for (const e of entries) {
      if (e.isSymbolicLink() || !e.isDirectory()) continue;
      const full = path.join(dir, e.name);
      if (e.name === "node_modules") {
        if (hasPackageJson && !(self && self.startsWith(full + path.sep)) && !found.has(full)) found.set(full, { path: full, bytes: await sizeOf(full) });
        continue;
      }
      if (NEVER_ENTER.has(e.name) || e.name.endsWith(".app")) continue;
      await visit(full, depth + 1);
    }
  };
  for (const r of roots) await visit(path.resolve(r), 0);
  return { found: [...found.values()].sort((a, b) => b.bytes - a.bytes), unreadable };
}

export interface RemoveResult { removed: Found[]; failed: { path: string; error: string }[] }

/** Delete the planned folders. Each one is checked again right before it goes: still a plain directory called node_modules. */
export async function removeDirs(items: Found[]): Promise<RemoveResult> {
  const res: RemoveResult = { removed: [], failed: [] };
  for (const it of items) {
    try {
      if (path.basename(it.path) !== "node_modules") throw new Error("not a node_modules folder");
      const st = await fs.lstat(it.path);
      if (!st.isDirectory() || st.isSymbolicLink()) throw new Error("changed since the scan; left alone");
      await fs.rm(it.path, { recursive: true, force: true, maxRetries: 2 });
      res.removed.push(it);
    } catch (e) {
      res.failed.push({ path: it.path, error: (e as Error).message });
    }
  }
  return res;
}

export interface NodeInstall {
  label: string;
  /** folders owned by the user that `--node --apply` can delete */
  removable: string[];
  /** installs that need an uninstaller or administrator rights: shown as commands, never run */
  manual: string[];
}

/** Find Node.js installs. Read-only: it only looks, using the same Sys the host checks use. */
export async function findNodeInstalls(sys: Sys): Promise<NodeInstall[]> {
  const out: NodeInstall[] = [];
  const h = (...p: string[]) => path.join(sys.home, ...p);
  const present = async (paths: string[]) => (await Promise.all(paths.map(async (p) => ((await sys.exists(p)) ? p : "")))).filter(Boolean);

  const managers = await present([
    h(".nvm"), h(".fnm"), h(".volta"), h(".local", "share", "fnm"), h("Library", "Application Support", "fnm"),
    h("AppData", "Roaming", "nvm"), h("AppData", "Local", "fnm"), h("AppData", "Local", "Volta"),
  ]);
  if (managers.length) out.push({ label: "Node version managers (nvm, fnm, Volta) and every Node version they installed", removable: managers, manual: [] });

  const npmData = await present([h(".npm"), h("AppData", "Roaming", "npm"), h("AppData", "Local", "npm-cache")]);
  if (npmData.length) out.push({ label: "npm cache and globally installed commands", removable: npmData, manual: [] });

  if (sys.platform === "darwin") {
    const formulae = (await sys.exec("brew", ["list", "--formula"])).split("\n").map((s) => s.trim()).filter((s) => /^node(@\d+)?$/.test(s));
    if (formulae.length) out.push({ label: "Node.js from Homebrew", removable: [], manual: [`brew uninstall --ignore-dependencies ${formulae.join(" ")}`, 'rm -rf "$(brew --prefix)/lib/node_modules"   (global packages Homebrew leaves behind; run after the line above)'] });
    if (await sys.exists("/usr/local/lib/node_modules") || await sys.exists("/usr/local/include/node"))
      out.push({ label: "Node.js from the official installer (/usr/local)", removable: [], manual: ["sudo rm -rf /usr/local/bin/node /usr/local/bin/npm /usr/local/bin/npx /usr/local/lib/node_modules /usr/local/include/node /usr/local/share/doc/node"] });
  } else if (sys.platform === "win32") {
    const pf = sys.env("ProgramFiles") ?? "C:\\Program Files";
    if (await sys.exists(path.join(pf, "nodejs")))
      out.push({ label: "Node.js installed for Windows", removable: [], manual: ["winget uninstall OpenJS.NodeJS   (or Settings > Apps > Installed apps > Node.js > Uninstall)"] });
  } else {
    if (await sys.exists("/usr/bin/node") || await sys.exists("/usr/local/bin/node"))
      out.push({ label: "Node.js from the system package manager", removable: [], manual: ["sudo apt remove --purge nodejs npm   (Debian/Ubuntu)", "sudo dnf remove nodejs npm   (Fedora)"] });
  }
  return out;
}

/** Delete the user-owned folders of the chosen installs. Only paths that findNodeInstalls reported, inside the home folder. */
export async function removeInstalls(installs: NodeInstall[], home: string): Promise<RemoveResult> {
  const res: RemoveResult = { removed: [], failed: [] };
  for (const p of installs.flatMap((i) => i.removable)) {
    try {
      const rel = path.relative(home, p);
      if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("outside the home folder; left alone");
      const st = await fs.lstat(p);
      if (st.isSymbolicLink()) throw new Error("is a link; left alone");
      await fs.rm(p, { recursive: true, force: true, maxRetries: 2 });
      res.removed.push({ path: p, bytes: 0 });
    } catch (e) {
      res.failed.push({ path: p, error: (e as Error).message });
    }
  }
  return res;
}

export const human = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b > 1e6 ? `${(b / 1e6).toFixed(0)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export function formatPlan(plan: { found: Found[]; unreadable: number; installs: NodeInstall[]; home: string; includeNode: boolean }, apply: boolean): string {
  const rel = (p: string) => (p.startsWith(plan.home) ? "~" + p.slice(plan.home.length) : p);
  const total = plan.found.reduce((n, f) => n + f.bytes, 0);
  const lines: string[] = [];
  lines.push(`${plan.found.length} project node_modules folder(s), ${human(total)} in total:`);
  for (const f of plan.found.slice(0, 25)) lines.push(`  ${human(f.bytes).padStart(8)}  ${rel(f.path)}`);
  if (plan.found.length > 25) lines.push(`  ... and ${plan.found.length - 25} more`);
  if (plan.unreadable) lines.push(`${plan.unreadable} folder(s) could not be read and were skipped.`);
  lines.push("Not touched: node_modules inside apps, editor extensions, caches and tool folders (deleting those breaks the programs).");
  if (plan.includeNode) {
    lines.push("", "Node.js:");
    if (!plan.installs.length) lines.push("  no Node.js install found");
    for (const i of plan.installs) {
      lines.push(`  ${i.label}`);
      for (const r of i.removable) lines.push(`    delete  ${rel(r)}`);
      for (const m of i.manual) lines.push(`    run this yourself:  ${m}`);
    }
    lines.push("  Deleting Node.js also removes the commands installed with it (for example npm-installed command line tools). Node will not run again until it is reinstalled, and this tool needs Node to run.");
  }
  lines.push("", apply ? "These will be deleted." : "Dry run: nothing was deleted. Run again with --apply to delete the folders above. Deleted folders cannot be restored; `npm install` recreates node_modules.");
  return lines.join("\n");
}
