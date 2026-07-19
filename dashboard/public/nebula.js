'use strict';

/* Nebula — a glowing particle-network renderer for the wiki graph.
   Nodes are placed in spatial lobes inside a dense field of ambient "dust".
   One uniform hue drives the whole cloud (fed from the app, cycles over time).
   Still by default; drifts only after 15s idle. Pure canvas 2D, no deps. */

(function () {
  const TAU = Math.PI * 2;

  function makeGlowHSL(size, hue) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, `hsla(${hue},92%,66%,0.8)`);
    grd.addColorStop(0.4, `hsla(${hue},95%,54%,0.34)`);
    grd.addColorStop(1, `hsla(${hue},95%,50%,0)`);
    g.fillStyle = grd;
    g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
    return c;
  }
  function makeGlowWhite(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.82)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.4)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
    return c;
  }

  class Nebula {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.opts = opts;
      this.points = [];
      this.reals = [];
      this.threads = [];
      this.ry = 0; this.rx = -0.22;
      this.vry = 0;                 // no auto-spin; drifts only when idle
      this.lastInteract = Date.now();
      this.zoom = 1;
      this.mouse = { x: -1e4, y: -1e4, active: false };
      this.hoverId = null; this.selId = null;
      this.dying = [];              // nodes removed live, fading out
      this.dragging = false; this.lastDrag = null;
      this._coreGlow = makeGlowWhite(64);
      this._glowHue = -1; this._glowSprite = null;
      this.dust = opts.dust || 900;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this._bindResize();
      this._bindInput();
    }

    setData(nodes, edges) {
      this.points = []; this.reals = []; this.threads = [];
      this.hoverId = null; this.selId = null;   // old indices are invalid after a reload

      const hubs = nodes.filter((n) => n.type === 'hub' && n.id !== 'index');
      const dirs = fibSphere(Math.max(hubs.length, 5));
      const hubDir = {};
      hubs.forEach((h, i) => { hubDir[h.id] = dirs[i]; });

      const byId = {}; this.byId = byId;
      const push = (p) => { const idx = this.points.length; this.points.push(p); if (p.real) { p.rindex = this.reals.length; this.reals.push(idx); byId[p.id] = idx; } return idx; };

      const core = nodes.find((n) => n.id === 'index');
      if (core) push({ real: true, id: core.id, label: 'BRAINZ', isCore: true, degree: core.degree, x: 0, y: 0, z: 0, base: 4.2 });

      for (const h of hubs) {
        const d = hubDir[h.id];
        push({ real: true, id: h.id, label: h.id, isHub: true, hub: h.id, degree: h.degree,
          x: d.x * 1.28, y: d.y * 1.28, z: d.z * 1.28, base: 3.1 });
      }

      for (const n of nodes) {
        if (n.type === 'hub' || n.id === 'index') continue;
        const d = hubDir[n.hub] || fibSphere(1)[0];
        const rad = 1.02 + Math.random() * 0.8;
        const j = 0.52;
        push({ real: true, id: n.id, label: n.id, hub: n.hub, degree: n.degree,
          x: d.x * rad + (Math.random() - 0.5) * j,
          y: d.y * rad + (Math.random() - 0.5) * j,
          z: d.z * rad + (Math.random() - 0.5) * j,
          base: 1.7 + Math.min(n.degree, 16) * 0.16 });
      }

      for (const e of edges) {
        if (byId[e.source] != null && byId[e.target] != null) this.threads.push([byId[e.source], byId[e.target], 'sem']);
      }

      for (let i = 0; i < this.dust; i++) {
        const dir = randDir();
        const r = 0.18 + Math.pow(Math.random(), 0.5) * 1.6;
        push({ real: false, x: dir.x * r, y: dir.y * r, z: dir.z * r,
          base: 0.4 + Math.random() * 1.1, tw: Math.random() * TAU, tws: 0.4 + Math.random() });
      }

      this._order = null;   // draw-order cache is sized to point count — rebuild it
      this._weave();
    }

    // live update: keep existing nodes in place, animate new ones in, fade removed ones out
    update(nodes, edges) {
      const now = performance.now();
      const oldReal = {}, oldDust = [];
      for (const p of this.points) { if (p.real) oldReal[p.id] = p; else oldDust.push(p); }

      const alive = new Set(nodes.map((n) => n.id));
      for (const id in oldReal) {
        const o = oldReal[id];
        if (!alive.has(id) && !o.isCore) this.dying.push({ x: o.x, y: o.y, z: o.z, base: o.base, death: now });
      }

      this.points = []; this.reals = []; this.threads = [];
      this.hoverId = null; this.selId = null;
      const byId = {}; this.byId = byId;
      const push = (p) => { const idx = this.points.length; this.points.push(p); if (p.real) { p.rindex = this.reals.length; this.reals.push(idx); byId[p.id] = idx; } return idx; };

      const hubs = nodes.filter((n) => n.type === 'hub' && n.id !== 'index');
      const dirs = fibSphere(Math.max(hubs.length, 5));
      const hubDir = {}; hubs.forEach((h, i) => { hubDir[h.id] = dirs[i]; });

      // reuse an existing node's position; a brand-new node gets a birth stamp to animate in
      const place = (p) => { const o = oldReal[p.id]; if (o) { p.x = o.x; p.y = o.y; p.z = o.z; if (o.birth) p.birth = o.birth; } else { p.birth = now; } return p; };

      const core = nodes.find((n) => n.id === 'index');
      if (core) push(place({ real: true, id: core.id, label: 'BRAINZ', isCore: true, degree: core.degree, x: 0, y: 0, z: 0, base: 4.2 }));
      for (const h of hubs) { const d = hubDir[h.id]; push(place({ real: true, id: h.id, label: h.id, isHub: true, hub: h.id, degree: h.degree, x: d.x * 1.28, y: d.y * 1.28, z: d.z * 1.28, base: 3.1 })); }
      for (const n of nodes) {
        if (n.type === 'hub' || n.id === 'index') continue;
        const d = hubDir[n.hub] || fibSphere(1)[0];
        const rad = 1.02 + Math.random() * 0.8, j = 0.52;
        push(place({ real: true, id: n.id, label: n.id, hub: n.hub, degree: n.degree,
          x: d.x * rad + (Math.random() - 0.5) * j, y: d.y * rad + (Math.random() - 0.5) * j, z: d.z * rad + (Math.random() - 0.5) * j,
          base: 1.7 + Math.min(n.degree, 16) * 0.16 }));
      }
      for (const e of edges) { if (byId[e.source] != null && byId[e.target] != null) this.threads.push([byId[e.source], byId[e.target], 'sem']); }

      for (const dp of oldDust) push(dp);   // keep the dust field exactly where it is
      this._order = null;
      this._weave();
    }

    _weave() {
      const P = this.points, n = P.length;
      const K = 2, maxD = 0.34, cs = 0.34, grid = new Map();
      const key = (a, b, c) => a + ',' + b + ',' + c;
      for (let i = 0; i < n; i++) {
        const p = P[i]; const k = key(Math.floor(p.x / cs), Math.floor(p.y / cs), Math.floor(p.z / cs));
        if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
      }
      for (let i = 0; i < n; i++) {
        const p = P[i]; const gx = Math.floor(p.x / cs), gy = Math.floor(p.y / cs), gz = Math.floor(p.z / cs);
        const cand = [];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
          const arr = grid.get(key(gx + a, gy + b, gz + c)); if (arr) for (const j of arr) if (j > i) cand.push(j);
        }
        cand.sort((u, v) => d2(p, P[u]) - d2(p, P[v]));
        let added = 0;
        for (const j of cand) { if (added >= K) break; if (d2(p, P[j]) < maxD * maxD) { this.threads.push([i, j, 'web']); added++; } }
      }
    }

    _bindResize() {
      const ro = () => {
        const r = this.canvas.getBoundingClientRect();
        this.w = r.width; this.h = r.height;
        this.canvas.width = r.width * this.dpr; this.canvas.height = r.height * this.dpr;
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.cx = r.width * 0.5;
        this.cy = r.height * 0.47;
        this.f = Math.min(r.width, r.height) * 0.53;
      };
      ro(); window.addEventListener('resize', ro);
    }

    _touch() { this.lastInteract = Date.now(); }

    _bindInput() {
      const cv = this.canvas;
      cv.addEventListener('mousemove', (e) => {
        const r = cv.getBoundingClientRect();
        this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top; this.mouse.active = true;
        this._touch();
        if (this.dragging && this.lastDrag) {
          this.vry = 0;
          this.ry += (e.clientX - this.lastDrag.x) * 0.005;
          this.rx += (e.clientY - this.lastDrag.y) * 0.003;
          this.rx = Math.max(-1.1, Math.min(1.1, this.rx));
          this.lastDrag = { x: e.clientX, y: e.clientY };
        }
      });
      cv.addEventListener('mouseleave', () => { this.mouse.active = false; this._setHover(null); });
      cv.addEventListener('mousedown', (e) => { this.dragging = true; this._touch(); this.lastDrag = { x: e.clientX, y: e.clientY }; this._downAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
      window.addEventListener('mouseup', (e) => {
        if (this.dragging && this._downAt) {
          const moved = Math.hypot(e.clientX - this._downAt.x, e.clientY - this._downAt.y);
          if (moved < 5 && Date.now() - this._downAt.t < 400) this._click();
        }
        this.dragging = false; this.lastDrag = null; this._touch();
      });
      cv.addEventListener('wheel', (e) => { e.preventDefault(); this._touch(); this.zoom = Math.max(0.5, Math.min(2.4, this.zoom * (e.deltaY > 0 ? 0.92 : 1.08))); }, { passive: false });
    }

    _idOf(idx) { return idx == null ? null : (this.points[idx] ? this.points[idx].id : null); }
    _click() {
      if (this.hoverId != null) { this.selId = this.hoverId; if (this.opts.onSelect) this.opts.onSelect(this._idOf(this.hoverId)); }
      else { this.selId = null; if (this.opts.onSelect) this.opts.onSelect(null); }
    }
    select(nodeId) { this.selId = (nodeId != null && this.byId[nodeId] != null) ? this.byId[nodeId] : null; }
    _setHover(idx) {
      if (idx === this.hoverId) return;
      this.hoverId = idx;
      this.canvas.style.cursor = idx != null ? 'pointer' : 'grab';
      if (this.opts.onHover) this.opts.onHover(this._idOf(idx));
    }

    _hue() { return this.opts.getHue ? this.opts.getHue() : 330; }

    start() {
      const still = this.opts.stillFrames || 0;
      let fc = 0;
      const loop = () => {
        this._frame(); fc++;
        if (still && fc >= still) return;   // freeze for deterministic capture
        this._raf = requestAnimationFrame(loop);
      };
      loop();
    }

    _frame() {
      const ctx = this.ctx, P = this.points;
      const hue = this._hue();

      // idle drift: still unless untouched for 15s, then ramp to a slow spin
      const idle = !this.dragging && (Date.now() - this.lastInteract > 15000);
      this.vry += ((idle ? 0.0009 : 0) - this.vry) * 0.02;
      this.ry += this.vry;

      const cosY = Math.cos(this.ry), sinY = Math.sin(this.ry);
      const cosX = Math.cos(this.rx), sinX = Math.sin(this.rx);
      const D = 2.7, f = this.f * this.zoom, SIZE = 2.0;
      const tnow = performance.now(), BIRTH = 1100, HL = 15000;   // bloom time; arrival-glow time

      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        const x1 = p.x * cosY - p.z * sinY, z1 = p.x * sinY + p.z * cosY;
        const y1 = p.y * cosX - z1 * sinX, z2 = p.y * sinX + z1 * cosX;
        const zc = z2 + D, s = f / zc;
        p.sx = this.cx + x1 * s;
        p.sy = this.cy + y1 * s;
        p.dep = D / zc;
        p.depth = z2;
        if (p.birth) {
          const age = tnow - p.birth;
          p._ap = 1 - Math.pow(1 - clamp(age / BIRTH, 0, 1), 3);   // ease-out grow/fade-in
          p._hl = 1 - Math.pow(clamp(age / HL, 0, 1), 3);          // arrival glow — holds bright, fades near the end (15s)
          if (age >= HL) { p.birth = 0; p._hl = 0; }
        } else { p._ap = 1; p._hl = 0; }
      }

      if (this.mouse.active && !this.dragging) {
        let best = null, bd = 15 * 15;
        for (const idx of this.reals) {
          const p = P[idx];
          const dx = p.sx - this.mouse.x, dy = p.sy - this.mouse.y, dd = dx * dx + dy * dy;
          const rad = Math.max(9, p.base * p.dep * this.zoom * SIZE * 0.9);
          const hit = Math.max(bd, rad * rad);
          if (dd < hit && dd < 26 * 26 && (best === null || dd < bd)) { bd = dd; best = idx; }
        }
        this._setHover(best);
      }

      const focus = this.selId != null ? this.selId : this.hoverId;
      const lit = new Set();
      if (focus != null) {
        lit.add(focus);
        for (const [a, b, kind] of this.threads) { if (kind !== 'sem') continue; if (a === focus) lit.add(b); if (b === focus) lit.add(a); }
      }

      // hue-tinted dark stage
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `hsl(${hue}, 45%, 4%)`;
      ctx.fillRect(0, 0, this.w, this.h);

      const cg = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, this.f * 1.05);
      cg.addColorStop(0, `hsla(${hue},90%,55%,0.07)`);
      cg.addColorStop(0.5, `hsla(${hue},80%,40%,0.035)`);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg; ctx.fillRect(0, 0, this.w, this.h);

      // glow sprite for the current hue (regenerated per 1° — smooth, not stepped)
      const hb = Math.round(hue);
      if (hb !== this._glowHue) { this._glowHue = hb; this._glowSprite = makeGlowHSL(64, hb); }
      const sprite = this._glowSprite;

      // threads
      const litLine = `hsla(${hue},95%,68%,`, dimLine = `hsla(${hue},85%,58%,`, glowLine = `hsla(${hue},100%,84%,`;
      for (const t of this.threads) {
        const a = P[t[0]], b = P[t[1]], sem = t[2] === 'sem';
        const da = (a.depth + b.depth) / 2;
        let al = sem ? 0.16 : 0.07;
        al *= clamp(1 - (da + 1.2) * 0.35, 0.15, 1);
        al *= Math.min(a._ap == null ? 1 : a._ap, b._ap == null ? 1 : b._ap);  // threads fade in with a new node
        const hlv = Math.max(a._hl == null ? 0 : a._hl, b._hl == null ? 0 : b._hl);  // glow if either end is blooming
        let on = false;
        if (focus != null && hlv <= 0.001) { on = lit.has(t[0]) && lit.has(t[1]); al = on ? 0.6 : al * 0.3; }   // bloom threads ignore focus dimming
        let col = on ? litLine : dimLine, lw = 1;
        if (hlv > 0.001) { al = clamp(Math.max(al, 0.32) + 0.55 * hlv, 0, 0.92); col = glowLine; lw = 1 + 1.8 * hlv; }
        if (al < 0.015) continue;
        ctx.lineWidth = lw;
        ctx.strokeStyle = col + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      }

      // points — additive glow, back-to-front
      const order = this._order || (this._order = P.map((_, i) => i));
      order.sort((i, j) => P[j].depth - P[i].depth);
      ctx.globalCompositeOperation = 'lighter';
      const now = performance.now() * 0.001;
      const dot = `hsl(${hue}, 88%, 72%)`;
      for (const i of order) {
        const p = P[i];
        let size = p.base * p.dep * this.zoom * SIZE;
        let a = clamp(1 - (p.depth + 1.2) * 0.32, 0.12, 1);
        if (!p.real) a *= (0.5 + 0.5 * Math.abs(Math.sin(p.tw + now * p.tws))) * 0.7;
        if (focus != null && p.real && p._hl <= 0) {   // a blooming node ignores hover/selection dimming
          if (lit.has(i)) { a = Math.min(1, a * 1.6); size *= 1.3; }
          else a *= 0.32;
        }
        if (p._ap < 1) { a *= p._ap; size *= 0.45 + 0.55 * p._ap; }   // new node blooms in
        if (p._hl > 0) { a = a * (1 + 1.9 * p._hl); size *= 1 + 0.7 * p._hl; }   // arrival flash
        const glow = p.isCore ? this._coreGlow : sprite;
        const gs = Math.max(6, size * 9);
        ctx.globalAlpha = clamp(a * (p.real ? 0.6 : 0.32), 0, 1);
        ctx.drawImage(glow, p.sx - gs / 2, p.sy - gs / 2, gs, gs);
        if (p._hl > 0) { ctx.globalAlpha = clamp(a * 0.5 * p._hl, 0, 1); ctx.drawImage(glow, p.sx - gs, p.sy - gs, gs * 2, gs * 2); }  // extra halo
        if (p.real || size > 0.6) {
          ctx.globalAlpha = clamp(a * (p.real ? 1 : 0.6), 0, 1);
          ctx.fillStyle = p._hl > 0 ? `hsl(${hue}, 100%, 92%)` : (p.isCore ? '#fff' : dot);
          ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(0.5, size * 0.5), 0, TAU); ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      // fade out nodes that were just removed
      if (this.dying.length) {
        ctx.globalCompositeOperation = 'lighter';
        for (let k = this.dying.length - 1; k >= 0; k--) {
          const p = this.dying[k];
          const t = clamp((tnow - p.death) / BIRTH, 0, 1);
          if (t >= 1) { this.dying.splice(k, 1); continue; }
          const x1 = p.x * cosY - p.z * sinY, z1 = p.x * sinY + p.z * cosY;
          const y1 = p.y * cosX - z1 * sinX, z2 = p.y * sinX + z1 * cosX;
          const zc = z2 + D, s = f / zc, sx = this.cx + x1 * s, sy = this.cy + y1 * s, dep = D / zc;
          const fade = 1 - t, size = p.base * dep * this.zoom * SIZE * (0.4 + 0.6 * fade);
          const gs = Math.max(6, size * 9);
          ctx.globalAlpha = 0.55 * fade;
          ctx.drawImage(sprite, sx - gs / 2, sy - gs / 2, gs, gs);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      // label only for the focused / hovered node — spaced mono HUD tag
      if (focus != null) {
        const p = P[focus];
        const label = (p.label || '').toUpperCase();
        const track = 3;                      // letter-spacing px
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 12.5px "Cascadia Code", "Cascadia Mono", "Segoe UI Mono", Consolas, ui-monospace, monospace';
        if ('letterSpacing' in ctx) ctx.letterSpacing = track + 'px';
        const lx = p.sx + track / 2;          // recentre for trailing track
        const ly = p.sy + (p.base * p.dep * this.zoom * SIZE) + 15;
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.82)'; ctx.strokeText(label, lx, ly);
        ctx.shadowColor = `hsl(${hue}, 100%, 60%)`; ctx.shadowBlur = 14;
        ctx.fillStyle = `hsl(${hue}, 100%, 90%)`; ctx.fillText(label, lx, ly);
        ctx.shadowBlur = 0;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }

      if (this.opts.onHeroChange) {
        const cur = focus != null ? P[focus] : null;
        this.opts.onHeroChange(cur ? { id: cur.id, label: cur.label, degree: cur.degree, hub: cur.hub, isCore: cur.isCore, isHub: cur.isHub } : null);
      }
    }
  }

  function d2(a, b) { const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return dx * dx + dy * dy + dz * dz; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function randDir() { const u = Math.random(), v = Math.random(); const th = TAU * u, ph = Math.acos(2 * v - 1); return { x: Math.sin(ph) * Math.cos(th), y: Math.sin(ph) * Math.sin(th), z: Math.cos(ph) }; }
  function fibSphere(n) { const pts = []; const ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i / Math.max(1, n - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = ga * i; pts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r }); } return pts; }

  window.Nebula = Nebula;
})();
