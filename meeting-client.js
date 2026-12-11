const byId = id => document.getElementById(id);
const meeting = {
  role: "", id: "", token: "", server: "", socket: null, selfId: "",
  localStream: null, peers: new Map(), requests: new Map(), capacity: 4,
  hostName: "Host", meetingName: "Studio Cam Meeting", closed: false,
  programCanvas: null, programStream: null, audioContext: null, audioDestination: null, stageVideoTrack: null
};
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const secureOrigin = value => {
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("Meeting service must use HTTPS.");
  return url.origin;
};
const websocketOrigin = value => value.replace(/^https:/, "wss:");
const send = payload => {
  if (meeting.socket?.readyState === WebSocket.OPEN) meeting.socket.send(JSON.stringify(payload));
};
const setStatus = text => { const el=byId("afaMeetStatus"); if(el) el.textContent=text; };
function styles() {
  const style=document.createElement("style");
  style.textContent=`
  #afaMeet{position:fixed;z-index:80;inset:0;display:none;background:rgba(5,9,16,.88);backdrop-filter:blur(16px);padding:clamp(10px,3vw,28px);color:#e9eef6;font:14px system-ui,-apple-system,sans-serif;overflow:auto}
  #afaMeet .shell{width:min(1080px,100%);min-height:min(760px,94vh);margin:auto;background:#101722;border:1px solid #263448;border-radius:22px;box-shadow:0 22px 70px #0008;overflow:hidden;display:flex;flex-direction:column}
  #afaMeet .head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 20px;border-bottom:1px solid #263448}
  #afaMeet .brand{font-weight:700;letter-spacing:.02em}#afaMeet .muted{color:#aab7c9;font-size:12px;line-height:1.5}
  #afaMeet .body{padding:18px;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px;flex:1}
  #afaMeet .stage{min-width:0;display:flex;flex-direction:column;gap:12px}
  #afaMeet .tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  #afaMeet .tile{position:relative;aspect-ratio:16/9;background:#202c3c;border:1px solid #35465c;border-radius:14px;overflow:hidden;min-width:0}
  #afaMeet .tile video{width:100%;height:100%;object-fit:cover;background:#111}
  #afaMeet .tile .name{position:absolute;left:9px;bottom:8px;background:#07111dcc;padding:5px 9px;border-radius:20px;font-size:11px}
  #afaMeet .tile.local{border-color:#5c8e83}
  #afaMeet .side{background:#151f2d;border:1px solid #2a3a4e;border-radius:14px;padding:13px;min-width:0}
  #afaMeet h2{font-size:18px;margin:0}#afaMeet h3{font-size:13px;margin:0 0 10px}
  #afaMeet input,#afaMeet select{width:100%;background:#0e1723;border:1px solid #35465c;color:#eef3f9;border-radius:10px;padding:11px;font:inherit;margin:5px 0 10px}
  #afaMeet label{font-size:12px;color:#c4d0df}
  #afaMeet button{border:1px solid #3b4b60;background:#243246;color:#eef3f9;border-radius:10px;padding:10px 13px;min-height:40px;cursor:pointer}
  #afaMeet button.primary{background:#d8e6df;color:#14221f;border-color:#d8e6df;font-weight:700}
  #afaMeet button.danger{background:#482b35;border-color:#69414e}
  #afaMeet button:disabled{opacity:.5;cursor:not-allowed}
  #afaMeet .actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
  #afaMeet .person{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 0;border-bottom:1px solid #2b394b;font-size:12px}
  #afaMeet .person button{padding:6px 8px;min-height:32px;font-size:11px}
  #afaMeet .controlbar{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:14px;border-top:1px solid #263448}
  #afaMeet .status{padding:9px 12px;background:#182536;border-radius:10px;color:#cbd8e8;font-size:12px}
  #afaMeet .invite{display:flex;gap:6px}.invite input{min-width:0;margin:0}
  #afaMeet .hidden{display:none!important}
  #afaMeet .welcome{max-width:520px;margin:auto;padding:26px;width:100%}
  #afaMeet .qr{display:block;width:180px;height:180px;background:#fff;border-radius:10px;padding:8px;margin:12px auto}
  #afaMeet .pill{display:inline-block;background:#213b38;color:#b9e4d6;border-radius:20px;padding:5px 9px;font-size:11px}
  body.afa-meeting-guest #cv,body.afa-meeting-guest .top,body.afa-meeting-guest #msg,body.afa-meeting-guest #bStart,body.afa-meeting-guest .rail,body.afa-meeting-guest .bot,body.afa-meeting-guest #sheet,body.afa-meeting-guest #vw{display:none!important}
  @media(max-width:760px){#afaMeet .body{grid-template-columns:1fr;padding:12px}#afaMeet .side{order:2}#afaMeet .head{padding:13px}#afaMeet .tiles{gap:7px}#afaMeet .shell{min-height:94vh}#afaMeet .welcome{padding:18px}}
  `;
  document.head.append(style);
}
function mount() {
  const root=document.createElement("div");root.id="afaMeet";
  root.innerHTML=`
  <section class="shell" role="dialog" aria-modal="true" aria-labelledby="afaMeetTitle">
    <header class="head"><div><div class="brand">STUDIO CAM · MEET</div><div class="muted" id="afaMeetSub">Private meetings and live production</div></div><div class="actions"><span class="pill" id="afaMeetCount">Not connected</span><button id="afaMeetClose" aria-label="Close meeting">Close</button></div></header>
    <div id="afaMeetWelcome" class="welcome">
      <h2 id="afaMeetTitle">Create a meeting</h2><p class="muted">Host a small private meeting, invite people with a link, and approve who enters. This first release supports up to four participants on a peer-to-peer connection.</p>
      <label for="afaMeetName">Your display name</label><input id="afaMeetName" maxlength="40" value="Host" autocomplete="name">
      <label for="afaMeetTopic">Meeting title</label><input id="afaMeetTopic" maxlength="40" value="Studio Cam Meeting">
      <label for="afaMeetService">Meeting service URL (deployed HTTPS Worker)</label><input id="afaMeetService" type="url" placeholder="https://studio-cam-sessions.example.workers.dev" autocomplete="url"><label for="afaMeetCapacity">Participant limit (including host)</label><select id="afaMeetCapacity"><option value="2">2 participants</option><option value="3">3 participants</option><option value="4" selected>4 participants · maximum</option></select>
      <label><input type="checkbox" id="afaMeetConsent" style="width:auto"> I understand this meeting shares camera and microphone media with admitted participants.</label>
      <div class="actions"><button id="afaMeetCreate" class="primary">Create meeting</button><button id="afaMeetExternal">Open external meeting link</button></div>
      <label for="afaExternalUrl">Paste a WhatsApp or other meeting invitation link</label><input id="afaExternalUrl" type="url" placeholder="https://call.whatsapp.com/…">
      <p class="muted">External links open in their original app or browser. Studio Cam cannot import or rebroadcast the private media from another app just by pasting its invitation link.</p>
      <div class="status" id="afaMeetStatus">Start your camera first. Meeting service and camera access are required to host.</div>
    </div>
    <div class="body hidden" id="afaMeetRoom">
      <main class="stage">
        <div class="status" id="afaMeetStatusRoom">Connecting…</div>
        <div class="tiles" id="afaMeetTiles"></div>
        <section id="afaMeetInviteBox" class="side hidden">
          <h3>Invite participants</h3><div class="muted">Share this private link. People wait until you admit them.</div>
          <canvas class="qr" id="afaMeetQr" width="180" height="180"></canvas>
          <div class="invite"><input id="afaMeetLink" readonly><button id="afaMeetCopy">Copy</button></div>
          <div class="actions"><button id="afaMeetWhatsApp">WhatsApp</button></div>
        </section>
      </main>
      <aside class="side">
        <h3>Waiting room <span id="afaMeetWaitingCount" class="muted">0</span></h3><div id="afaMeetRequests"><p class="muted">No pending requests.</p></div>
        <hr style="border:0;border-top:1px solid #2b394b;margin:14px 0">
        <h3>Participants</h3><div id="afaMeetPeople"></div>
        <hr style="border:0;border-top:1px solid #2b394b;margin:14px 0">
        <h3>Meeting details</h3><p class="muted" id="afaMeetDetails"></p>
        <p class="muted">Peer-to-peer beta · Four participants maximum · No cloud recording.</p>
      </aside>
    </div>
    <footer class="controlbar hidden" id="afaMeetControls">
      <button id="afaMeetMic">Mute microphone</button><button id="afaMeetCamera">Turn camera off</button><button id="afaMeetScreen">Share screen</button><button id="afaMeetLeave" class="danger">Leave / end meeting</button>
    </footer>
  </section>`;
  document.body.append(root);
  try{byId("afaMeetService").value=localStorage.getItem("studiocam.sessionService")||"";}catch{}
  byId("afaMeetClose").onclick=closePanel;
  byId("afaMeetCreate").onclick=createMeeting;
  byId("afaMeetExternal").onclick=openExternal;
  byId("afaMeetCopy").onclick=copyInvite;
  byId("afaMeetWhatsApp").onclick=shareWhatsApp;
  byId("afaMeetMic").onclick=toggleMic;
  byId("afaMeetCamera").onclick=toggleCamera;
  byId("afaMeetScreen").onclick=toggleScreen;
  byId("afaMeetLeave").onclick=leaveMeeting;
  return root;
}
function openPanel(){byId("afaMeet").style.display="block";}
function closePanel(){
  if(meeting.socket && !meeting.closed){setStatus("Meeting is still active. Use Leave / end meeting to close it safely.");return;}
  byId("afaMeet").style.display="none";
}
function openExternal(){
  const value=byId("afaExternalUrl").value.trim();
  try{const u=new URL(value);if(!["https:","http:"].includes(u.protocol))throw new Error();window.open(u.href,"_blank","noopener,noreferrer");}
  catch{setStatus("Enter a valid HTTPS meeting invitation link.");}
}
async function createMeeting(){
  if(!window.getStudioCamStream){setStatus("Start the Studio Cam camera before creating a meeting.");return;}
  try{meeting.localStream=window.getStudioCamStream();}catch{meeting.localStream=null;}
  if(!meeting.localStream){setStatus("Camera output is unavailable. Start the camera and try again.");return;}
  if(!byId("afaMeetConsent").checked){setStatus("Confirm the media-sharing notice first.");return;}
  const button=byId("afaMeetCreate");button.disabled=true;
  try{
    const service=secureOrigin(byId("afaMeetService").value.trim());
    try{localStorage.setItem("studiocam.sessionService",service);}catch{}
    const hostName=byId("afaMeetName").value.trim().slice(0,40)||"Host";
    const meetingName=byId("afaMeetTopic").value.trim().slice(0,40)||"Studio Cam Meeting";
    const capacity=Number(byId("afaMeetCapacity").value);
    const response=await fetch(service+"/api/meetings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({consent:true,hostName,meetingName,capacity})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Meeting service rejected the request.");
    Object.assign(meeting,{role:"host",id:data.meetingId,token:data.hostToken,server:service,capacity:data.capacity,hostName,meetingName});
    try{sessionStorage.setItem("studiocam.meetingHost",JSON.stringify({id:meeting.id,token:meeting.token,server:service}));}catch{}
    byId("afaMeetWelcome").classList.add("hidden");byId("afaMeetRoom").classList.remove("hidden");byId("afaMeetControls").classList.remove("hidden");byId("afaMeetInviteBox").classList.remove("hidden");
    byId("afaMeetSub").textContent=meetingName;byId("afaMeetDetails").textContent="Host: "+hostName+" · Limit: "+meeting.capacity+" · Expires in 3 hours";
    byId("afaMeetLink").value=data.meetingUrl;await renderQr(data.meetingUrl);renderLocalTile();
    await connectSocket("host",meeting.token,hostName);
  }catch(e){setStatus("Could not create meeting: "+e.message);meeting.localStream=null;}
  finally{button.disabled=false;}
}
async function renderQr(value){
  try{
    if(!window.QRCode){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js";s.onload=resolve;s.onerror=reject;document.head.append(s);});}
    await window.QRCode.toCanvas(byId("afaMeetQr"),value,{width:180,margin:1,errorCorrectionLevel:"M"});
  }catch{const c=byId("afaMeetQr").getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,180,180);c.fillStyle="#111";c.font="12px sans-serif";c.fillText("QR unavailable",52,90);}
}
async function copyInvite(){
  try{await navigator.clipboard.writeText(byId("afaMeetLink").value);setStatus("Meeting link copied.");}
  catch{byId("afaMeetLink").select();setStatus("Select and copy the meeting link.");}
}
function shareWhatsApp(){const url=encodeURIComponent(byId("afaMeetLink").value);window.open("https://wa.me/?text="+encodeURIComponent("Join my Studio Cam meeting: ")+url,"_blank","noopener,noreferrer");}
async function joinFromInvite(id,token,server){
  openPanel();document.body.classList.add("afa-meeting-guest");
  byId("afaMeetWelcome").innerHTML=`<h2>Join Studio Cam meeting</h2><p class="muted">Your camera and microphone are used only after you choose to join. The host must admit you.</p><label for="afaGuestName">Your display name</label><input id="afaGuestName" maxlength="40" value="Guest" autocomplete="name"><label><input id="afaGuestConsent" type="checkbox" style="width:auto"> I agree to share my camera and microphone with admitted meeting participants.</label><div class="actions"><button id="afaGuestJoin" class="primary">Join meeting</button><button id="afaGuestCancel">Cancel</button></div><div class="status" id="afaMeetStatus">Ready to request entry.</div>`;
  byId("afaGuestCancel").onclick=()=>{location.href=location.pathname;};
  byId("afaGuestJoin").onclick=async()=>{
    if(!byId("afaGuestConsent").checked){setStatus("Confirm media sharing before joining.");return;}
    try{
      meeting.localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}}});
      meeting.role="guest";meeting.id=id;meeting.token=token;meeting.server=secureOrigin(server);meeting.hostName=byId("afaGuestName").value.trim().slice(0,40)||"Guest";
      byId("afaMeetWelcome").classList.add("hidden");byId("afaMeetRoom").classList.remove("hidden");byId("afaMeetControls").classList.remove("hidden");byId("afaMeetInviteBox").classList.add("hidden");
      byId("afaMeetDetails").textContent="Joining as "+meeting.hostName+" · Waiting for host approval";renderLocalTile();
      await connectSocket("guest",token,meeting.hostName);
    }catch(e){setStatus("Could not join: "+e.message);}
  };
}
async function connectSocket(role,token,name){
  const url=websocketOrigin(meeting.server)+"/api/meetings/"+meeting.id+"/ws?role="+role+"&token="+encodeURIComponent(token)+"&name="+encodeURIComponent(name);
  meeting.socket=new WebSocket(url);
  meeting.socket.onopen=()=>setStatus(role==="host"?"Meeting created. Waiting for guests.":"Request sent. Waiting for host approval.");
  meeting.socket.onerror=()=>setStatus("Meeting connection failed. Check the Worker deployment, HTTPS and network.");
  meeting.socket.onclose=()=>{if(!meeting.closed)setStatus("Meeting connection closed.");};
  meeting.socket.onmessage=async event=>{
    let message;try{message=JSON.parse(event.data);}catch{return;}
    if(message.type==="welcome"){meeting.selfId=message.peerId;byId("afaMeetCount").textContent="Connected · "+message.capacity+" max";setStatus("Connected to "+message.meetingName);}
    if(message.type==="join-request"&&meeting.role==="host")addRequest(message.peerId,message.displayName);
    if(message.type==="admitted"){
      setStatus("The host admitted you. Connecting participants…");
      for(const p of message.peers||[])await ensurePeer(p.peerId,p.displayName);
      renderPeople();
    }
    if(message.type==="peer-joined"){await ensurePeer(message.peerId,message.displayName);renderPeople();}
    if(message.type==="offer")await receiveOffer(message);
    if(message.type==="answer")await receiveAnswer(message);
    if(message.type==="ice")await receiveIce(message);
    if(message.type==="peer-left"){dropPeer(message.peerId);renderPeople();}
    if(message.type==="rejected"){setStatus("The host did not admit this request.");await leaveMeeting(false);}
    if(message.type==="kicked"){setStatus("The host removed you from this meeting.");await leaveMeeting(false);}
    if(message.type==="guest-left"){removeRequest(message.peerId);renderPeople();}
    if(message.type==="mute-state")updateMuteState(message);
    if(message.type==="meeting-ended"){setStatus("The host ended the meeting.");await leaveMeeting(false);}
  };
}
function addRequest(peerId,name){
  if(meeting.requests.has(peerId))return;
  meeting.requests.set(peerId,name||"Guest");renderRequests();
}
function removeRequest(peerId){meeting.requests.delete(peerId);renderRequests();}
function renderRequests(){
  const root=byId("afaMeetRequests");byId("afaMeetWaitingCount").textContent=String(meeting.requests.size);
  if(!meeting.requests.size){root.innerHTML='<p class="muted">No pending requests.</p>';return;}
  root.innerHTML=[...meeting.requests].map(([id,name])=>`<div class="person"><span>${escapeHtml(name)}</span><span><button data-admit="${id}">Admit</button> <button class="danger" data-reject="${id}">Reject</button></span></div>`).join("");
  root.querySelectorAll("[data-admit]").forEach(b=>b.onclick=()=>{send({type:"admit",to:b.dataset.admit});removeRequest(b.dataset.admit);});
  root.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>{send({type:"reject",to:b.dataset.reject});removeRequest(b.dataset.reject);});
}
function renderLocalTile(){
  const root=byId("afaMeetTiles");root.innerHTML="";
  const tile=document.createElement("div");tile.className="tile local";tile.id="afaTileLocal";
  const video=document.createElement("video");video.autoplay=true;video.playsInline=true;video.muted=true;video.srcObject=meeting.localStream;
  const label=document.createElement("span");label.className="name";label.textContent=meeting.hostName+" (you)";
  tile.append(video,label);root.append(tile);
}
function addRemoteTile(peerId,name,stream){
  let tile=byId("afaTile_"+peerId);
  if(!tile){tile=document.createElement("div");tile.className="tile";tile.id="afaTile_"+peerId;const video=document.createElement("video");video.autoplay=true;video.playsInline=true;const label=document.createElement("span");label.className="name";label.textContent=name||"Participant";tile.append(video,label);byId("afaMeetTiles").append(tile);}
  const video=tile.querySelector("video");if(video.srcObject!==stream){video.srcObject=stream;video.play().catch(()=>setStatus("Tap a participant video to enable audio."));}video.onclick=()=>{video.muted=!video.muted;};
}
function renderPeople(){
  const root=byId("afaMeetPeople"),items=[{id:meeting.selfId,name:meeting.hostName+" (you)"} ,...[...meeting.peers].map(([id,p])=>({id,name:p.name}))];
  root.innerHTML=items.map(p=>`<div class="person"><span>${escapeHtml(p.name)}</span>${meeting.role==="host"&&p.id!==meeting.selfId?`<button class="danger" data-kick="${p.id}">Remove</button>`:""}</div>`).join("");
  root.querySelectorAll("[data-kick]").forEach(b=>b.onclick=()=>{send({type:"kick",to:b.dataset.kick});dropPeer(b.dataset.kick);renderPeople();});
  byId("afaMeetCount").textContent=items.length+" / "+meeting.capacity;
}
async function ensurePeer(peerId,name){
  if(!peerId||peerId===meeting.selfId||meeting.peers.has(peerId)||!meeting.localStream)return;
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
  const stream=new MediaStream();
  const entry={pc,stream,name:name||"Participant",pendingIce:[]};meeting.peers.set(peerId,entry);
  meeting.localStream.getTracks().forEach(track=>{ if(track.kind==="video" && meeting.stageVideoTrack) pc.addTrack(meeting.stageVideoTrack,new MediaStream([meeting.stageVideoTrack])); else pc.addTrack(track,meeting.localStream); });
  pc.ontrack=e=>{if(e.streams[0]){e.streams[0].getTracks().forEach(t=>{if(!stream.getTracks().some(x=>x.id===t.id))stream.addTrack(t);});}else stream.addTrack(e.track);if(e.track.kind==="audio")attachProgramAudio(new MediaStream([e.track]));addRemoteTile(peerId,entry.name,stream);};
  pc.onicecandidate=e=>{if(e.candidate)send({type:"ice",to:peerId,candidate:e.candidate});};
  pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState)){dropPeer(peerId);renderPeople();}};
  if(meeting.selfId<peerId){const offer=await pc.createOffer();await pc.setLocalDescription(offer);send({type:"offer",to:peerId,sdp:pc.localDescription.sdp});}
  renderPeople();
}
async function receiveOffer(message){
  await ensurePeer(message.from,message.displayName);
  const entry=meeting.peers.get(message.from);if(!entry)return;
  try{await entry.pc.setRemoteDescription({type:"offer",sdp:message.sdp});for(const ice of entry.pendingIce.splice(0))await entry.pc.addIceCandidate(ice);const answer=await entry.pc.createAnswer();await entry.pc.setLocalDescription(answer);send({type:"answer",to:message.from,sdp:entry.pc.localDescription.sdp});}
  catch(e){setStatus("Could not establish a participant connection: "+e.message);}
}
async function receiveAnswer(message){
  const entry=meeting.peers.get(message.from);if(!entry)return;
  try{await entry.pc.setRemoteDescription({type:"answer",sdp:message.sdp});for(const ice of entry.pendingIce.splice(0))await entry.pc.addIceCandidate(ice);}catch{}
}
async function receiveIce(message){
  const entry=meeting.peers.get(message.from);if(!entry||!message.candidate)return;
  if(!entry.pc.remoteDescription){entry.pendingIce.push(message.candidate);return;}
  try{await entry.pc.addIceCandidate(message.candidate);}catch{}
}
function dropPeer(peerId){
  const entry=meeting.peers.get(peerId);if(!entry)return;
  try{entry.pc.close();}catch{}meeting.peers.delete(peerId);byId("afaTile_"+peerId)?.remove();
}
function updateMuteState(message){
  const entry=meeting.peers.get(message.from);if(entry){const tile=byId("afaTile_"+message.from);if(tile)tile.querySelector(".name").textContent=entry.name+(message.audio?"":" · muted");}
}
function toggleMic(){
  const tracks=meeting.localStream?.getAudioTracks()||[];if(!tracks.length)return;
  tracks.forEach(t=>t.enabled=!t.enabled);const enabled=tracks[0].enabled;
  byId("afaMeetMic").textContent=enabled?"Mute microphone":"Unmute microphone";
  sendMuteState();
}
function toggleCamera(){
  const tracks=meeting.localStream?.getVideoTracks()||[];if(!tracks.length)return;
  tracks.forEach(t=>t.enabled=!t.enabled);const enabled=tracks[0].enabled;
  byId("afaMeetCamera").textContent=enabled?"Turn camera off":"Turn camera on";
  sendMuteState();
}
function sendMuteState(){
  const a=meeting.localStream?.getAudioTracks()[0],v=meeting.localStream?.getVideoTracks()[0];
  for(const peerId of meeting.peers.keys())send({type:"mute-state",to:peerId,audio:!!a?.enabled,video:!!v?.enabled});
}
async function toggleScreen(){
  if(meeting.screenStream){meeting.screenStream.getTracks().forEach(t=>t.stop());return;}
  try{
    const screen=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});meeting.screenStream=screen;
    const track=screen.getVideoTracks()[0];for(const {pc} of meeting.peers.values()){const sender=pc.getSenders().find(s=>s.track?.kind==="video");if(sender)await sender.replaceTrack(track);}
    const localVideo=byId("afaTileLocal")?.querySelector("video");if(localVideo)localVideo.srcObject=screen;
    track.onended=async()=>{const camera=meeting.stageVideoTrack||meeting.localStream?.getVideoTracks()[0];for(const {pc} of meeting.peers.values()){const sender=pc.getSenders().find(s=>s.track?.kind==="video");if(sender&&camera)await sender.replaceTrack(camera);}if(localVideo)localVideo.srcObject=meeting.stageVideoTrack?new MediaStream([meeting.stageVideoTrack]):meeting.localStream;meeting.screenStream=null;};
  }catch(e){setStatus("Screen sharing unavailable: "+e.message);}
}
async function leaveMeeting(closeRoom=true){
  if(meeting.closed)return;meeting.closed=true;
  try{if(meeting.role==="host"&&closeRoom&&meeting.id&&meeting.token)await fetch(meeting.server+"/api/meetings/"+meeting.id,{method:"DELETE",headers:{authorization:"Bearer "+meeting.token}});}catch{}
  try{send({type:"leave"});meeting.socket?.close();}catch{}
  for(const id of [...meeting.peers.keys()])dropPeer(id);
  if(meeting.screenStream)meeting.screenStream.getTracks().forEach(t=>t.stop());
  window.stopStudioCamProgramStream?.();
  if(meeting.role==="guest")meeting.localStream?.getTracks().forEach(t=>t.stop());
  else window.stopStudioCamShare?.();
  meeting.socket=null;meeting.localStream=null;meeting.stageVideoTrack=null;meeting.id="";meeting.token="";meeting.role="";meeting.selfId="";meeting.requests.clear();meeting.closed=false;
  byId("afaMeetRoom").classList.add("hidden");byId("afaMeetControls").classList.add("hidden");byId("afaMeetWelcome").classList.remove("hidden");
  document.body.classList.remove("afa-meeting-guest");byId("afaMeetCount").textContent="Not connected";
  byId("afaMeetRequests").innerHTML='<p class="muted">No pending requests.</p>';byId("afaMeetPeople").innerHTML="";byId("afaMeetTiles").innerHTML="";
  setStatus("Meeting closed. You can create another meeting.");
  try{sessionStorage.removeItem("studiocam.meetingHost");}catch{}
}
const programAudioTracks=new Set();
function attachProgramAudio(stream){if(!meeting.audioContext||!meeting.audioDestination)return;for(const track of stream.getAudioTracks()){if(programAudioTracks.has(track.id))continue;programAudioTracks.add(track.id);try{const source=meeting.audioContext.createMediaStreamSource(new MediaStream([track]));source.connect(meeting.audioDestination);}catch{}}}
function initProgramOutput(){
  if(meeting.programStream)return meeting.programStream;
  const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;meeting.programCanvas=canvas;
  const ctx=canvas.getContext("2d");const draw=()=>{
    if(!meeting.programCanvas)return;
    const w=canvas.width,h=canvas.height,tiles=[{video:byId("afaTileLocal")?.querySelector("video")},...[...meeting.peers.keys()].map(id=>({video:byId("afaTile_"+id)?.querySelector("video"),name:meeting.peers.get(id)?.name}))].filter(x=>x.video?.readyState>=2);
    ctx.fillStyle="#101722";ctx.fillRect(0,0,w,h);
    const cols=tiles.length<=1?1:2,rows=Math.ceil(tiles.length/cols),tw=w/cols,th=h/rows;
    tiles.forEach((item,i)=>{const x=(i%cols)*tw,y=Math.floor(i/cols)*th,v=item.video,scale=Math.max(tw/v.videoWidth,th/v.videoHeight),dw=v.videoWidth*scale,dh=v.videoHeight*scale;ctx.save();ctx.beginPath();ctx.rect(x,y,tw,th);ctx.clip();ctx.drawImage(v,x+(tw-dw)/2,y+(th-dh)/2,dw,dh);ctx.fillStyle="#07111dcc";ctx.fillRect(x+12,y+th-36,Math.min(tw-24,190),24);ctx.fillStyle="#fff";ctx.font="16px system-ui";ctx.fillText(i===0?meeting.hostName:(tiles[i].name||"Guest"),x+20,y+th-19);ctx.restore();});
    requestAnimationFrame(draw);
  };
  draw();const stream=canvas.captureStream(24);meeting.programStream=stream;
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(AC){meeting.audioContext=new AC();meeting.audioDestination=meeting.audioContext.createMediaStreamDestination();
      const addAudio=s=>{if(s?.getAudioTracks().length){const source=meeting.audioContext.createMediaStreamSource(new MediaStream(s.getAudioTracks()));source.connect(meeting.audioDestination);}};
      addAudio(meeting.localStream);for(const p of meeting.peers.values())addAudio(p.stream);
      meeting.audioDestination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
    }
  }catch{}
  return stream;
}
window.getStudioCamProgramStream=()=>meeting.role==="host"?initProgramOutput():null;
window.stopStudioCamProgramStream=()=>{meeting.programStream?.getTracks().forEach(t=>t.stop());meeting.programStream=null;meeting.programCanvas=null;programAudioTracks.clear();if(meeting.audioContext){meeting.audioContext.close().catch(()=>{});meeting.audioContext=null;meeting.audioDestination=null;}};
async function setLiveCameraStream(stream){
  if(meeting.role!=="host"||!meeting.socket||meeting.closed)throw new Error("Only an active meeting host can select a production feed.");
  const next=stream?.getVideoTracks?.().find(t=>t.readyState==="live")||null;
  if(stream&&!next)throw new Error("The selected production feed has no live video track.");
  const previous=meeting.stageVideoTrack;
  for(const {pc} of meeting.peers.values()){
    const sender=pc.getSenders().find(s=>s.track?.kind==="video");
    if(sender)await sender.replaceTrack(next||meeting.localStream?.getVideoTracks()[0]||null);
  }
  meeting.stageVideoTrack=next;
  const localVideo=byId("afaTileLocal")?.querySelector("video");
  if(localVideo)localVideo.srcObject=next?stream:meeting.localStream;
  return {active:!!next,previousTrackId:previous?.id||null};
}
async function refreshAudioTrack(){
  const source=window.getStudioCamAudioOutputStream?.()||window.getStudioCamMicStream?.();
  const next=source?.getAudioTracks?.().find(t=>t.readyState==="live");
  if(!next||!meeting.localStream)return false;
  const old=meeting.localStream.getAudioTracks()[0];
  if(old?.id===next.id)return true;
  for(const {pc} of meeting.peers.values()){
    const sender=pc.getSenders().find(s=>s.track?.kind==="audio");
    if(sender)await sender.replaceTrack(next);
  }
  if(old)meeting.localStream.removeTrack(old);
  if(!meeting.localStream.getTracks().some(t=>t.id===next.id))meeting.localStream.addTrack(next);
  return true;
}
window.StudioCamMeeting={
  get role(){return meeting.role;},
  setLiveCameraStream,
  refreshAudioTrack
};
function showButton(){
  const b=document.createElement("button");b.id="bMeet";b.textContent="Meet";b.title="Host or join a Studio Cam meeting";
  b.onclick=()=>openPanel();document.querySelector(".rail")?.append(b);
}
styles();mount();showButton();
const params=new URLSearchParams(location.search),inviteParams=new URLSearchParams(location.hash.slice(1)),meetingId=params.get("meeting"),invite=inviteParams.get("invite"),server=params.get("server");
if(meetingId||invite){
  if(!meetingId||!invite||!server){openPanel();setStatus("Meeting invitation is incomplete or invalid.");}
  else { try{history.replaceState(null,"",location.pathname+location.search);}catch{} joinFromInvite(meetingId,invite,server); }
}
