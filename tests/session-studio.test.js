import test from "node:test";
import assert from "node:assert/strict";
import {
  SESSION_STAGES,
  SESSION_PURPOSES,
  canPresentMediaFeed,
  classifySessionAsset
} from "../src/session-studio.js";

test("universal session stages cover people, presentation, screen and live coverage", () => {
  assert.deepEqual(SESSION_STAGES, ["people", "presentation", "screen", "live-camera", "tools"]);
});

test("session purposes are universal rather than classroom-specific", () => {
  for (const purpose of ["Meeting", "Learning & Training", "Live Programme", "Presentation", "Election & Assembly", "Incident Coordination"]) {
    assert.ok(SESSION_PURPOSES.includes(purpose));
  }
});

test("only an active host can select an authorised Media Control feed", () => {
  assert.equal(canPresentMediaFeed({ role: "host", authorised: true, available: true }), true);
  assert.equal(canPresentMediaFeed({ role: "guest", authorised: true, available: true }), false);
  assert.equal(canPresentMediaFeed({ role: "host", authorised: false, available: true }), false);
  assert.equal(canPresentMediaFeed({ role: "host", authorised: true, available: false }), false);
});

test("session assets classify safe presentation formats without trusting file names alone", () => {
  assert.equal(classifySessionAsset({ name: "agenda.pdf", type: "application/pdf" }), "pdf");
  assert.equal(classifySessionAsset({ name: "slides.pptx", type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }), "powerpoint");
  assert.equal(classifySessionAsset({ name: "photo.png", type: "image/png" }), "image");
  assert.equal(classifySessionAsset({ name: "payload.exe", type: "application/octet-stream" }), null);
  assert.equal(classifySessionAsset({ name: "fake.pdf", type: "application/octet-stream" }), null);
});
