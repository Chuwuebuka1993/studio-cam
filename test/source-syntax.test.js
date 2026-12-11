import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Studio Cam inline browser script parses", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const match = html.match(/<script>([\\s\\S]*?)<\\/script>/i);
  assert.ok(match, "expected the main inline application script");
  assert.doesNotThrow(() => new Function(match[1]));
});

test("Studio Cam loads the session client module", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<script type="module" src="\\.\\/session-client\\.js"><\\/script>/);
});
