(function(root) {
  const ratios = {
    "9:16": [1, 16 / 9],
    "16:9": [16 / 9, 1],
    "1:1": [1, 1],
    "4:5": [4 / 5, 1]
  };
  const even = value => Math.max(2, Math.floor(value / 2) * 2);

  function outputSize(ratio, requestedShortEdge, sourceWidth, sourceHeight) {
    const sw = Math.floor(Number(sourceWidth) || 0);
    const sh = Math.floor(Number(sourceHeight) || 0);
    if (sw < 2 || sh < 2) return { width: 0, height: 0 };
    const requested = Math.max(2, Math.floor(Number(requestedShortEdge) || 1080));
    if (ratio === "original" || !ratios[ratio]) {
      const scale = Math.min(1, requested / Math.min(sw, sh));
      return { width: even(sw * scale), height: even(sh * scale) };
    }
    const [wf, hf] = ratios[ratio];
    const base = Math.max(2, Math.floor(Math.min(requested, sw / wf, sh / hf)));
    return { width: even(base * wf), height: even(base * hf) };
  }

  function chooseMimeType(format, isSupported) {
    const mp4 = ["video/mp4"];
    const webm = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const candidates = format === "mp4" ? mp4 : format === "webm" ? webm : [...mp4, ...webm];
    return candidates.find(type => {
      try { return !!isSupported(type); } catch { return false; }
    }) || "";
  }

  root.StudioExportPresets = Object.freeze({ outputSize, chooseMimeType });
})(globalThis);
