import { SESSION_PURPOSES, canPresentMediaFeed, classifySessionAsset } from "./src/session-studio.js";

const q = id => document.getElementById(id);
let panel, assetUrl = "", currentAsset = null, liveFeedActive = false;

function mountSessionStudio() {
  if (q("afaSessionStudio")) return;
  const style = document.createElement("style");
  style.textContent = `
  #afaSessionStudio{border:1px solid #35465c;border-radius:13px;padding:12px;background:#0c1521}
  #afaSessionStudio .ss-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  #afaSessionStudio .ss-tools{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}
  #afaSessionStudio button,#afaSessionStudio select{background:#243246;color:#eef3f9;border:1px solid #40516a;border-radius:9px;padding:9px;min-height:38px}
  #afaSessionStudio button[aria-pressed=true]{background:#d8e6df;color:#14221f}
  #afaSessionStage{min-height:240px;max-height:60vh;overflow:auto;border-radius:10px;background:#080d15;display:grid;place-items:center;padding:8px}#afaMeet .tiles:not(.ss-filmstrip) .tile.local{grid-column:1/-1;aspect-ratio:16/9}#afaMeet .tiles.ss-filmstrip{display:flex;overflow-x:auto;gap:8px;padding:6px 0}#afaMeet .tiles.ss-filmstrip .tile{flex:0 0 min(34vw,190px);aspect-ratio:16/9}#afaSessionStudio.ss-presentation #afaSessionStage{min-height:42vh}#afaSessionStudio.ss-presentation{order:0}
  #afaSessionStage iframe,#afaSessionStage img{width:100%;height:48vh;max-height:520px;object-fit:contain;border:0;background:#fff}
  #afaSessionStage .ss-empty{color:#aab7c9;text-align:center;padding:24px}
  #afaSessionStudio .ss-note{font-size:11px;color:#aab7c9;line-height:1.5}
  @media(max-width:760px){#afaSessionStage iframe,#afaSessionStage img{height:38vh}}
  `;
  document.head.append(style);
  panel = document.createElement("section");
  panel.id = "afaSessionStudio";
  panel.innerHTML = `
    <div class="ss-head"><strong>SESSION STUDIO · UNIVERSAL SESSION</strong><label class="ss-note">Purpose <select id="afaSessionPurpose"></select></label></div>
    <div class="ss-tools" role="group" aria-label="Session stage">
      <button data-stage="people" aria-pressed="true">People</button>
      <button data-stage="presentation" aria-pressed="false">Presentation</button>
      <button data-stage="screen" aria-pressed="false">Screen</button>
      <button data-stage="live-camera" aria-pressed="false">Live camera</button>
      <button data-stage="tools" aria-pressed="false">Tools</button>
    </div>
    <div id="afaSessionStage" aria-live="polite"><div class="ss-empty">People are on the main stage. Select a mode to present content or authorised live coverage.</div></div>
    <div class="ss-tools" id="afaSessionActions">
      <label><input id="afaSessionFile" type="file" accept=".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp" hidden> <button type="button" id="afaSessionChoose">Open PDF / slides / document / image</button></label>
      <button type="button" id="afaSessionShare">Share screen</button>
      <button type="button" id="afaSessionLive">Use authorised Media Control feed</button>
      <button type="button" id="afaSessionStopLive">Return to meeting camera</button>
    </div>
    <p class="ss-note" id="afaSessionStatus">Presentation files are local to this browser session. Opening a file does not share it; use screen sharing when participants must see your screen. PowerPoint and Word files can be shared through screen sharing; PDF and image files have an in-room preview.</p>
  `;
  const room = q("afaMeetRoom"), stage = room?.querySelector(".stage");
  if (!stage) return;
  stage.insertBefore(panel, q("afaMeetTiles"));
  const purpose = q("afaSessionPurpose");
  SESSION_PURPOSES.forEach(name => { const o=document.createElement("option");o.value=name;o.textContent=name;purpose.append(o); });
  panel.querySelectorAll("[data-stage]").forEach(b => b.addEventListener("click", () => setStage(b.dataset.stage)));
  q("afaSessionChoose").onclick = () => q("afaSessionFile").click();
  q("afaSessionFile").onchange = onAsset;
  q("afaSessionShare").onclick = () => { q("afaMeetScreen")?.click(); setStage("screen"); };
  q("afaSessionLive").onclick = connectLiveFeed;
  q("afaSessionStopLive").onclick = stopLiveFeed;
}

