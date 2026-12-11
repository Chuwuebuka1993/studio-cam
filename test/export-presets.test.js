import test from "node:test";
import assert from "node:assert/strict";
import "../src/export-presets.js";

const { outputSize, chooseMimeType } = globalThis.StudioExportPresets;

test("original output preserves source aspect ratio and never upscales", () => {
  assert.deepEqual(outputSize("original", 1080, 1920, 1080), {width:1920,height:1080});
  assert.deepEqual(outputSize("original", 720, 1920, 1080), {width:1280,height:720});
});

test("portrait, landscape, square and social portrait presets preserve aspect ratios", () => {
  assert.deepEqual(outputSize("9:16", 1080, 1080, 1920), {width:1080,height:1920});
  assert.deepEqual(outputSize("16:9", 1080, 1920, 1080), {width:1920,height:1080});
  assert.deepEqual(outputSize("1:1", 1080, 1920, 1080), {width:1080,height:1080});
  assert.deepEqual(outputSize("4:5", 1080, 1080, 1920), {width:864,height:1080});
});

test("output sizing does not upscale beyond the source crop", () => {
  const size = outputSize("9:16", 2160, 1920, 1080);
  assert.equal(size.width, 606);
  assert.equal(size.height, 1080);
});

test("MP4 selection never silently reports an unsupported container", () => {
  assert.equal(chooseMimeType("mp4", type => type === "video/webm"), "");
  assert.equal(chooseMimeType("auto", type => type === "video/webm"), "video/webm;codecs=vp9,opus");
});
