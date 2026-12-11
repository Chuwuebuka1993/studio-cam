import { buildProgression, estimateTonalCenter, frequencyToMidi, MUSICAL_KEYS } from "./src/worship-music.js";
import { refreshMeetingAudioAfterAccompanimentStop } from "./src/worship-lifecycle.js";

const $ = id => document.getElementById(id);
let audio, inputSource, inputStream, analyser, samples, destination, pianoBus, monitorBus, programMixNodes = [];
let timer = 0, pitchTimer = 0, chordIndex = 0, progression = [], notes = [], lastCandidate = "", candidateCount = 0;
let active = false, currentStyle = "worship", currentKey = "C", currentMode = "major", bpm = 72;
const HISTORY_LIMIT = 80;

function detectPitch(buffer, sampleRate) {
  let energy = 0;
  for (let i = 0; i < buffer.length; i += 2) energy += buffer[i] * buffer[i];
  const rms = Math.sqrt(energy / (buffer.length / 2));
  if (rms < 0.012) return null;
  const minLag = Math.floor(sampleRate / 950);
  const maxLag = Math.min(Math.floor(sampleRate / 75), Math.floor(buffer.length / 2));
  let bestLag = -1, bestScore = 0;
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let cross = 0, left = 0, right = 0;
    for (let i = 0; i < buffer.length - lag; i += 3) {
      const a = buffer[i], b = buffer[i + lag];
      cross += a * b; left += a * a; right += b * b;
    }
    const score = cross / Math.sqrt((left * right) || 1);
    if (score > bestScore) { bestScore = score; bestLag = lag; }
  }
  if (bestLag < 0 || bestScore < 0.72) return null;
  return frequencyToMidi(sampleRate / bestLag);
}

function ensureAudio() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) throw new Error("Web Audio is not supported by this browser.");
  if (!audio) {
    audio = new AudioCtor();
    destination = audio.createMediaStreamDestination();
    analyser = audio.createAnalyser();
    analyser.fftSize = 2048;
    samples = new Float32Array(analyser.fftSize);
    pianoBus = audio.createGain(); pianoBus.gain.value = 0.14;
    monitorBus = audio.createGain(); monitorBus.gain.value = 0.10;
    pianoBus.connect(destination);
    pianoBus.connect(monitorBus); monitorBus.connect(audio.destination);
  }
  const stream = window.getStudioCamMicStream?.();
  if (stream && stream !== inputStream) {
    inputSource?.disconnect();
    inputStream = stream;
    inputSource = audio.createMediaStreamSource(stream);
    inputSource.connect(analyser);
    inputSource.connect(destination);
  }
  return audio;
}

