import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const htmlUrl = new URL("../index.html", import.meta.url);
const html = readFileSync(htmlUrl, "utf8");
const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1]))
  .map(match => match[2])
  .filter(source => source.trim());

if (!blocks.length) {
  console.error("No inline JavaScript blocks found in index.html.");
  process.exit(1);
}

let failed = false;
for (let i = 0; i < blocks.length; i++) {
  const path = join(tmpdir(), `studio-cam-inline-${process.pid}-${i}.cjs`);
  try {
    writeFileSync(path, blocks[i], "utf8");
    const result = spawnSync(process.execPath, ["--check", path], { encoding: "utf8" });
    if (result.status !== 0) {
      failed = true;
      console.error(`Inline script ${i + 1} failed syntax check:\n${result.stderr || result.stdout}`);
    }
  } finally {
    try { unlinkSync(path); } catch {}
  }
}
if (failed) process.exit(1);
console.log(`Syntax OK: ${blocks.length} inline JavaScript block(s).`);
