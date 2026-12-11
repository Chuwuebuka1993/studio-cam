import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Studio Cam inline browser script parses", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const start = html.indexOf("<script>");
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "expected the main inline application script");
  assert.doesNotThrow(() => new Function(html.slice(start + 8, end)));
});

test("Studio Cam loads the session client module", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('<script type="module" src="./session-client.js"></script>'));
});


test("all browser client scripts parse before deployment", async () => {
  for (const path of ["session-client.js", "meeting-client.js", "media-room-client.js"]) {
    const source = await readFile(new URL("../" + path, import.meta.url), "utf8");
    assert.doesNotThrow(() => new Function(source), path + " must parse");
  }
});
