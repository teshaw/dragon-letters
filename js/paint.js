// Draw scene items (poly / line / oval) onto a 2D canvas context
export function paintItems(c, items) {
  c.lineJoin = "round"; c.lineCap = "round";
  for (const it of items) {
    c.beginPath();
    if (it.k === "oval") {
      c.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      c.fillStyle = it.fill; c.fill();
      if (it.line) { c.strokeStyle = it.line; c.lineWidth = 1; c.stroke(); }
    } else {
      it.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
      if (it.k === "poly") {
        c.closePath(); c.fillStyle = it.fill; c.fill();
        if (it.line) { c.strokeStyle = it.line; c.lineWidth = it.w; c.stroke(); }
      } else { c.strokeStyle = it.line; c.lineWidth = it.w; c.stroke(); }
    }
  }
}