function playPianoNote(midi, when, duration) {
  const hz = 440 * Math.pow(2, (midi - 69) / 12);
  const partials = [{ratio:1,level:0.72,type:"triangle"},{ratio:2,level:0.20,type:"sine"},{ratio:3,level:0.08,type:"sine"}];
  for (const part of partials) {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = part.type; osc.frequency.setValueAtTime(hz * part.ratio, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(part.level, when + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain); gain.connect(pianoBus);
    osc.start(when); osc.stop(when + duration + 0.03);
  }
}

function playChord(chord) {
  if (!audio || !active) return;
  const now = audio.currentTime + 0.04;
  const duration = Math.max(1.4, 4 * 60 / bpm * 0.94);
  const voicing = [...chord.notes.map(n => n - 12), ...chord.notes, chord.notes[0] + 12];
  voicing.forEach((note, index) => playPianoNote(note, now + index * 0.012, duration));
  const label = $("worshipChord");
  if (label) label.textContent = chord.degree + " · " + currentKey + " " + currentMode;
}

function setProgression(reset = true) {
  progression = buildProgression(currentKey, currentMode, currentStyle);
  if (reset) chordIndex = 0;
  if (active) {
    clearInterval(timer);
    playChord(progression[chordIndex % progression.length]);
    chordIndex = (chordIndex + 1) % progression.length;
    timer = setInterval(() => {
      playChord(progression[chordIndex % progression.length]);
      chordIndex = (chordIndex + 1) % progression.length;
    }, 4 * 60 / bpm * 1000);
  }
}

function updateDetectedKey() {
  if (!analyser) return;
  analyser.getFloatTimeDomainData(samples);
  let energy = 0;
  for (let i = 0; i < samples.length; i += 2) energy += samples[i] * samples[i];
  const voiceRms = Math.sqrt(energy / (samples.length / 2));
  const speaking = voiceRms > 0.022;
  const baseVolume = Number($("worshipVolume").value) / 100;
  const ducked = speaking && $("worshipDuck")?.checked;
  pianoBus.gain.setTargetAtTime(baseVolume * (ducked ? 0.42 : 1), audio.currentTime, ducked ? 0.08 : 0.45);
  if ($("worshipKey").value !== "auto") return;
  const midi = detectPitch(samples, audio.sampleRate);
  if (midi === null) return;
  notes.push(midi); if (notes.length > HISTORY_LIMIT) notes.shift();
  const estimate = estimateTonalCenter(notes);
  if (!estimate || estimate.confidence < 0.18) return;
  const candidate = estimate.key + ":" + estimate.mode;
  if (candidate === lastCandidate) candidateCount++;
  else { lastCandidate = candidate; candidateCount = 1; }
  if (candidateCount >= 5 && (estimate.key !== currentKey || estimate.mode !== currentMode)) {
    currentKey = estimate.key; currentMode = estimate.mode;
    $("worshipDetected").textContent = "Detected key: " + currentKey + " " + currentMode;
    setProgression();
  } else if ($("worshipDetected")) {
    $("worshipDetected").textContent = "Listening · vocal note " + MUSICAL_KEYS[midi % 12] + " · key estimate " + (estimate.key + " " + estimate.mode);
  }
}

function startPitchTracking() {
  clearInterval(pitchTimer);
  pitchTimer = setInterval(updateDetectedKey, 180);
}
async function stop() {
  active = false; clearInterval(timer); clearInterval(pitchTimer);
  timer = pitchTimer = 0;
  if (pianoBus && audio) pianoBus.gain.setTargetAtTime(0, audio.currentTime, 0.04);
  // Keep the mic-to-output graph alive so an active recording or live stream does not lose audio.
  // The AudioContext is released on pagehide; stopping accompaniment only silences the instrument.
  $("worshipStart").textContent = "Start accompaniment";
  $("worshipStatus").textContent = "Accompaniment stopped.";
  try {
    await refreshMeetingAudioAfterAccompanimentStop(window.StudioCamMeeting);
  } catch (error) {
    $("worshipStatus").textContent = "Accompaniment stopped. Meeting audio refresh failed: " + error.message;
  }
}
async function start() {
  try {
    ensureAudio();
    await audio.resume();
    active = true;
    pianoBus.gain.setTargetAtTime(Number($("worshipVolume").value) / 100, audio.currentTime, 0.08);
    currentStyle = $("worshipStyle").value;
    bpm = Number($("worshipTempo").value) || 72;
    if ($("worshipKey").value !== "auto") {
      currentKey = $("worshipKey").value;
      currentMode = $("worshipMode").value;
    }
    notes = []; lastCandidate = ""; candidateCount = 0;
    $("worshipStart").textContent = "Stop accompaniment";
    $("worshipStatus").textContent = "Soft original piano-like accompaniment is active. Use headphones to reduce microphone feedback.";
    setProgression(); startPitchTracking();
    await window.StudioCamMeeting?.refreshAudioTrack?.();
  } catch (error) {
    $("worshipStatus").textContent = "Could not start accompaniment: " + error.message;
  }
}

function mount() {
  if (!$("p-aud") || $("worshipPanel")) return;
  const panel = document.createElement("section");
  panel.id = "worshipPanel";
  panel.style.cssText = "margin-top:14px;padding:12px;border:1px solid #45404a;border-radius:12px;background:#17151b";
  panel.innerHTML = `
    <div style="font-weight:700;margin-bottom:8px">WORSHIP & MUSIC BED</div>
    <p class="n">Generate a quiet, original piano-like accompaniment for preaching, singing and presentations. No commercial songs or music files are bundled.</p>
    <div class="n">Arrangement</div>
    <select id="worshipStyle" style="width:100%;margin-bottom:8px">
      <option value="worship">Nigerian Gospel Worship · gentle chords</option>
      <option value="praise">Praise · brighter rhythmic chords</option>
      <option value="spoken">Spoken Word · slow, restrained chords</option>
    </select>
    <div class="n">Key</div>
    <select id="worshipKey" style="width:100%;margin-bottom:8px">
      <option value="auto">Follow singer · auto-detect key</option>
      ${MUSICAL_KEYS.map(key => `<option value="${key}">${key}</option>`).join("")}
    </select>
    <div class="n">Mode</div>
    <select id="worshipMode" style="width:100%;margin-bottom:8px"><option value="major">Major</option><option value="minor">Minor</option></select>
    <label class="n">Tempo <span id="worshipTempoValue">72 BPM</span><input id="worshipTempo" type="range" min="55" max="125" value="72" style="width:100%"></label>
    <label class="n">Music level <input id="worshipVolume" type="range" min="0" max="35" value="14" style="width:100%"></label>
    <label class="n"><input id="worshipDuck" type="checkbox" checked> Automatically lower music while speaking or singing</label>
    <div class="row" style="display:flex;gap:8px;align-items:center;margin:8px 0">
      <button id="worshipStart" type="button">Start accompaniment</button>
      <strong id="worshipChord" class="n">Ready</strong>
    </div>
    <p class="n" id="worshipDetected">Auto key detection waits for a sustained vocal melody.</p>
    <p class="n" id="worshipStatus">Off by default. Start before camera recording or Go Live; meeting audio can switch during a session.</p>
  `;
  $("p-aud").append(panel);
  $("worshipStart").addEventListener("click", () => active ? stop() : start());
  $("worshipStyle").addEventListener("change", () => { currentStyle = $("worshipStyle").value; if (active) setProgression(); });
  $("worshipKey").addEventListener("change", () => {
    if ($("worshipKey").value !== "auto") { currentKey = $("worshipKey").value; currentMode = $("worshipMode").value; setProgression(); }
    else { notes = []; lastCandidate = ""; candidateCount = 0; $("worshipDetected").textContent = "Listening for the singer's tonal centre."; }
  });
  $("worshipMode").addEventListener("change", () => { currentMode = $("worshipMode").value; if (active && $("worshipKey").value !== "auto") setProgression(); });
  $("worshipTempo").addEventListener("input", () => { bpm = Number($("worshipTempo").value); $("worshipTempoValue").textContent = bpm + " BPM"; if (active) setProgression(); });
  $("worshipVolume").addEventListener("input", () => { if (pianoBus) pianoBus.gain.setTargetAtTime(Number($("worshipVolume").value) / 100, audio.currentTime, 0.08); });
}

window.StudioCamWorship = {
  getOutputStream() {
    if (!active) return null;
    try { ensureAudio(); return destination?.stream || null; } catch { return null; }
  },
  stop,
  refreshInput() { if (active) ensureAudio(); },
  mixProgramStream(base) {
    if (!active || !base?.getVideoTracks) return base;
    ensureAudio();
    const mix = audio.createMediaStreamDestination();
    const source = base.getAudioTracks().length
      ? audio.createMediaStreamSource(new MediaStream(base.getAudioTracks())) : null;
    source?.connect(mix);
    pianoBus.connect(mix);
    programMixNodes.push({ source, mix });
    return new MediaStream([...base.getVideoTracks(), ...mix.stream.getAudioTracks()]);
  },
  stopProgramMix() {
    for (const item of programMixNodes) {
      try { item.source?.disconnect(); } catch {}
      try { pianoBus?.disconnect(item.mix); } catch {}
      try { item.mix.stream.getTracks().forEach(track => track.stop()); } catch {}
    }
    programMixNodes = [];

  }
};
mount();
window.addEventListener("pagehide", () => { stop(); if (audio) audio.close().catch(() => {}); });
