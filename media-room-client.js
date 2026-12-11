const mediaUI = id => document.getElementById(id);
const media = {
  role:"", roomId:"", token:"", server:"", socket:null, capacity:6, cameras:new Map(),
  selectedId:"", localStream:null, peer:null, controllerPeerId:"", outputCanvas:null,
  outputStream:null, frameHandle:0, audioTrack:null, pendingIce:[], closed:false
};
const mediaEscape = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mediaBase = value => { const u=new URL(value); if(u.protocol!=="https:")throw new Error("Media room service must use HTTPS."); return u.origin; };
const mediaWs = value => value.replace(/^https:/,"wss:");
const mediaSend = payload => { if(media.socket?.readyState===WebSocket.OPEN)media.socket.send(JSON.stringify(payload)); };
function mediaStyles(){
 const s=document.createElement("style");s.textContent=`
 #afaMedia{position:fixed;z-index:85;inset:0;display:none;overflow:auto;padding:clamp(10px,3vw,26px);background:#050a12ed;color:#eaf0f7;font:14px system-ui}
 #afaMedia .shell{max-width:1120px;min-height:85vh;margin:auto;background:#111b29;border:1px solid #2a3b50;border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
 #afaMedia header,#afaMedia footer{padding:14px 18px;border-bottom:1px solid #2a3b50;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
 #afaMedia footer{border-top:1px solid #2a3b50;border-bottom:0;justify-content:center}
 #afaMedia .body{padding:16px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;flex:1}
 #afaMedia .stage{min-width:0}.mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #afaMedia .camera{position:relative;aspect-ratio:16/9;background:#05080d;border:2px solid #33465e;border-radius:12px;overflow:hidden;cursor:pointer}
 #afaMedia .camera.active{border-color:#efb44f;box-shadow:0 0 0 2px #efb44f55}
 #afaMedia .camera video{width:100%;height:100%;object-fit:cover}
 #afaMedia .camera span{position:absolute;left:8px;bottom:8px;padding:5px 8px;border-radius:8px;background:#06101ddd;font-size:11px}
 #afaMedia .side{background:#172334;border:1px solid #2a3b50;border-radius:12px;padding:13px;min-width:0}
 #afaMedia h2{font-size:18px;margin:0}#afaMedia h3{font-size:13px;margin:0 0 10px}
 #afaMedia p{color:#afbed0;font-size:12px;line-height:1.5}
 #afaMedia input,#afaMedia select{box-sizing:border-box;width:100%;margin:5px 0 10px;padding:10px;border-radius:9px;border:1px solid #3a4b60;background:#0d1724;color:#fff;font:inherit}
 #afaMedia button{padding:9px 12px;min-height:38px;border:1px solid #40516a;border-radius:9px;background:#26384d;color:#f2f5f9;cursor:pointer}
 #afaMedia button.primary{background:#e9b64f;color:#17130a;border-color:#e9b64f;font-weight:700}
 #afaMedia button.danger{background:#4b2b36;border-color:#70404e}
 #afaMedia button:disabled{opacity:.5;cursor:not-allowed}
 #afaMedia .actions{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}
 #afaMedia .status{padding:9px 11px;border-radius:9px;background:#1c2d41;color:#d4e1ef;font-size:12px;margin:8px 0}
 #afaMedia .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #304157;font-size:12px}
 #afaMedia .muted{color:#afbed0;font-size:12px;line-height:1.5}
 #afaMedia .hidden{display:none!important}
 #afaMedia .welcome{max-width:560px;padding:22px;margin:auto;width:calc(100% - 44px)}
 #afaMedia .invite{display:flex;gap:6px}.invite input{min-width:0}
 @media(max-width:760px){#afaMedia .body{grid-template-columns:1fr;padding:11px}#afaMedia .side{order:2}#afaMedia .welcome{padding:15px;width:calc(100% - 30px)}}
 `;document.head.append(s);
}
function mediaMount(){
 const root=document.createElement("div");root.id="afaMedia";
 root.innerHTML=`<section class="shell" role="dialog" aria-modal="true" aria-labelledby="afaMediaTitle">
 <header><div><strong>STUDIO CAM · MEDIA CONTROL</strong><div class="muted" id="afaMediaSubtitle">Private camera coverage room</div></div><button id="afaMediaClose">Close</button></header>
 <section class="welcome" id="afaMediaWelcome"><h2 id="afaMediaTitle">Create a private media room</h2>
 <p>Only camera links issued by this controller can join. Camera operators cannot admit other users or interrupt the programme controller.</p>
 <label>Controller name</label><input id="afaMediaAdminName" maxlength="40" value="Media Director">
 <label>Camera source capacity</label><select id="afaMediaCapacity"><option value="6" selected>6 camera sources · recommended</option><option value="8">8 camera sources</option><option value="10">10 camera sources</option><option value="12">12 camera sources · high load</option></select>
 <label>Session service URL</label><input id="afaMediaService" type="url" placeholder="https://your-session-service.workers.dev">
 <label><input type="checkbox" id="afaMediaConsent" style="width:auto"> I am authorized to control this coverage room and its camera feeds.</label>
 <div class="actions"><button class="primary" id="afaMediaCreate">Create media room</button></div>
 <div class="status" id="afaMediaStatus">Default capacity is six. Larger rooms depend on controller hardware, upstream bandwidth and network conditions.</div></section>
 <section class="body hidden" id="afaMediaRoom">
 <main class="stage"><div class="status" id="afaMediaRoomStatus">Connecting controller…</div>
 <div class="mgrid" id="afaMediaCameras"></div>
 <div class="actions"><button id="afaMediaProgram" class="primary">Use selected camera for programme</button><button id="afaMediaClear">Clear programme selection</button></div>
 <div class="status" id="afaMediaProgramStatus">Programme output is not selected.</div></main>
 <aside class="side"><h3>Issue camera access</h3><p>Generate one private link per camera position or operator. Send each link only to the assigned media operator.</p>
 <label>Camera / position name</label><input id="afaMediaCameraName" maxlength="40" placeholder="e.g. Stage Left">
 <div class="actions"><button id="afaMediaIssue" class="primary">Generate camera link</button></div>
 <div id="afaMediaIssued" class="muted">No camera link generated yet.</div>
 <hr style="border:0;border-top:1px solid #304157;margin:14px 0">
 <h3>Authorized camera sources</h3><div id="afaMediaRoster"><p class="muted">Waiting for assigned cameras.</p></div>
 <p>Room expires after six hours. Controller link is privileged: do not share it with camera operators or the public.</p>
 </aside></section>
 <footer id="afaMediaFooter" class="hidden"><button id="afaMediaEnd" class="danger">End media room and revoke links</button></footer>
 </section>`;
 document.body.append(root);
 try{mediaUI("afaMediaService").value=localStorage.getItem("studiocam.sessionService")||"";}catch{}
 mediaUI("afaMediaClose").onclick=()=>{if(media.socket&&media.socket.readyState===WebSocket.OPEN){mediaUI("afaMediaStatus").textContent="End the media room before closing this controller.";return;}root.style.display="none";};
 mediaUI("afaMediaCreate").onclick=createMediaRoom;
 mediaUI("afaMediaIssue").onclick=issueCamera;
 mediaUI("afaMediaEnd").onclick=endMediaRoom;
 mediaUI("afaMediaProgram").onclick=selectProgramCamera;
 mediaUI("afaMediaClear").onclick=()=>{media.selectedId="";drawMediaOutput();mediaUI("afaMediaProgramStatus").textContent="Programme output selection cleared.";};
 return root;
}
function showMediaStatus(value){const a=mediaUI("afaMediaStatus"),b=mediaUI("afaMediaRoomStatus");if(a)a.textContent=value;if(b)b.textContent=value;}
async function createMediaRoom(){
 const button=mediaUI("afaMediaCreate");if(!mediaUI("afaMediaConsent").checked){showMediaStatus("Confirm controller authorization first.");return;}
 button.disabled=true;
 try{
  const server=mediaBase(mediaUI("afaMediaService").value.trim());
  const response=await fetch(server+"/api/media-rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({consent:true,capacity:Number(mediaUI("afaMediaCapacity").value)})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not create media room.");
  Object.assign(media,{role:"controller",roomId:data.roomId,token:data.controllerToken,server,capacity:data.capacity});
  try{sessionStorage.setItem("studiocam.mediaController",JSON.stringify({roomId:media.roomId,token:media.token,server,capacity:media.capacity}));}catch{}
  mediaUI("afaMediaWelcome").classList.add("hidden");mediaUI("afaMediaRoom").classList.remove("hidden");mediaUI("afaMediaFooter").classList.remove("hidden");
  mediaUI("afaMediaSubtitle").textContent="Private coverage · "+media.capacity+" camera source slots · six-hour expiry";
  connectMediaController();
 }catch(e){showMediaStatus("Could not create media room: "+e.message);}
 finally{button.disabled=false;}
}
async function issueCamera(){
 if(media.role!=="controller"||!media.roomId)return;
 const cameraName=mediaUI("afaMediaCameraName").value.trim();if(!cameraName){showMediaStatus("Enter a camera position name.");return;}
 const button=mediaUI("afaMediaIssue");button.disabled=true;
 try{
  const response=await fetch(media.server+"/api/media-rooms/"+media.roomId+"/cameras",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+media.token},body:JSON.stringify({cameraName})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Camera slot could not be issued.");
  mediaUI("afaMediaIssued").innerHTML="<strong>"+mediaEscape(data.cameraName)+" link</strong><div class='invite'><input id='afaMediaCameraLink' readonly value='"+mediaEscape(data.cameraUrl)+"'><button id='afaMediaCopyCamera'>Copy</button></div><div class='actions'><button id='afaMediaWhatsAppCamera'>Share by WhatsApp</button></div>";
  mediaUI("afaMediaCopyCamera").onclick=async()=>{try{await navigator.clipboard.writeText(data.cameraUrl);showMediaStatus("Private camera link copied.");}catch{mediaUI("afaMediaCameraLink").select();}};
  mediaUI("afaMediaWhatsAppCamera").onclick=()=>window.open("https://wa.me/?text="+encodeURIComponent("Your assigned Studio Cam camera link: "+data.cameraUrl),"_blank","noopener,noreferrer");
  mediaUI("afaMediaCameraName").value="";renderMediaRoster();
 }catch(e){showMediaStatus("Could not issue camera link: "+e.message);}
 finally{button.disabled=false;}
}
function connectMediaController(){
 const u=mediaWs(media.server)+"/api/media-rooms/"+media.roomId+"/ws?role=controller&token="+encodeURIComponent(media.token);
 media.socket=new WebSocket(u);
 media.socket.onopen=()=>showMediaStatus("Controller connected. Issue private links to assigned camera operators.");
 media.socket.onerror=()=>showMediaStatus("Controller signalling connection failed. Check the deployed session service.");
 media.socket.onclose=()=>{if(!media.closed)showMediaStatus("Controller connection closed. Existing camera links are no longer controllable.");};
 media.socket.onmessage=async e=>{let m;try{m=JSON.parse(e.data);}catch{return;}
  if(m.type==="camera-joined"){await acceptMediaCamera(m);}
  if(m.type==="camera-left"||m.type==="camera-removed"){dropMediaCamera(m.cameraId);renderMediaRoster();}
  if(m.type==="answer")await mediaAnswer(m);
  if(m.type==="ice")await mediaIce(m);
  if(m.type==="session-ended"){showMediaStatus("Media room ended or expired.");}
 };
}
async function acceptMediaCamera(info){
 if(media.cameras.has(info.cameraId))return;
 const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
 const stream=new MediaStream(),entry={...info,pc,stream,video:null,pendingIce:[]};
 media.cameras.set(info.cameraId,entry);
 pc.ontrack=e=>{const tracks=e.streams[0]?.getTracks()||[e.track];for(const t of tracks)if(!stream.getTracks().some(x=>x.id===t.id))stream.addTrack(t);renderMediaCameras();};
 pc.onicecandidate=e=>{if(e.candidate)mediaSend({type:"ice",to:info.peerId,candidate:e.candidate});};
 pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState)){dropMediaCamera(info.cameraId);renderMediaRoster();}};
 pc.addTransceiver("video",{direction:"recvonly"});pc.addTransceiver("audio",{direction:"recvonly"});
 try{await pc.setLocalDescription(await pc.createOffer());mediaSend({type:"offer",to:info.peerId,sdp:pc.localDescription.sdp});}catch(e){showMediaStatus("Could not request camera feed: "+e.message);}
 renderMediaRoster();
}
async function mediaAnswer(m){
 const entry=[...media.cameras.values()].find(x=>x.peerId===m.from);if(!entry)return;
 try{await entry.pc.setRemoteDescription({type:"answer",sdp:m.sdp});for(const ice of entry.pendingIce.splice(0))await entry.pc.addIceCandidate(ice);}catch(e){showMediaStatus("Camera connection negotiation failed: "+e.message);}
}
async function mediaIce(m){
 const entry=[...media.cameras.values()].find(x=>x.peerId===m.from);if(!entry||!m.candidate)return;
 if(!entry.pc.remoteDescription){entry.pendingIce.push(m.candidate);return;}try{await entry.pc.addIceCandidate(m.candidate);}catch{}
}
function renderMediaCameras(){
 const root=mediaUI("afaMediaCameras");if(!root)return;
 root.innerHTML="";
 for(const [id,entry] of media.cameras){
  const tile=document.createElement("div");tile.className="camera"+(media.selectedId===id?" active":"");tile.onclick=()=>{media.selectedId=id;renderMediaCameras();};
  const video=document.createElement("video");video.autoplay=true;video.playsInline=true;video.muted=true;video.srcObject=entry.stream;
  const name=document.createElement("span");name.textContent=entry.cameraName||"Camera";
  tile.append(video,name);root.append(tile);entry.video=video;
 }
}
function renderMediaRoster(){
 const root=mediaUI("afaMediaRoster");if(!root)return;
 if(!media.cameras.size){root.innerHTML='<p class="muted">Waiting for assigned cameras.</p>';return;}
 root.innerHTML="";
 for(const [id,c] of media.cameras){const row=document.createElement("div");row.className="row";
  const name=document.createElement("span");name.textContent=c.cameraName+" · "+(c.pc?.connectionState||"connecting");
  const remove=document.createElement("button");remove.className="danger";remove.textContent="Remove";remove.onclick=()=>{mediaSend({type:"kick",to:c.peerId});dropMediaCamera(id);renderMediaRoster();};
  row.append(name,remove);root.append(row);
 }
}
function dropMediaCamera(id){const c=media.cameras.get(id);if(!c)return;try{c.pc.close();}catch{}media.cameras.delete(id);if(media.selectedId===id)media.selectedId="";renderMediaCameras();drawMediaOutput();}
function selectProgramCamera(){
 if(!media.cameras.has(media.selectedId)){mediaUI("afaMediaProgramStatus").textContent="Select a connected camera tile first.";return;}
 drawMediaOutput();mediaUI("afaMediaProgramStatus").textContent="Programme output: "+(media.cameras.get(media.selectedId)?.cameraName||"selected camera")+". Start the existing WHIP broadcast to send this feed to the relay.";
}
function drawMediaOutput(){
 if(!media.outputCanvas){const c=document.createElement("canvas");c.width=1280;c.height=720;media.outputCanvas=c;media.outputStream=c.captureStream(24);}
 const ctx=media.outputCanvas.getContext("2d"),draw=()=>{
  if(!media.outputCanvas)return;
  ctx.fillStyle="#080d15";ctx.fillRect(0,0,1280,720);
  const entry=media.cameras.get(media.selectedId),v=entry?.video;
  if(v&&v.readyState>=2&&v.videoWidth){const scale=Math.max(1280/v.videoWidth,720/v.videoHeight),w=v.videoWidth*scale,h=v.videoHeight*scale;ctx.drawImage(v,(1280-w)/2,(720-h)/2,w,h);}
  else{ctx.fillStyle="#dce5ef";ctx.font="28px system-ui";ctx.fillText("No programme camera selected",60,90);}
  media.frameHandle=requestAnimationFrame(draw);
 };
 if(!media.frameHandle)draw();
 const nextAudio=media.cameras.get(media.selectedId)?.stream.getAudioTracks()[0]||null;
 if(media.outputStream){for(const t of media.outputStream.getAudioTracks())media.outputStream.removeTrack(t);if(nextAudio)media.outputStream.addTrack(nextAudio);}
}
window.getStudioCamMediaProgramStream=()=>media.role==="controller"&&media.selectedId?(drawMediaOutput(),media.outputStream):null;
window.stopStudioCamMediaProgramStream=()=>{if(media.frameHandle)cancelAnimationFrame(media.frameHandle);media.frameHandle=0;media.outputStream?.getTracks().forEach(t=>t.stop());media.outputStream=null;media.outputCanvas=null;};
async function joinMediaCamera(roomId,token,cameraId,server){
 media.role="camera";media.roomId=roomId;media.token=token;media.server=server;
 document.body.classList.add("sc-viewer");
 const root=document.createElement("main");root.id="afaMediaCameraGuest";root.style.cssText="position:fixed;z-index:100;inset:0;background:#080d15;color:#edf2f7;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px;font:14px system-ui";
 root.innerHTML='<h2>Studio Cam · Assigned Camera</h2><p id="afaMediaCameraStatus">Connect to your assigned private camera slot.</p><p id="afaMediaCameraName">Your camera is not shared until you connect.</p><button id="afaMediaCameraJoin" style="padding:12px 18px">Start and share assigned camera</button><button id="afaMediaCameraLeave" style="padding:10px 18px;margin-top:10px">Leave camera room</button><p>Only the media controller can receive this camera feed. Your camera and microphone are not shared with public meeting participants.</p>';
 document.body.append(root);
 const status=mediaUI("afaMediaCameraStatus");mediaUI("afaMediaCameraLeave").onclick=()=>{mediaSend({type:"camera-left"});media.socket?.close();media.localStream?.getTracks().forEach(t=>t.stop());root.remove();document.body.classList.remove("sc-viewer");location.href=location.pathname;};
 mediaUI("afaMediaCameraJoin").onclick=async()=>{
  try{
   media.localStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:true});
   const video=document.createElement("video");video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=media.localStream;video.style.cssText="width:min(90vw,640px);max-height:55vh;object-fit:contain";
   root.insertBefore(video,mediaUI("afaMediaCameraJoin"));
   const ws=mediaWs(server)+"/api/media-rooms/"+roomId+"/ws?role=camera&token="+encodeURIComponent(token)+"&cameraId="+encodeURIComponent(cameraId);
   media.socket=new WebSocket(ws);
   media.socket.onopen=async()=>{
    status.textContent="Connected to the private camera room. Sending your camera to the controller.";
    const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});media.peer=pc;
    media.localStream.getTracks().forEach(t=>pc.addTrack(t,media.localStream));
    pc.onicecandidate=e=>{if(e.candidate)mediaSend({type:"ice",to:media.controllerPeerId,candidate:e.candidate});};
    pc.onconnectionstatechange=()=>{status.textContent="Camera link: "+pc.connectionState;};

   };
   media.socket.onmessage=async e=>{let m;try{m=JSON.parse(e.data);}catch{return;}
    if(m.type==="offer"&&media.peer){media.controllerPeerId=m.from;try{await media.peer.setRemoteDescription({type:"offer",sdp:m.sdp});for(const ice of media.pendingIce.splice(0))await media.peer.addIceCandidate(ice);const answer=await media.peer.createAnswer();await media.peer.setLocalDescription(answer);mediaSend({type:"answer",to:m.from,sdp:media.peer.localDescription.sdp});status.textContent="Camera feed connected to the controller.";}catch(err){status.textContent="Could not answer controller: "+err.message;}}
    if(m.type==="ice"&&media.peer){if(!media.peer.remoteDescription){media.pendingIce.push(m.candidate);}else{try{await media.peer.addIceCandidate(m.candidate);}catch{}}}
    if(m.type==="kick"||m.type==="session-ended"){status.textContent="The media controller removed or ended this camera slot.";media.localStream?.getTracks().forEach(t=>t.stop());media.peer?.close();media.socket.close();}
   };
   media.socket.onerror=()=>status.textContent="Camera connection failed. Check signal service and network.";
   mediaUI("afaMediaCameraJoin").disabled=true;
  }catch(e){status.textContent="Camera access failed: "+e.message;}
 };
}
function initMediaRoom(){
 mediaStyles();mediaMount();
 const b=document.createElement("button");b.id="bMediaControl";b.textContent="Media Control";b.title="Create a private controller-managed camera coverage room";b.onclick=()=>mediaUI("afaMedia").style.display="block";document.querySelector(".rail")?.append(b);
 const p=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1)),room=p.get("mediaControl"),control=h.get("controlKey")||p.get("controlKey"),camera=p.get("mediaCamera"),key=h.get("cameraKey")||p.get("cameraKey"),cameraId=p.get("cameraId"),server=h.get("server")||p.get("server");
 if(room||camera){try{const base=mediaBase(server);try{history.replaceState(null,"",location.pathname);}catch{}if(room&&control){Object.assign(media,{role:"controller",roomId:room,token:control,server:base});mediaUI("afaMedia").style.display="block";mediaUI("afaMediaWelcome").classList.add("hidden");mediaUI("afaMediaRoom").classList.remove("hidden");mediaUI("afaMediaFooter").classList.remove("hidden");connectMediaController();}else if(camera&&key&&cameraId){joinMediaCamera(camera,key,cameraId,base);}else throw new Error("Incomplete media camera link.");}catch(e){mediaUI("afaMedia").style.display="block";showMediaStatus(e.message);}}
}
async function endMediaRoom(){
 if(media.closed)return;media.closed=true;
 try{await fetch(media.server+"/api/media-rooms/"+media.roomId,{method:"DELETE",headers:{authorization:"Bearer "+media.token}});}catch{}
 try{media.socket?.close();}catch{}
 for(const id of [...media.cameras.keys()])dropMediaCamera(id);
 window.stopStudioCamMediaProgramStream?.();
 media.role="";media.roomId="";media.token="";media.socket=null;media.selectedId="";
 try{sessionStorage.removeItem("studiocam.mediaController");}catch{}
 mediaUI("afaMediaRoom").classList.add("hidden");mediaUI("afaMediaFooter").classList.add("hidden");mediaUI("afaMediaWelcome").classList.remove("hidden");
 mediaUI("afaMediaIssued").textContent="No camera link generated yet.";showMediaStatus("Media room ended. All camera links have been revoked.");media.closed=false;
}
initMediaRoom();
window.addEventListener("pagehide",()=>{try{media.socket?.close();media.localStream?.getTracks().forEach(t=>t.stop());media.peer?.close();window.stopStudioCamMediaProgramStream?.();}catch{}});
