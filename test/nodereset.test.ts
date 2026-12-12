import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { findNodeInstalls, findNodeModules, removeDirs, removeInstalls } from "../src/nodereset.js";
import type { Sys } from "../src/host/sys.js";

let root = "";
const mk = (...p: string[]) => { const d = path.join(root, ...p); mkdirSync(d, { recursive: true }); return d; };
const file = (p: string, text = "x") => { mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, text); };

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "pgnr-"));
  // a normal project, with a nested node_modules inside the first one
  file(path.join(root, "proj1/package.json"), "{}");
  file(path.join(root, "proj1/node_modules/a/index.js"));
  file(path.join(root, "proj1/node_modules/a/node_modules/b/index.js"));
  file(path.join(root, "proj1/src/app.js"), "keep me");
  // a folder called node_modules with no package.json next to it
  file(path.join(root, "notes/node_modules/readme.txt"));
  // editor extension, app bundle and tool folder: must be left alone
  file(path.join(root, ".vscode/extensions/ext/package.json"), "{}");
  file(path.join(root, ".vscode/extensions/ext/node_modules/x.js"));
  file(path.join(root, "Foo.app/Contents/Resources/package.json"), "{}");
  file(path.join(root, "Foo.app/Contents/Resources/node_modules/x.js"));
  file(path.join(root, ".codex/plugins/p/package.json"), "{}");
  file(path.join(root, ".codex/plugins/p/node_modules/x.js"));
  // a node_modules that is only a link
  file(path.join(root, "proj2/package.json"), "{}");
  mk("elsewhere");
  symlinkSync(path.join(root, "elsewhere"), path.join(root, "proj2/node_modules"));
  // a second project several folders down
  file(path.join(root, "work/deep/proj3/package.json"), "{}");
  file(path.join(root, "work/deep/proj3/node_modules/z.js"), "z".repeat(5000));
});

describe("findNodeModules", () => {
  it("finds only project node_modules, once, without descending into them", async () => {
    const { found } = await findNodeModules([root]);
    expect(found.map((f) => path.relative(root, f.path)).sort()).toEqual(
      [path.join("proj1", "node_modules"), path.join("work", "deep", "proj3", "node_modules")]);
  });
  it("reports sizes and does not list the same folder twice when roots overlap", async () => {
    const { found } = await findNodeModules([root, path.join(root, "work")]);
    expect(found).toHaveLength(2);
    expect(found.find((f) => f.path.endsWith(path.join("proj3", "node_modules")))!.bytes).toBeGreaterThanOrEqual(5000);
  });
});

describe("removeDirs", () => {
  it("deletes the planned folders and nothing else", async () => {
    const { found } = await findNodeModules([root]);
    const res = await removeDirs(found);
    expect(res.failed).toEqual([]);
    expect(res.removed).toHaveLength(2);
    expect(existsSync(path.join(root, "proj1/node_modules"))).toBe(false);
    expect(existsSync(path.join(root, "proj1/src/app.js"))).toBe(true);
    expect(existsSync(path.join(root, "proj1/package.json"))).toBe(true);
    expect(existsSync(path.join(root, ".vscode/extensions/ext/node_modules/x.js"))).toBe(true);
    expect(existsSync(path.join(root, "Foo.app/Contents/Resources/node_modules/x.js"))).toBe(true);
    expect(existsSync(path.join(root, "notes/node_modules/readme.txt"))).toBe(true);
    expect(existsSync(path.join(root, "elsewhere"))).toBe(true);
  });
  it("refuses anything that is not a plain node_modules folder", async () => {
    const res = await removeDirs([
      { path: path.join(root, "proj1/src"), bytes: 0 },
      { path: path.join(root, "proj2/node_modules"), bytes: 0 },
    ]);
    expect(res.removed).toEqual([]);
    expect(res.failed).toHaveLength(2);
    expect(existsSync(path.join(root, "proj1/src/app.js"))).toBe(true);
    expect(existsSync(path.join(root, "elsewhere"))).toBe(true);
  });
});

const fakeSys = (over: Partial<Sys> & { present?: string[]; brew?: string }): Sys => ({
  platform: "darwin", home: root, tmp: tmpdir(),
  async exec(cmd) { return cmd === "brew" ? over.brew ?? "" : ""; },
  async readText() { return undefined; },
  async exists(p) { return (over.present ?? []).includes(p); },
  async list() { return []; },
  env: () => undefined,
  ...over,
});

describe("findNodeInstalls", () => {
  it("lists user-owned folders as removable and system installs as commands only", async () => {
    const sys = fakeSys({ present: [path.join(root, ".nvm"), path.join(root, ".npm"), "/usr/local/lib/node_modules"], brew: "git\nnode\nnode@20\nwget\n" });
    const installs = await findNodeInstalls(sys);
    expect(installs.flatMap((i) => i.removable).sort()).toEqual([path.join(root, ".npm"), path.join(root, ".nvm")].sort());
    const manual = installs.flatMap((i) => i.manual).join("\n");
    expect(manual).toContain("brew uninstall --ignore-dependencies node node@20");
    expect(manual).toContain("sudo rm -rf /usr/local/bin/node");
  });
  it("points Windows users at the uninstaller", async () => {
    const sys = fakeSys({ platform: "win32", present: [path.join("C:\\Program Files", "nodejs")], env: (n: string) => (n === "ProgramFiles" ? "C:\\Program Files" : undefined) });
    const manual = (await findNodeInstalls(sys)).flatMap((i) => i.manual).join("\n");
    expect(manual).toContain("winget uninstall OpenJS.NodeJS");
  });
});

describe("removeInstalls", () => {
  it("deletes user folders inside the home folder and refuses anything outside it", async () => {
    mk(".nvm", "versions");
    const outside = mkdtempSync(path.join(tmpdir(), "pgnr-out-"));
    const res = await removeInstalls([
      { label: "x", removable: [path.join(root, ".nvm"), outside], manual: [] },
    ], root);
    expect(res.removed.map((r) => r.path)).toEqual([path.join(root, ".nvm")]);
    expect(res.failed.map((f) => f.path)).toEqual([outside]);
    expect(existsSync(path.join(root, ".nvm"))).toBe(false);
    expect(existsSync(outside)).toBe(true);
  });
});
