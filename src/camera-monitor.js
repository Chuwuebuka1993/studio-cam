export function luminance(red, green, blue) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function analyzeMonitorFrame(rgba, width, height, options = {}) {
  if (!rgba || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      rgba.length < width * height * 4) throw new TypeError("A valid RGBA frame is required");
  const step = Math.max(1, Math.floor(options.step || 2));
  const bins = 64, histogram = Array(bins).fill(0);
  const zebra = [], focus = [];
  const zebraThreshold = Number.isFinite(options.zebraThreshold) ? options.zebraThreshold : 245;
  const edgeThreshold = Number.isFinite(options.edgeThreshold) ? options.edgeThreshold : 42;
  const at = (x,y) => {
    const i = (y * width + x) * 4;
    return luminance(rgba[i], rgba[i+1], rgba[i+2]);
  };
  for (let y=0;y<height;y+=step) {
    for (let x=0;x<width;x+=step) {
      const value = at(x,y);
      histogram[Math.min(bins-1, Math.floor(value / 256 * bins))]++;
      if (value >= zebraThreshold) zebra.push({x,y});
      if (x>0 && x<width-1 && y>0 && y<height-1) {
        const gx = at(x+1,y)-at(x-1,y), gy = at(x,y+1)-at(x,y-1);
        if (Math.hypot(gx,gy) >= edgeThreshold) focus.push({x,y});
      }
    }
  }
  return { histogram, zebra, focus, sampledPixels: histogram.reduce((sum,n)=>sum+n,0) };
}