function setStage(stage) {
  panel?.querySelectorAll("[data-stage]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.stage === stage)));
  const area = q("afaSessionStage");
  if (!area) return;
  if (stage === "people") {
    area.innerHTML = '<div class="ss-empty">Participant cameras are displayed in the meeting stage above.</div>';
  } else if (stage === "presentation") {
    renderAsset();
  } else if (stage === "screen") {
    area.innerHTML = '<div class="ss-empty">Use Share screen below and choose the window, tab or screen you want participants to see.</div>';
  } else if (stage === "live-camera") {
    area.innerHTML = '<div class="ss-empty">Select “Use authorised Media Control feed”. Only the meeting host can connect a currently selected controller feed.</div>';
  } else {
    area.innerHTML = '<div class="ss-empty">Session tools: PDF and image preview, PowerPoint and document sharing, screen sharing, live camera coverage, meeting chat and participant moderation.</div>';
  }
}
function onAsset(event) {
  const file = event.target.files?.[0]; event.target.value = "";
  const kind = classifySessionAsset(file);
  if (!kind) { q("afaSessionStatus").textContent = "Unsupported file or file type mismatch. Choose a genuine PDF, PPTX, DOCX, PNG, JPEG or WebP file."; return; }
  if (assetUrl) URL.revokeObjectURL(assetUrl);
  assetUrl = URL.createObjectURL(file); currentAsset = { file, kind };
  setStage("presentation"); renderAsset();
  q("afaSessionStatus").textContent = kind === "powerpoint" || kind === "document"
    ? "File selected. Browser preview is not available for this format; start screen sharing and present the opened file in your presentation application."
    : "Local preview ready. This file is not visible to participants until you explicitly share your screen.";
}
function renderAsset() {
  const area = q("afaSessionStage"); if (!area) return;
  if (!currentAsset) { area.innerHTML = '<div class="ss-empty">Choose a PDF, slide deck, document or image to prepare a presentation.</div>'; return; }
  area.replaceChildren();
  if (currentAsset.kind === "pdf") {
    const frame = document.createElement("iframe"); frame.title = "PDF presentation preview"; frame.src = assetUrl; area.append(frame);
  } else if (currentAsset.kind === "image") {
    const img = document.createElement("img"); img.alt = "Presentation image preview"; img.src = assetUrl; area.append(img);
  } else {
    const note = document.createElement("div"); note.className = "ss-empty";
    note.textContent = currentAsset.file.name + " is ready. Open it in your presentation application, then use Share screen.";
    area.append(note);
  }
}
async function connectLiveFeed() {
  const stream = window.getStudioCamMediaProgramStream?.();
  const allowed = canPresentMediaFeed({ role: window.StudioCamMeeting?.role, authorised: !!stream, available: !!stream?.getVideoTracks?.().some(t => t.readyState === "live") });
  if (!allowed || !window.StudioCamMeeting?.setLiveCameraStream) {
    q("afaSessionStatus").textContent = "No authorised live feed is available. The Media Control controller must be active and select a connected camera first. Meeting guests cannot connect production feeds.";
    return;
  }
  try {
    await window.StudioCamMeeting.setLiveCameraStream(stream);
    liveFeedActive = true; setStage("live-camera");
    q("afaSessionStatus").textContent = "Authorised Media Control feed selected for this meeting. The private camera-room controls remain separate.";
  } catch (error) { q("afaSessionStatus").textContent = "Could not connect the live feed: " + error.message; }
}
async function stopLiveFeed() {
  if (!liveFeedActive) return;
  await window.StudioCamMeeting?.setLiveCameraStream(null);
  liveFeedActive = false; q("afaSessionStatus").textContent = "Returned to the meeting camera."; setStage("people");
}
function activate() {
  const observer = new MutationObserver(() => {
    if (!q("afaMeetRoom")?.classList.contains("hidden")) mountSessionStudio();
  });
  const room = q("afaMeetRoom");
  if (room) observer.observe(room, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("click", e => {
    if (e.target?.id === "afaMeetLeave") {
      if (assetUrl) URL.revokeObjectURL(assetUrl);
      assetUrl = ""; currentAsset = null; liveFeedActive = false;
      panel?.remove(); panel = null;
    }
  });
}
activate();
