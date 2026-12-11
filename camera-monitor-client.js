import { analyzeMonitorFrame } from "./src/camera-monitor.js";

const byId = id => document.getElementById(id);
let overlay, overlayContext, sample, sampleContext, frameCount = 0, raf = 0;
let zebraEnabled = false, histogramEnabled = false, peakingEnabled = false;

function createMonitor() {
  if (byId("cameraMonitorControls")) return;
  const style = document.createElement("style");
  style.textContent = `
    #cameraMonitorOverlay{position:fixed;inset:0;width:100vw;height:100vh;z-index:2;pointer-events:none}
    .top,.rail,.bot,#bStart,#msg,#sheet,#vw{z-index:4}
    #grid{z-index:1}
    #cameraMonitorControls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0}
    #cameraMonitorControls label{font-size:12px;display:flex;align-items:center;gap:7px;padding:7px;border:1px solid #444;border-radius:9px}
    #cameraMonitorControls input{width:18px;height:18px;accent-color:#e8b44c}
  `;
  document.head.append(style);
  overlay = document.createElement("canvas");
  overlay.id = "cameraMonitorOverlay";
  overlayContext = overlay.getContext("2d");
  document.body.append(overlay);
  sample = document.createElement("canvas");
  sampleContext = sample.getContext("2d",{willReadFrequently:true});
  const controls = document.createElement("div");
  controls.id = "cameraMonitorControls";
  controls.innerHTML = `
    <label><input id="cameraHistogram" type="checkbox"> Histogram</label>
    <label><input id="cameraZebra" type="checkbox"> Zebra exposure warning</label>
    <label><input id="cameraPeaking" type="checkbox"> Focus peaking</label>
  `;
  byId("p-cam")?.append(controls);
  byId("cameraHistogram").addEventListener("change",e=>{histogramEnabled=e.target.checked;});
  byId("cameraZebra").addEventListener("change",e=>{zebraEnabled=e.target.checked;});
  byId("cameraPeaking").addEventListener("change",e=>{peakingEnabled=e.target.checked;});
  resize();
  window.addEventListener("resize",resize,{passive:true});
  tick();
}
function resize() {
  if (!overlay) return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  overlay.width=Math.max(1,Math.round(innerWidth*dpr));
  overlay.height=Math.max(1,Math.round(innerHeight*dpr));
  overlayContext.setTransform(dpr,0,0,dpr,0,0);
}
function drawHistogram(histogram,width) {
  const ctx=overlayContext,w=116,h=66,x=width-w-12,y=62;
  ctx.fillStyle="rgba(0,0,0,.62)";ctx.fillRect(x,y,w,h);
  ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x+5,y+h-7);ctx.lineTo(x+w-5,y+h-7);ctx.stroke();
  const max=Math.max(1,...histogram),bar=(w-12)/histogram.length;
  ctx.fillStyle="rgba(240,244,250,.9)";
  histogram.forEach((value,i)=>{const bh=(h-16)*value/max;ctx.fillRect(x+6+i*bar,y+h-8-bh,Math.max(1,bar-1),bh);});
  ctx.fillStyle="#fff";ctx.font="10px system-ui";ctx.fillText("LUMA",x+6,y+11);
}
function drawPoints(points,width,height,sourceWidth,sourceHeight,color,kind) {
  const ctx=overlayContext;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1;
  for(const p of points){
    const x=(p.x+.5)/sourceWidth*width,y=(p.y+.5)/sourceHeight*height;
    if(kind==="zebra"){
      ctx.beginPath();ctx.moveTo(x-3,y+3);ctx.lineTo(x+3,y-3);ctx.stroke();
    }else{
      ctx.fillRect(x-1,y-1,2,2);
    }
  }
}
function tick() {
  raf=requestAnimationFrame(tick);
  if(!zebraEnabled&&!histogramEnabled&&!peakingEnabled){overlayContext?.clearRect(0,0,innerWidth,innerHeight);return;}
  if(++frameCount%4!==0)return;
  const source=byId("cv");
  if(!source?.width||!source?.height||!sampleContext)return;
  const ratio=source.width/source.height;
  const sw=ratio>=1?160:Math.max(48,Math.round(160*ratio));
  const sh=ratio>=1?Math.max(48,Math.round(160/ratio)):160;
  if(sample.width!==sw||sample.height!==sh){sample.width=sw;sample.height=sh;}
  try{
    sampleContext.drawImage(source,0,0,sw,sh);
    const data=sampleContext.getImageData(0,0,sw,sh);
    const result=analyzeMonitorFrame(data.data,sw,sh,{step:2,zebraThreshold:246,edgeThreshold:58});
    overlayContext.clearRect(0,0,innerWidth,innerHeight);
    if(zebraEnabled)drawPoints(result.zebra,innerWidth,innerHeight,sw,sh,"rgba(255,255,255,.85)","zebra");
    if(peakingEnabled)drawPoints(result.focus,innerWidth,innerHeight,sw,sh,"#7dff9b","focus");
    if(histogramEnabled)drawHistogram(result.histogram,innerWidth);
  }catch(error){
    overlayContext.clearRect(0,0,innerWidth,innerHeight);
  }
}
createMonitor();
window.addEventListener("pagehide",()=>{if(raf)cancelAnimationFrame(raf);overlay?.remove();});
