'use strict';
(() => {
  const root = document.documentElement;
  const canvas = document.querySelector('canvas.dot-field');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  // Match the spacing, upward drift and pointer response of ITDxOPW's DotField.
  const spacing = 26, influence = 130, driftPerSecond = 2.6;
  const baseRadius = 1.4, maxRadius = 2.6, push = 6;
  const dotColor = '110, 120, 145', baseOpacity = .16;
  const staticMode = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const tile = document.createElement('canvas');
  const tileCtx = tile.getContext('2d');
  if (!tileCtx) return;
  let pattern, scale, pointer, frameId, lastDraw;

  function sizeCanvas() {
    tile.width = tile.height = Math.round(spacing * Math.min(devicePixelRatio || 1, 2));
    scale = tile.width / spacing;
    tileCtx.setTransform(scale, 0, 0, scale, 0, 0);
    tileCtx.fillStyle = 'rgba(' + dotColor + ',' + baseOpacity + ')';
    tileCtx.beginPath();
    tileCtx.arc(spacing / 2, spacing / 2, baseRadius, 0, Math.PI * 2);
    tileCtx.fill();
    pattern = ctx.createPattern(tile, 'repeat');
    canvas.width = Math.ceil(canvas.clientWidth * scale);
    canvas.height = Math.ceil(canvas.clientHeight * scale);
  }

  function drawNearby(offset) {
    const px = pointer.x, py = pointer.y + offset;
    const startX = spacing / 2 + spacing * Math.ceil((px - influence - spacing / 2) / spacing);
    const startY = spacing / 2 + spacing * Math.ceil((py - influence - spacing / 2) / spacing);
    ctx.setTransform(scale, 0, 0, scale, 0, -offset * scale);
    for (let y = startY; y <= py + influence; y += spacing) {
      for (let x = startX; x <= px + influence; x += spacing) {
        const dx = x - px, dy = y - py, distance = Math.hypot(dx, dy);
        if (distance >= influence) continue;
        const t = 1 - distance / influence;
        const strength = t * t * (3 - 2 * t);
        const shift = distance > 0 ? push * strength / distance : 0;
        ctx.clearRect(x - 3, y - 3, 6, 6);
        ctx.beginPath();
        ctx.arc(x + dx * shift, y + dy * shift, baseRadius + (maxRadius - baseRadius) * strength, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + dotColor + ',' + (baseOpacity + .25 * strength) + ')';
        ctx.fill();
      }
    }
  }

  function paint(time) {
    if (time - lastDraw >= 1000 / 30 - 1) {
      lastDraw = time;
      const offset = (time * driftPerSecond / 1000) % spacing;
      const top = offset * scale;
      ctx.setTransform(1, 0, 0, 1, 0, -top);
      ctx.clearRect(0, top, canvas.width, canvas.height);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, top, canvas.width, canvas.height);
      if (pointer) drawNearby(offset);
    }
    frameId = requestAnimationFrame(paint);
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    pointer = null;
    if (staticMode.matches || document.hidden) {
      canvas.width = canvas.height = 0;
      canvas.classList.remove('is-rendering');
      return;
    }
    sizeCanvas();
    lastDraw = -Infinity;
    paint(performance.now());
    canvas.classList.add('is-rendering');
  }

  function track(event) {
    if (event.isPrimary) pointer = {x: event.clientX, y: event.clientY};
  }
  function clearPointer() { pointer = null; }
  document.addEventListener('pointermove', track, {passive: true});
  document.addEventListener('pointerdown', track, {passive: true});
  document.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') clearPointer();
  }, {passive: true});
  document.addEventListener('pointercancel', clearPointer);
  root.addEventListener('pointerleave', clearPointer);
  window.addEventListener('blur', clearPointer);
  window.addEventListener('resize', refresh);
  document.addEventListener('visibilitychange', refresh);
  staticMode.addEventListener('change', refresh);
  refresh();
})();
