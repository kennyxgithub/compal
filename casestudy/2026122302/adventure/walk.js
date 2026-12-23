// 邊界含端點。障礙物已預留角色半徑，以下只判斷腳底中心。
window.createFloor = function (bounds, blocks) {
  const [left, top, right, bottom] = bounds;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

  function valid(x, y) {
    return x >= left && x <= right && y >= top && y <= bottom &&
      !blocks.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b);
  }

  // 沿整段位移求首次碰撞的比例。擦到矩形端點也算碰撞。
  function hit([x, y], [u, v]) {
    const dx = u - x, dy = v - y;
    let first = Infinity;
    for (const [l, t, r, b] of blocks) {
      if (Math.max(x, u) < l || Math.min(x, u) > r ||
          Math.max(y, v) < t || Math.min(y, v) > b) continue;
      const xIn = dx ? ((dx > 0 ? l : r) - x) / dx : -Infinity;
      const xOut = dx ? ((dx > 0 ? r : l) - x) / dx : Infinity;
      const yIn = dy ? ((dy > 0 ? t : b) - y) / dy : -Infinity;
      const yOut = dy ? ((dy > 0 ? b : t) - y) / dy : Infinity;
      const enter = Math.max(xIn, yIn);
      if (enter <= Math.min(xOut, yOut) + 1e-10) first = Math.min(first, enter);
    }
    return first;
  }

  function move(x, y, dx, dy) {
    if (!valid(x, y)) return [x, y];
    const start = [x, y];
    const u = clamp(x + dx, left, right), v = clamp(y + dy, top, bottom);
    function advance(end) {
      const t = hit(start, end);
      if (t === Infinity) return end;
      const k = Math.max(0, t - 1e-6);
      return [x + (end[0] - x) * k, y + (end[1] - y) * k];
    }
    const end = [u, v], stop = advance(end);
    if (stop === end) return end;
    // 試著保留沿牆方向的位移，仍需檢查到新落點的整條線。
    const a = advance([stop[0], v]), b = advance([u, stop[1]]);
    return [a, b].reduce((p, q) => distance(q, end) < distance(p, end) ? q : p, stop);
  }

  // 在障礙外留一點間隙，避免路線剛好貼在禁入邊上。
  const pad = 0.01;
  const corners = [];
  const xs = new Set([left, right]), ys = new Set([top, bottom]);
  for (const [l, t, r, b] of blocks) {
    for (const x of [l - pad, r + pad]) {
      xs.add(x);
      for (const y of [t - pad, b + pad]) {
        ys.add(y);
        if (valid(x, y)) corners.push([x, y]);
      }
    }
  }

  function nearest(tx, ty) {
    const x = clamp(tx, left, right), y = clamp(ty, top, bottom);
    if (valid(x, y)) return [x, y];
    let best, min = Infinity;
    // 重疊障礙的最近點也可能是兩個不同矩形邊的交會處。
    for (const u of [x, ...xs]) for (const v of [y, ...ys]) {
      const d = (u - tx) ** 2 + (v - ty) ** 2;
      if (d < min && valid(u, v)) { best = [u, v]; min = d; }
    }
    return best;
  }

  function path(x, y, tx, ty) {
    const start = [x, y], goal = nearest(tx, ty);
    if (!goal || !valid(x, y) || !distance(start, goal)) return [];
    if (hit(start, goal) === Infinity) return [goal];

    // 只在相互可見的轉角間找最短路徑，無須將場景切成格子。
    const nodes = [start, ...corners, goal], last = nodes.length - 1;
    const cost = nodes.map(() => Infinity), prev = [], seen = [];
    cost[0] = 0;
    for (;;) {
      let i = -1, best = Infinity;
      for (let j = 0; j <= last; j++) {
        if (!seen[j] && cost[j] < best) { best = cost[j]; i = j; }
      }
      if (i < 0) return [];
      if (i === last) break;
      seen[i] = true;
      for (let j = 1; j <= last; j++) {
        if (seen[j]) continue;
        const d = best + distance(nodes[i], nodes[j]);
        if (d < cost[j] && hit(nodes[i], nodes[j]) === Infinity) {
          cost[j] = d;
          prev[j] = i;
        }
      }
    }
    const steps = [];
    for (let i = last; i !== 0; i = prev[i]) steps.push(nodes[i]);
    return steps.reverse();
  }
  return { valid, path, move };
};
