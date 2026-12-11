import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MEDIA_CAMERAS, MAX_MEDIA_CAMERAS, MEDIA_ROOM_TTL_MS,
  isMediaRoomId, normalizeMediaCapacity, normalizeCameraName, parseMediaSignal
} from "../src/media-room-protocol.js";

test("media rooms default to six camera sources and allow larger bounded coverage rooms", () => {
  assert.equal(normalizeMediaCapacity(), 6);
  assert.equal(normalizeMediaCapacity(6), 6);
  assert.equal(normalizeMediaCapacity(9), 9);
  assert.equal(normalizeMediaCapacity(100), MAX_MEDIA_CAMERAS);
  assert.equal(normalizeMediaCapacity(0), 1);
  assert.equal(DEFAULT_MEDIA_CAMERAS, 6);
});

test("media room IDs require 24 lowercase hexadecimal characters", () => {
  assert.equal(isMediaRoomId("0123456789abcdef01234567"), true);
  assert.equal(isMediaRoomId("invalid"), false);
});

test("camera labels are normalized and bounded", () => {
  assert.equal(normalizeCameraName("  Stage Left  "), "Stage Left");
  assert.equal(normalizeCameraName(""), null);
  assert.equal(normalizeCameraName("x".repeat(80)).length, 40);
});

test("media signalling accepts valid SDP and ICE", () => {
  assert.equal(parseMediaSignal(JSON.stringify({type:"offer",to:"camera-1",sdp:"v=0"})).type, "offer");
  assert.equal(parseMediaSignal(JSON.stringify({type:"ice",to:"camera-1",candidate:{candidate:"candidate:1"}})).type, "ice");
});

test("media signalling rejects malformed or unauthorized message shapes", () => {
  assert.equal(parseMediaSignal(JSON.stringify({type:"admit"})), null);
  assert.equal(parseMediaSignal(JSON.stringify({type:"offer",to:"camera-1"})), null);
  assert.equal(parseMediaSignal(JSON.stringify({type:"kick"})), null);
  assert.equal(parseMediaSignal("x".repeat(300_000)), null);
});

test("media room lifetime is six hours or less", () => {
  assert.ok(MEDIA_ROOM_TTL_MS > 0 && MEDIA_ROOM_TTL_MS <= 6 * 60 * 60 * 1000);
});
