import test from "node:test";
import assert from "node:assert/strict";
import { luminance, analyzeMonitorFrame } from "../src/camera-monitor.js";

test("luminance follows the Rec. 709 relative brightness weighting", () => {
  assert.ok(Math.abs(luminance(255,255,255)-255)<1e-9);
  assert.equal(luminance(0,0,0),0);
  assert.ok(luminance(0,255,0) > luminance(0,0,255));
});

test("exposure histogram counts sampled pixels into bounded bins", () => {
  const pixels = new Uint8ClampedArray([
    0,0,0,255, 255,255,255,255,
    128,128,128,255, 255,0,0,255
  ]);
  const result = analyzeMonitorFrame(pixels,2,2,{step:1});
  assert.equal(result.histogram.reduce((a,b)=>a+b,0),4);
  assert.equal(result.histogram.length,64);
});

test("zebra and focus-peaking analysis flags clipped and high-edge regions", () => {
  const width=5,height=5,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4, v=x<2?255:(x%2?0:255);
    data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
  }
  const result=analyzeMonitorFrame(data,width,height,{step:1,zebraThreshold:245,edgeThreshold:30});
  assert.ok(result.zebra.length>0);
  assert.ok(result.focus.length>0);
  assert.ok(result.zebra.every(p=>p.x>=0&&p.x<width&&p.y>=0&&p.y<height));
});
