// Web: rasterise the chart's <svg> to PNG bytes via a canvas. Returns null on failure.

export async function captureChartPng(viewRef) {
  try {
    const node = viewRef?.current;
    const svg = node?.querySelector?.("svg");
    if (!svg) return null;
    const clone = svg.cloneNode(true);
    const w = svg.clientWidth || Number(svg.getAttribute("width")) || 800;
    const h = svg.clientHeight || Number(svg.getAttribute("height")) || 320;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    const bg = getComputedStyle(node).backgroundColor || "#ffffff";
    const xml = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error("svg load failed"));
        i.src = url;
      });
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}
