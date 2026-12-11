const $id = id => document.getElementById(id);
const state = { service:"", roomId:"", ownerToken:"", socket:null, stream:null, peers:new Map(), ownerPeerId:null, viewer:false, closed:false };
const storedService = () => { try { return localStorage.getItem("studiocam.sessionService") || ""; } catch { return ""; } };
const cleanBase = value => {
  const u = new URL(value);
  if (u.protocol !== "https:") throw new Error("The session service must use HTTPS.");
  return u.origin;
};
const wsBase = value => value.replace(/^https:/, "wss:");
const send = payload => {
  if (state.socket?.readyState === WebSocket.OPEN) state.socket.send(JSON.stringify(payload));
};
const loadQr = () => new Promise((resolve, reject) => {
  if (window.QRCode) return resolve(window.QRCode);
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js";
  s.onload = () => window.QRCode ? resolve(window.QRCode) : reject(new Error("QR library unavailable"));
  s.onerror = () => reject(new Error("Could not load QR generator. The link can still be copied."));
  document.head.append(s);
});
function addStyles() {
  const style = document.createElement("style");
  style.textContent = `
  #scShare{position:fixed;z-index:40;inset:0;background:#000b;display:none;align-items:center;justify-content:center;padding:16px}
  #scShare .panel{width:min(520px,100%);max-height:90vh;overflow:auto;background:#101116;border:1px solid #343640;border-radius:20px;padding:18px;box-shadow:0 20px 70px #000}
  #scShare h2{font-size:20px;margin:0 0 8px}#scShare p{color:#b8bdc9;font-size:13px;line-height:1.5}
  #scShare input[type=url]{width:100%;background:#20232c;color:white;border:1px solid #454957;border-radius:10px;padding:11px;font:inherit}
  #scShare .actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
  #scShare button{min-height:42px}#scShare .primary{background:#e8b44c;color:#111;font-weight:700}
  #scQr{display:block;width:200px;height:200px;background:white;padding:8px;border-radius:12px;margin:12px auto}
  #scViewer{position:fixed;z-index:60;inset:0;background:#050609;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:12px}
  #scViewer video{width:100%;max-height:78vh;object-fit:contain;background:#000;border-radius:12px}
  #scViewer .status{color:#e8b44c;font-size:14px;text-align:center}
  #scViewer button{background:#252832;padding:10px 18px}
  body.sc-viewer #cv,body.sc-viewer .top,body.sc-viewer #msg,body.sc-viewer #bStart,body.sc-viewer .rail,body.sc-viewer .bot,body.sc-viewer #sheet,body.sc-viewer #vw{display:none!important}
  `;
  document.head.append(style);
}
function createPanel() {
  const panel = document.createElement("div");
  panel.id = "scShare";
  panel.innerHTML = `<section class="panel" role="dialog" aria-modal="true" aria-labelledby="scTitle">
    <h2 id="scTitle">Single Camera Viewer</h2>
    <p id="scStatus">Create a single-camera viewer link. Anyone with this bearer link can watch while the session is active. This is not the private multi-camera Media Control room.</p>
    <label class="n" for="scService">Session service URL</label>
    <input id="scService" type="url" placeholder="https://your-session-service.workers.dev" autocomplete="url">
    <label class="c"><input id="scConsent" type="checkbox"> I understand that anyone with this private link can watch my live camera.</label>
    <div class="actions"><button id="scCreate" class="primary">Create viewer link</button><button id="scClose">Close</button></div>
    <div id="scResult" hidden>
      <canvas id="scQr" width="200" height="200"></canvas>
      <label class="n" for="scLink">Viewer link</label><input id="scLink" type="url" readonly>
      <p id="scCount">Waiting for viewers… Maximum 6 in this small-room mode.</p>
      <div class="actions"><button id="scCopy">Copy link</button><button id="scWhatsApp">Share to WhatsApp</button><button id="scStop" class="primary">End session</button></div>
    </div>
  </section>`;
  document.body.append(panel);
  $id("scService").value = storedService();
  $id("scClose").onclick = () => panel.style.display = "none";
  $id("scCreate").onclick = createSession;
  $id("scCopy").onclick = async () => {
    try { await navigator.clipboard.writeText($id("scLink").value); $id("scStatus").textContent = "Viewer link copied."; }
    catch { $id("scLink").select(); $id("scStatus").textContent = "Select and copy the viewer link."; }
  };
  $id("scWhatsApp").onclick = () => {
    const text = encodeURIComponent("Watch my live Studio Cam session: " + $id("scLink").value);
    window.open("https://wa.me/?text=" + text, "_blank", "noopener");
  };
  $id("scStop").onclick = endSession;
  return panel;
}
async function createSession() {
  if (state.roomId) { $id("scStatus").textContent = "A session is already active. End it before creating another."; return; }
  const button = $id("scCreate"), status = $id("scStatus");
  if (!window.getStudioCamStream) {
    status.textContent = "Start the camera first. The viewer session shares the processed Studio Cam output.";
    return;
  }
  state.stream = window.getStudioCamStream();
  if (!state.stream) {
    status.textContent = "Start the camera first. The viewer session shares the processed Studio Cam output.";
    return;
  }
  if (!$id("scConsent").checked) { status.textContent = "Confirm the camera-sharing notice before creating a link."; return; }
  let base;
  try { base = cleanBase($id("scService").value.trim()); }
  catch (e) { status.textContent = e.message; return; }
  button.disabled = true; status.textContent = "Creating a private session…";
  try {
    const response = await fetch(base + "/api/rooms", {
      method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({consent:true})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Session service rejected the request.");
    state.service = base; state.roomId = data.roomId; state.ownerToken = data.ownerToken;
    try { localStorage.setItem("studiocam.sessionService", base); } catch {}
    const viewerUrl = data.viewerUrl + "&server=" + encodeURIComponent(base);
    $id("scLink").value = viewerUrl;
    $id("scResult").hidden = false;
    status.textContent = "Session created. Keep this page open while sharing your camera.";
    try {
      const QR = await loadQr();
      await QR.toCanvas($id("scQr"), viewerUrl, {width:200, margin:1, errorCorrectionLevel:"M"});
    } catch { const c=$id("scQr").getContext("2d"); c.fillStyle="#fff"; c.fillRect(0,0,200,200); c.fillStyle="#111"; c.font="12px sans-serif"; c.fillText("QR unavailable",55,100); }
    await connectOwner();
  } catch (e) {
    status.textContent = "Could not create session: " + e.message;
  } finally { button.disabled = false; }
}
async function connectOwner() {
  const url = wsBase(state.service) + "/api/rooms/" + state.roomId + "/ws?role=owner&token=" + encodeURIComponent(state.ownerToken);
  state.socket = new WebSocket(url);
  state.socket.onmessage = event => {
    let message; try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === "viewer-joined" || message.type === "viewer-ready") createPeer(message.peerId);
    if (message.type === "answer") acceptAnswer(message);
    if (message.type === "ice") addIce(message);
    if (message.type === "viewer-left" || message.type === "kick") dropPeer(message.peerId || message.from);
    if (message.type === "session-ended") showOwnerEnded(message.reason);
  };
  state.socket.onopen = () => { $id("scCount").textContent = "Session active. Waiting for viewers…"; };
  state.socket.onerror = () => { $id("scStatus").textContent = "Signalling connection failed. Check the session service URL and deployment."; };
  state.socket.onclose = () => { if (!state.closed) $id("scStatus").textContent = "Session connection closed."; };
}
async function createPeer(peerId) {
  if (!peerId || state.peers.has(peerId) || state.peers.size >= 6) return;
  try {
    const stream = state.stream || window.getStudioCamStream();
    if (!stream) throw new Error("Camera output is unavailable.");
    const pc = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    state.peers.set(peerId, pc);
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    pc.onicecandidate = e => { if (e.candidate) send({type:"ice",to:peerId,candidate:e.candidate}); };
    pc.onconnectionstatechange = () => {
      const active = [...state.peers.values()].filter(p => p.connectionState === "connected").length;
      $id("scCount").textContent = active + " viewer connection(s) active. Maximum 6.";
      if (["failed","closed"].includes(pc.connectionState)) dropPeer(peerId);
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIce(pc);
    send({type:"offer",to:peerId,sdp:pc.localDescription.sdp});
  } catch (e) { $id("scStatus").textContent = "Could not connect a viewer: " + e.message; }
}
function waitForIce(pc) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise(resolve => { const done=()=>{ if(pc.iceGatheringState==="complete"){pc.removeEventListener("icegatheringstatechange",done);resolve();} }; pc.addEventListener("icegatheringstatechange",done); setTimeout(resolve,5000); });
}
async function acceptAnswer(message) {
  const pc = state.peers.get(message.from);
  if (!pc) return;
  try { await pc.setRemoteDescription({type:"answer",sdp:message.sdp}); } catch {}
}
async function addIce(message) {
  const pc = state.peers.get(message.from);
  if (!pc || !message.candidate) return;
  try { await pc.addIceCandidate(message.candidate); } catch {}
}
function dropPeer(peerId) {
  const pc = state.peers.get(peerId);
  if (pc) { pc.close(); state.peers.delete(peerId); }
}
function stopOwnerMedia() {
  if (state.stream) { state.stream.getTracks().forEach(t => t.stop()); state.stream = null; }
  window.stopStudioCamShare?.();
  for (const id of state.peers.keys()) dropPeer(id);
}
async function endSession() {
  state.closed = true;
  try {
    await fetch(state.service + "/api/rooms/" + state.roomId, {
      method:"DELETE", headers:{authorization:"Bearer " + state.ownerToken}
    });
  } catch {}
  try { state.socket?.close(); } catch {}
  stopOwnerMedia();
  state.roomId = ""; state.ownerToken = "";
  $id("scStatus").textContent = "Session ended. The viewer link has been revoked.";
  $id("scResult").hidden = true;
  state.closed = false;
}
function showOwnerEnded(reason) {
  stopOwnerMedia();
  $id("scStatus").textContent = reason === "expired" ? "This session expired." : "The session has ended.";
  $id("scResult").hidden = true;
}
function openViewer(roomId, token, service) {
  state.viewer = true;
  try { history.replaceState(null, "", location.pathname); } catch {}
  document.body.classList.add("sc-viewer");
  const root = document.createElement("main");
  root.id = "scViewer";
  root.innerHTML = `<h2>Studio Cam · Live Viewer</h2><video id="scRemote" autoplay playsinline controls></video><div class="status" id="scViewerStatus">Connecting to the camera owner…</div><button id="scViewerExit">Leave session</button><p class="n">Viewer mode · Your camera and microphone are not accessed.</p>`;
  document.body.append(root);
  $id("scViewerExit").onclick = () => { try { state.socket?.close(); } catch {} root.remove(); document.body.classList.remove("sc-viewer"); location.href = location.pathname; };
  const url = wsBase(service) + "/api/rooms/" + roomId + "/ws?role=viewer&token=" + encodeURIComponent(token);
  state.socket = new WebSocket(url);
  let pc;
  state.socket.onopen = () => { send({type:"viewer-ready"}); $id("scViewerStatus").textContent = "Connected to session. Waiting for the camera…"; };
  state.socket.onmessage = async event => {
    let message; try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === "owner-connected") state.ownerPeerId = message.peerId;
    if (message.type === "offer") {
      state.ownerPeerId = message.from;
      pc = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
      pc.ontrack = e => { $id("scRemote").srcObject = e.streams[0] || new MediaStream([e.track]); $id("scRemote").play().catch(()=>{}); $id("scViewerStatus").textContent = "Live camera connected."; };
      pc.onicecandidate = e => { if (e.candidate) send({type:"ice",to:state.ownerPeerId,candidate:e.candidate}); };
      await pc.setRemoteDescription({type:"offer",sdp:message.sdp});
      const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); await waitForIce(pc);
      send({type:"answer",to:state.ownerPeerId,sdp:pc.localDescription.sdp});
    }
    if (message.type === "ice" && pc) { try { await pc.addIceCandidate(message.candidate); } catch {} }
    if (message.type === "session-ended") { $id("scViewerStatus").textContent = "The camera owner ended this session."; if (pc) pc.close(); }
  };
  state.socket.onerror = () => { $id("scViewerStatus").textContent = "Could not connect. The link may be invalid, expired or the session service may be unavailable."; };
  state.socket.onclose = () => { if ($id("scViewerStatus") && !$id("scViewerStatus").textContent.includes("ended")) $id("scViewerStatus").textContent = "Connection closed."; };
}
addStyles();
const panel = createPanel();
const shareButton = document.createElement("button");
shareButton.id = "bShare"; shareButton.textContent = "Share";
shareButton.title = "Create a private viewer link and QR code";
shareButton.onclick = () => { panel.style.display = "flex"; };
document.querySelector(".rail")?.append(shareButton);
window.addEventListener("pagehide", () => {
  if (state.socket) { try { state.socket.close(); } catch {} }
  stopOwnerMedia();
});
const params = new URLSearchParams(location.search);
const watchId = params.get("watch"), watchKey = params.get("key"), server = params.get("server");
if (watchId || watchKey) {
  if (!watchId || !watchKey || !server) {
    document.body.classList.add("sc-viewer");
    const error = document.createElement("div"); error.id="scViewer"; error.textContent="This viewer link is incomplete."; document.body.append(error);
  } else {
    try { openViewer(watchId, watchKey, cleanBase(server)); }
    catch { document.body.classList.add("sc-viewer"); const error=document.createElement("div"); error.id="scViewer"; error.textContent="This viewer link has an invalid session service."; document.body.append(error); }
  }
}
