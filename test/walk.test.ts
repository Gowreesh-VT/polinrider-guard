import { describe, it, expect } from "vitest";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { walk, walkStats } from "../src/sources/fs.js";

const isRoot = typeof process.getuid === "function" && process.getuid() === 0;

describe("walk", () => {
  it.skipIf(isRoot || process.platform === "win32")("skips unreadable files and folders instead of crashing", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "pgwalk-"));
    writeFileSync(path.join(dir, "ok.txt"), "fine");
    writeFileSync(path.join(dir, "locked.bin"), "secret");
    chmodSync(path.join(dir, "locked.bin"), 0o000);
    mkdirSync(path.join(dir, "private"));
    writeFileSync(path.join(dir, "private", "x.txt"), "x");
    chmodSync(path.join(dir, "private"), 0o000);
    walkStats.skipped = 0;
    const seen: string[] = [];
    for await (const f of walk(dir)) seen.push(f.path);
    chmodSync(path.join(dir, "private"), 0o755);
    expect(seen).toEqual(["ok.txt"]);
    expect(walkStats.skipped).toBe(2);
  });
  it("skips AppData and the Windows recycle bin", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "pgwalk-"));
    mkdirSync(path.join(dir, "AppData"));
    writeFileSync(path.join(dir, "AppData", "cache.dat"), "x");
    writeFileSync(path.join(dir, "keep.txt"), "x");
    const seen: string[] = [];
    for await (const f of walk(dir)) seen.push(f.path);
    expect(seen).toEqual(["keep.txt"]);
  });
});
