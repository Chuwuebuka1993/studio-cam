import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MEDIA_CAMERAS, MAX_MEDIA_CAMERAS, MEDIA_ROOM_TTL_MS,
  isMediaRoomId, normalizeMediaCapacity, normalizeCameraName, parseMediaSignal, buildMediaInviteUrl, isMediaSignalAllowedForRole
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


test("private media invite credentials are carried only in URL fragments", () => {
  const controller = new URL(buildMediaInviteUrl("https://example.com/studio-cam", {
    roomId: "0123456789abcdef01234567",
    role: "controller",
    token: "controller-secret-token-123456",
    serverOrigin: "https://sessions.example.workers.dev"
  }));
  assert.equal(controller.searchParams.get("mediaControl"), "0123456789abcdef01234567");
  assert.equal(controller.searchParams.has("controlKey"), false);
  assert.equal(new URLSearchParams(controller.hash.slice(1)).get("controlKey"), "controller-secret-token-123456");

  const camera = new URL(buildMediaInviteUrl("https://example.com/studio-cam", {
    roomId: "0123456789abcdef01234567",
    role: "camera",
    token: "camera-secret-token-123456789",
    cameraId: "0123456789abcdef",
    serverOrigin: "https://sessions.example.workers.dev"
  }));
  assert.equal(camera.searchParams.get("cameraId"), "0123456789abcdef");
  assert.equal(camera.searchParams.has("cameraKey"), false);
  assert.equal(new URLSearchParams(camera.hash.slice(1)).get("cameraKey"), "camera-secret-token-123456789");
});

test("media invite builder rejects insecure app origins and invalid camera IDs", () => {
  assert.throws(() => buildMediaInviteUrl("http://example.com", {
    roomId: "0123456789abcdef01234567", role: "controller",
    token: "controller-secret-token-123456", serverOrigin: "https://sessions.example.workers.dev"
  }));
  assert.throws(() => buildMediaInviteUrl("https://example.com", {
    roomId: "0123456789abcdef01234567", role: "camera",
    token: "camera-secret-token-123456789", cameraId: "bad",
    serverOrigin: "https://sessions.example.workers.dev"
  }));
});


test("media signalling enforces controller and camera role boundaries", () => {
  assert.equal(isMediaSignalAllowedForRole({type:"offer"}, "controller"), true);
  assert.equal(isMediaSignalAllowedForRole({type:"kick"}, "controller"), true);
  assert.equal(isMediaSignalAllowedForRole({type:"answer"}, "controller"), false);
  assert.equal(isMediaSignalAllowedForRole({type:"answer"}, "camera"), true);
  assert.equal(isMediaSignalAllowedForRole({type:"camera-left"}, "camera"), true);
  assert.equal(isMediaSignalAllowedForRole({type:"kick"}, "camera"), false);
  assert.equal(isMediaSignalAllowedForRole({type:"offer"}, "unknown"), false);
});


test("media invite builder rejects an insecure signalling service URL", () => {
  assert.throws(() => buildMediaInviteUrl("https://example.com", {
    roomId: "0123456789abcdef01234567",
    role: "controller",
    token: "controller-secret-token-123456",
    serverOrigin: "http://sessions.example.workers.dev"
  }));
});
