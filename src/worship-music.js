const NOTE_NAMES = Object.freeze(["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]);
const MAJOR = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const MINOR = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const CHORDS = {
  major: { I:[0,4,7], ii:[2,5,9], iii:[4,7,11], IV:[5,9,0], V:[7,11,2], vi:[9,0,4], vii:[11,2,5] },
  minor: { i:[0,3,7], ii:[2,5,8], III:[3,7,10], iv:[5,8,0], v:[7,10,2], VI:[8,0,3], VII:[10,2,5] }
};
const PROGRESSIONS = {
  worship: { major:["I","vi","IV","V"], minor:["i","VI","III","VII"] },
  praise: { major:["I","V","vi","IV"], minor:["i","VII","VI","VII"] },
  spoken: { major:["I","IV","I","V"], minor:["i","VI","i","VII"] }
};

export function frequencyToMidi(frequency) {
  if (!Number.isFinite(frequency) || frequency <= 0) return null;
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  return midi >= 24 && midi <= 96 ? midi : null;
}

export function estimateTonalCenter(midiNotes) {
  if (!Array.isArray(midiNotes) || midiNotes.length < 6) return null;
  const histogram = Array(12).fill(0);
  for (const note of midiNotes) if (Number.isFinite(note)) histogram[((Math.round(note) % 12) + 12) % 12]++;
  const total = histogram.reduce((sum, value) => sum + value, 0);
  if (total < 6) return null;
  const mean = total / 12;
  const centered = histogram.map(value => value - mean);
  const score = profile => {
    const avg = profile.reduce((sum, value) => sum + value, 0) / 12;
    const p = profile.map(value => value - avg);
    const numerator = centered.reduce((sum, value, i) => sum + value * p[i], 0);
    const a = Math.sqrt(centered.reduce((sum, value) => sum + value * value, 0));
    const b = Math.sqrt(p.reduce((sum, value) => sum + value * value, 0));
    return a && b ? numerator / (a * b) : 0;
  };
  let best = { key: "C", mode: "major", confidence: -1 };
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const [mode, profile] of [["major", MAJOR], ["minor", MINOR]]) {
      const rotated = profile.map((_, i) => profile[(i - tonic + 12) % 12]);
      const confidence = score(rotated);
      if (confidence > best.confidence) best = { key: NOTE_NAMES[tonic], mode, confidence };
    }
  }
  return best;
}

export function chordMidiNotes(key, mode, degree) {
  const tonic = NOTE_NAMES.indexOf(key);
  if (tonic < 0) throw new Error("Invalid key");
  const intervals = CHORDS[mode]?.[degree];
  if (!intervals) throw new Error("Invalid chord degree or mode");
  return intervals.map(interval => 60 + ((tonic + interval) % 12));
}

export function buildProgression(key, mode = "major", style = "worship") {
  if (!NOTE_NAMES.includes(key)) throw new Error("Invalid key");
  const degrees = PROGRESSIONS[style]?.[mode];
  if (!degrees) throw new Error("Invalid style or mode");
  return degrees.map(degree => ({ degree, notes: chordMidiNotes(key, mode, degree) }));
}

export const MUSICAL_KEYS = NOTE_NAMES;
