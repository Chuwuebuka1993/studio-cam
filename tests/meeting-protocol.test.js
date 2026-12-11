import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_MEETING_PARTICIPANTS,
  MEETING_TTL_MS,
  isMeetingId,
  normalizeMeetingCapacity,
  normalizeDisplayName,
  parseMeetingMessage,
  buildMeetingInviteUrl
} from "../src/meeting-protocol.js";

test("meeting capacity defaults to four and cannot exceed the safe mesh limit", () => {
  assert.equal(normalizeMeetingCapacity(undefined), MAX_MEETING_PARTICIPANTS);
  assert.equal(normalizeMeetingCapacity(100), MAX_MEETING_PARTICIPANTS);
  assert.equal(normalizeMeetingCapacity(1), 2);
  assert.equal(normalizeMeetingCapacity(3), 3);
});

test("meeting IDs require 24 lowercase hexadecimal characters", () => {
  assert.equal(isMeetingId("0123456789abcdef01234567"), true);
  assert.equal(isMeetingId("not-a-room"), false);
  assert.equal(isMeetingId("0123456789abcdef0123456Z"), false);
});

test("display names are trimmed, bounded and reject empty values", () => {
  assert.equal(normalizeDisplayName("  Chukwuebuka  "), "Chukwuebuka");
  assert.equal(normalizeDisplayName(""), null);
  assert.equal(normalizeDisplayName("x".repeat(80)).length, 40);
});

test("meeting signalling accepts valid SDP and ICE messages", () => {
  assert.deepEqual(parseMeetingMessage(JSON.stringify({
    type: "offer", to: "peer-123", sdp: "v=0\\r\\n"
  })), { type: "offer", to: "peer-123", sdp: "v=0\\r\\n" });
  assert.equal(parseMeetingMessage(JSON.stringify({
    type: "ice", to: "peer-123", candidate: { candidate: "candidate:1" }
  })).type, "ice");
});

test("meeting signalling rejects oversized, unknown and malformed messages", () => {
  assert.equal(parseMeetingMessage("x".repeat(300_000)), null);
  assert.equal(parseMeetingMessage(JSON.stringify({ type: "admin-root" })), null);
  assert.equal(parseMeetingMessage(JSON.stringify({ type: "offer", to: "p" })), null);
  assert.equal(parseMeetingMessage(JSON.stringify({ type: "kick" })), null);
});

test("meeting lifetime is finite and not the six-hour camera-share lifetime", () => {
  assert.ok(MEETING_TTL_MS > 0);
  assert.ok(MEETING_TTL_MS <= 3 * 60 * 60 * 1000);
});


test("meeting invitation credentials are kept in the URL fragment, not the query", () => {
  const invite = new URL(buildMeetingInviteUrl("https://example.com/studio-cam", {
    meetingId: "0123456789abcdef01234567",
    inviteToken: "invite-secret-token-123456789",
    serverOrigin: "https://sessions.example.workers.dev"
  }));
  assert.equal(invite.searchParams.get("meeting"), "0123456789abcdef01234567");
  assert.equal(invite.searchParams.get("server"), "https://sessions.example.workers.dev");
  assert.equal(invite.searchParams.has("invite"), false);
  assert.equal(new URLSearchParams(invite.hash.slice(1)).get("invite"), "invite-secret-token-123456789");
});
