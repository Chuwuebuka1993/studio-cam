import test from "node:test";
import assert from "node:assert/strict";
import { setMediaCameraConnected, removeMediaCameraAssignment } from "../src/media-room-protocol.js";

const cameraId = "0123456789abcdef";

test("camera disconnect preserves its assigned private link for reconnect", () => {
  const room = { cameras: [{ cameraId, cameraName: "Stage Left", tokenHash: "hashed-secret", connected: true }] };
  assert.equal(setMediaCameraConnected(room, cameraId, false), true);
  assert.equal(room.cameras.length, 1);
  assert.equal(room.cameras[0].connected, false);
  assert.equal(room.cameras[0].tokenHash, "hashed-secret");
  assert.equal(setMediaCameraConnected(room, cameraId, true), true);
  assert.equal(room.cameras[0].connected, true);
});

test("controller removal revokes the assigned camera link", () => {
  const room = { cameras: [{ cameraId, cameraName: "Stage Left", tokenHash: "hashed-secret", connected: false }] };
  assert.equal(removeMediaCameraAssignment(room, cameraId), true);
  assert.deepEqual(room.cameras, []);
});

test("camera lifecycle helpers reject unknown slots without mutating the room", () => {
  const room = { cameras: [{ cameraId, connected: false }] };
  assert.equal(setMediaCameraConnected(room, "ffffffffffffffff", true), false);
  assert.equal(removeMediaCameraAssignment(room, "ffffffffffffffff"), false);
  assert.equal(room.cameras.length, 1);
});
