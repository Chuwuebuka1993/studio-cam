import test from "node:test";
import assert from "node:assert/strict";
import { refreshMeetingAudioAfterAccompanimentStop } from "../src/worship-lifecycle.js";

test("stopping accompaniment is safe when no meeting is active", async () => {
  assert.equal(await refreshMeetingAudioAfterAccompanimentStop(undefined), false);
  assert.equal(await refreshMeetingAudioAfterAccompanimentStop(null), false);
  assert.equal(await refreshMeetingAudioAfterAccompanimentStop({}), false);
});

test("stopping accompaniment refreshes an active meeting audio track", async () => {
  let refreshCount = 0;
  const meeting = {
    async refreshAudioTrack() { refreshCount += 1; }
  };
  assert.equal(await refreshMeetingAudioAfterAccompanimentStop(meeting), true);
  assert.equal(refreshCount, 1);
});

test("meeting audio refresh failures remain observable to the caller", async () => {
  const meeting = {
    async refreshAudioTrack() { throw new Error("track replacement failed"); }
  };
  await assert.rejects(
    refreshMeetingAudioAfterAccompanimentStop(meeting),
    /track replacement failed/
  );
});
