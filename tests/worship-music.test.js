import test from "node:test";
import assert from "node:assert/strict";
import { frequencyToMidi, estimateTonalCenter, buildProgression, chordMidiNotes } from "../src/worship-music.js";

test("converts a measured vocal frequency into a MIDI note", () => {
  assert.equal(frequencyToMidi(440), 69);
  assert.equal(frequencyToMidi(0), null);
  assert.equal(frequencyToMidi(NaN), null);
});

test("estimates a tonal center from a sustained pitch-class history", () => {
  const notes = [60,64,67,60,62,64,67,69,60,64,67,72,67,64,60];
  const result = estimateTonalCenter(notes);
  assert.equal(result.key, "C");
  assert.equal(result.mode, "major");
});

test("builds style-specific, diatonic worship and praise progressions", () => {
  const worship = buildProgression("C", "major", "worship");
  const praise = buildProgression("C", "major", "praise");
  assert.equal(worship.length, 4);
  assert.equal(praise.length, 4);
  assert.notDeepEqual(worship, praise);
  assert.ok(worship.every(chord => chord.notes.length >= 3));
});

test("transposes chord notes into the selected key without leaving MIDI range", () => {
  const notes = chordMidiNotes("D", "major", "I");
  assert.deepEqual(notes, [62,66,69]);
  assert.ok(notes.every(note => note >= 36 && note <= 84));
});

test("rejects unsupported styles and malformed key inputs", () => {
  assert.throws(() => buildProgression("H", "major", "worship"), /key/i);
  assert.throws(() => buildProgression("C", "major", "metal"), /style/i);
});
