
(() => {
  const root = document.getElementById('v2sa-logo');
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CYCLE_SECONDS = 72;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const back = root.querySelector('[data-sphere-back]');
  const front = root.querySelector('[data-sphere-front]');
  function spherePoint(angle, plane) {
    const radius = 122;
    const rotation = plane * Math.PI * 2 / 3;
    const u = radius * Math.cos(angle);
    const v = radius * Math.sin(angle) / Math.sqrt(3);
    return {
      x: 128 + u * Math.cos(rotation) - v * Math.sin(rotation),
      y: 128 + u * Math.sin(rotation) + v * Math.cos(rotation),
      z: radius * Math.sqrt(2 / 3) * Math.sin(angle)
    };
  }
  function sphereDashes(phase) {
    const front = [], back = [];
    const count = 24;
    const period = Math.PI * 2 / count;
    for (let plane = 0; plane < 3; plane++) {
      const direction = plane === 0 ? -1 : 1;
      for (let dash = 0; dash < count; dash++) {
        const start = dash * period + direction * phase * Math.PI * 2;
        const end = start + period * .64;
        const cuts = [start];
        for (let boundary = Math.floor(start / Math.PI) + 1; boundary * Math.PI < end - 1e-10; boundary++) {
          cuts.push(boundary * Math.PI);
        }
        cuts.push(end);
        for (let part = 0; part < cuts.length - 1; part++) {
          const a = cuts[part], b = cuts[part + 1];
          if (b - a < 1e-10) continue;
          const from = spherePoint(a, plane), to = spherePoint(b, plane);
          const depth = spherePoint((a + b) / 2, plane).z / 122;
          const piece = {
            d: `M${from.x.toFixed(6)} ${from.y.toFixed(6)} A122 ${(122 / Math.sqrt(3)).toFixed(6)} ${plane * 120} 0 1 ${to.x.toFixed(6)} ${to.y.toFixed(6)}`,
            opacity: .78 + .16 * depth,
            width: 2.9
          };
          (depth >= 0 ? front : back).push(piece);
        }
      }
    }
    return {front, back};
  }
  function updateSphereLayer(layer, pieces) {
    while (layer.children.length < pieces.length) layer.append(document.createElementNS(SVG_NS, 'path'));
    while (layer.children.length > pieces.length) layer.lastElementChild.remove();
    pieces.forEach((piece, index) => {
      const path = layer.children[index];
      // Fallback arcs carry rotations; generated coordinates are already projected.
      path.removeAttribute('transform');
      path.setAttribute('d', piece.d);
      path.setAttribute('opacity', String(piece.opacity));
      path.setAttribute('stroke-width', String(piece.width));
    });
  }

  let phase = 0, lastTime = null;
  function tick(time) {
    if (lastTime !== null && !reducedMotion.matches && !document.hidden) {
      phase = (phase + Math.min(100, Math.max(0, time - lastTime)) / (CYCLE_SECONDS * 1000)) % 1;
      const pieces = sphereDashes(phase);
      updateSphereLayer(back, pieces.back);
      updateSphereLayer(front, pieces.front);
    }
    lastTime = time;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
