import test from "node:test";
import assert from "node:assert/strict";
import { isRoomId, isAllowedOrigin, parseSignalMessage, MAX_VIEWERS, ROOM_TTL_MS } from "../src/room-protocol.js";

test("room IDs accept only 24 lowercase hexadecimal characters", () => {
  assert.equal(isRoomId("0123456789abcdef01234567"), true);
  assert.equal(isRoomId("../secret"), false);
  assert.equal(isRoomId("ABCDEF0123456789ABCDEF01"), false);
  assert.equal(isRoomId("short"), false);
});

test("room origin check requires the exact configured HTTPS origin", () => {
  assert.equal(isAllowedOrigin("https://studio.example", "https://studio.example"), true);
  assert.equal(isAllowedOrigin("http://studio.example", "https://studio.example"), false);
  assert.equal(isAllowedOrigin("https://evil.example", "https://studio.example"), false);
  assert.equal(isAllowedOrigin("null", "https://studio.example"), false);
});

test("signalling parser rejects malformed, oversized and unknown messages", () => {
  assert.equal(parseSignalMessage("{"), null);
  assert.equal(parseSignalMessage("x".repeat(256001)), null);
  assert.equal(parseSignalMessage(JSON.stringify({type:"admin"})), null);
  assert.equal(parseSignalMessage(JSON.stringify({type:"offer",to:"peer"})), null);
});

test("signalling parser accepts a bounded offer and ICE candidate", () => {
  assert.deepEqual(parseSignalMessage({to:"peer",type:"offer",sdp:"v=0"}), null);
  assert.equal(parseSignalMessage(JSON.stringify({to:"peer",type:"offer",sdp:"v=0"})).type, "offer");
  assert.equal(parseSignalMessage(JSON.stringify({to:"peer",type:"ice",candidate:{candidate:"candidate:1"}})).type, "ice");
});

test("room limits and expiry are finite", () => {
  assert.equal(MAX_VIEWERS, 6);
  assert.equal(ROOM_TTL_MS, 6 * 60 * 60 * 1000);
});
