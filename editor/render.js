/* Velo render engine: draws one frame of the edit onto a canvas.
 * Pipeline: source -> layer (transform, color, blur, directional blur)
 *           -> rgb split -> glow -> accumulation (motion blur)
 *           -> overlays (vignette, grain, flash, dip, text) on output canvas. */
'use strict';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

// Smooth pseudo-random in [-1, 1], deterministic over time (used for shake).
function wobble(t, seed) {
  return (Math.sin(t * 13.1 + seed) * 0.5 + Math.sin(t * 27.7 + seed * 2.3) * 0.3 + Math.sin(t * 6.3 + seed * 4.1) * 0.2);
}

const FX_DEFAULTS = {
  look: 'none',
  brightness: 1, contrast: 1, saturate: 1, hue: 0, sepia: 0,
  blur: 0, motionBlur: 0, shake: 0, zoom: 1, kenBurns: 0,
  rgb: 0, glow: 0, vignette: 0, grain: 0,
  beatZoom: 0, beatShake: 0, beatFlash: 0, beatRgb: 0,
};

const LOOKS = {
  none:   { label: 'Original', brightness: 1, contrast: 1, saturate: 1, hue: 0, sepia: 0 },
  vivid:  { label: 'Vivid', brightness: 1.05, contrast: 1.2, saturate: 1.55, hue: 0, sepia: 0 },
  warm:   { label: 'Golden', brightness: 1.05, contrast: 1.08, saturate: 1.25, hue: -8, sepia: 0.28 },
  cool:   { label: 'Ice', brightness: 1.05, contrast: 1.1, saturate: 0.9, hue: 12, sepia: 0 },
  faded:  { label: 'Faded', brightness: 1.12, contrast: 0.8, saturate: 0.7, hue: 0, sepia: 0.1 },
  mono:   { label: 'Mono', brightness: 1, contrast: 1.2, saturate: 0, hue: 0, sepia: 0 },
  noir:   { label: 'Noir', brightness: 0.9, contrast: 1.7, saturate: 0, hue: 0, sepia: 0 },
  cyber:  { label: 'Neon', brightness: 1.05, contrast: 1.25, saturate: 1.6, hue: -35, sepia: 0 },
  dream:  { label: 'Dream', brightness: 1.15, contrast: 0.92, saturate: 1.25, hue: 8, sepia: 0.05 },
};

// Effect "packs" the user can apply in one click.
const FX_PRESETS = {
  clean:    { label: 'Clean', ico: '○', fx: {} },
  velocity: { label: 'Velocity', ico: '⇶', fx: { motionBlur: 0.55, beatZoom: 0.35, contrast: 1.15, saturate: 1.2 } },
  shake:    { label: 'Beat Shake', ico: '≋', fx: { beatShake: 0.8, beatZoom: 0.25, motionBlur: 0.3 } },
  glitch:   { label: 'Glitch', ico: '▚', fx: { rgb: 0.2, beatRgb: 0.9, beatShake: 0.5, contrast: 1.2 } },
  flash:    { label: 'Flash', ico: '✦', fx: { beatFlash: 0.7, beatZoom: 0.2 } },
  dreamy:   { label: 'Dreamy', ico: '☁', fx: { glow: 0.6, look: 'dream', vignette: 0.3, motionBlur: 0.25 } },
  retro:    { label: 'Retro', ico: '▦', fx: { look: 'faded', grain: 0.5, vignette: 0.5, rgb: 0.12 } },
  hype:     { label: 'Hype', ico: '⚡', fx: { look: 'vivid', beatZoom: 0.5, beatShake: 0.4, beatFlash: 0.35, motionBlur: 0.35 } },
  cinema:   { label: 'Cinema', ico: '◐', fx: { look: 'cool', vignette: 0.55, contrast: 1.2, kenBurns: 0.5 } },
};

const TRANSITIONS = {
  none:      { label: 'Cut', ico: '│' },
  zoomIn:    { label: 'Zoom In', ico: '⊕' },
  zoomOut:   { label: 'Zoom Out', ico: '⊖' },
  whipLeft:  { label: 'Whip ←', ico: '⇠' },
  whipRight: { label: 'Whip →', ico: '⇢' },
  whipUp:    { label: 'Whip ↑', ico: '⇡' },
  spin:      { label: 'Spin', ico: '↻' },
  flash:     { label: 'Flash', ico: '✦' },
  dip:       { label: 'Dip Black', ico: '●' },
  glitch:    { label: 'Glitch', ico: '▚' },
  blur:      { label: 'Blur', ico: '◌' },
  shakeZoom: { label: 'Impact', ico: '✸' },
};

/* Transition parameters for a given type. k: 0 (far from cut) -> 1 (at cut).
 * side: -1 = outgoing clip (before cut), +1 = incoming clip (after cut). */
function transitionParams(type, k, side, W, H, T) {
  const p = { scale: 1, tx: 0, ty: 0, rot: 0, blur: 0, dx: 0, dy: 0, flash: 0, dark: 0, rgb: 0, shake: 0, motion: 0 };
  if (!type || type === 'none' || k <= 0) return p;
  const e = easeInOut(k);
  switch (type) {
    case 'zoomIn':
      p.scale = 1 + e * 1.4; p.blur = e * 10; p.motion = e * 0.6; break;
    case 'zoomOut':
      p.scale = side < 0 ? 1 / (1 + e * 0.8) : 1 + e * 0.9; p.blur = e * 8; p.motion = e * 0.5; break;
    case 'whipLeft':
    case 'whipRight': {
      const dir = type === 'whipLeft' ? -1 : 1;
      p.tx = (side < 0 ? 1 : -1) * dir * e * W * 0.5;
      p.dx = dir * e * W * 0.12; p.motion = e * 0.5; break;
    }
    case 'whipUp':
      p.ty = (side < 0 ? -1 : 1) * e * H * 0.45; p.dy = -e * H * 0.1; p.motion = e * 0.5; break;
    case 'spin':
      p.rot = (side < 0 ? 1 : -1) * e * Math.PI * 0.6; p.scale = 1 + e * 0.6; p.blur = e * 6; p.motion = e * 0.6; break;
    case 'flash':
      p.flash = Math.pow(k, 2.2); p.scale = 1 + e * 0.08; break;
    case 'dip':
      p.dark = e; break;
    case 'glitch':
      p.rgb = e * 1.2; p.shake = e * 0.7;
      p.tx = (Math.floor(T * 30) % 3 - 1) * e * W * 0.04; break;
    case 'blur':
      p.blur = e * 28; p.scale = 1 + e * 0.1; break;
    case 'shakeZoom':
      p.scale = 1 + e * 0.35; p.shake = e * 1.1; p.flash = Math.pow(k, 4) * 0.6; p.motion = e * 0.4; break;
  }
  return p;
}

class Renderer {
  constructor(canvas) {
    this.out = canvas;
    this.octx = canvas.getContext('2d');
    this.layer = document.createElement('canvas');
    this.lctx = this.layer.getContext('2d');
    this.acc = document.createElement('canvas');
    this.actx = this.acc.getContext('2d');
    this.chan = [0, 1, 2].map(() => document.createElement('canvas'));
    this.small = document.createElement('canvas');
    this.noise = [];
    this.vigCache = null;
    this.prevKey = null;
  }

  resize(W, H) {
    if (this.W === W && this.H === H) return;
    this.W = W; this.H = H;
    for (const c of [this.out, this.layer, this.acc, ...this.chan]) { c.width = W; c.height = H; }
    this.small.width = Math.max(1, Math.round(W / 4));
    this.small.height = Math.max(1, Math.round(H / 4));
    this.noise = [0, 1, 2, 3].map(() => {
      const c = document.createElement('canvas');
      c.width = Math.round(W / 2); c.height = Math.round(H / 2);
      const x = c.getContext('2d'), img = x.createImageData(c.width, c.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      return c;
    });
    this.vigCache = null;
    this.prevKey = null;
  }

  /* o = { src, sw, sh, fit, mirror, fx, tr, env, clipU, T, key, texts, selText } */
  draw(o) {
    const { W, H } = this;
    const L = this.lctx;
    const fx = Object.assign({}, FX_DEFAULTS, o.fx || {});
    const tr = o.tr || transitionParams('none', 0, 1, W, H, 0);
    const env = o.env || 0;
    const sc = W / 720; // scale pixel-based params with resolution

    L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalAlpha = 1; L.globalCompositeOperation = 'source-over'; L.filter = 'none';
    L.fillStyle = '#000'; L.fillRect(0, 0, W, H);

    if (o.src && o.sw && o.sh) {
      const cover = Math.max(W / o.sw, H / o.sh);
      const contain = Math.min(W / o.sw, H / o.sh);
      const base = o.fit === 'contain' ? contain : cover;
      let scale = fx.zoom * tr.scale * (1 + fx.beatZoom * 0.22 * env) * (1 + fx.kenBurns * 0.18 * (o.clipU || 0));
      const shakeAmt = fx.shake * 0.5 + fx.beatShake * env + tr.shake;
      const sx = wobble(o.T, 1.7) * shakeAmt * W * 0.05;
      const sy = wobble(o.T, 5.3) * shakeAmt * H * 0.035;
      const srot = wobble(o.T, 9.1) * shakeAmt * 0.035;
      const mir = o.mirror ? -1 : 1;

      const drawSrc = (s, ox, oy, rot) => {
        L.save();
        L.translate(W / 2 + ox, H / 2 + oy);
        if (rot) L.rotate(rot);
        L.scale(s * mir, s);
        L.drawImage(o.src, -o.sw / 2, -o.sh / 2, o.sw, o.sh);
        L.restore();
      };

      // Blurred fill behind letterboxed / zoomed-out frames.
      if (o.fit === 'contain' || base * scale < cover * 0.999) {
        L.filter = `blur(${Math.round(24 * sc)}px) brightness(0.6)`;
        drawSrc(cover * 1.15, 0, 0, 0);
      }

      const blurPx = fx.blur + tr.blur;
      let f = `brightness(${fx.brightness}) contrast(${fx.contrast}) saturate(${fx.saturate})`;
      if (fx.hue) f += ` hue-rotate(${fx.hue}deg)`;
      if (fx.sepia) f += ` sepia(${fx.sepia})`;
      if (blurPx > 0.3) f += ` blur(${(blurPx * sc).toFixed(1)}px)`;
      L.filter = f;

      const total = base * scale;
      const tx = tr.tx + sx, ty = tr.ty + sy, rot = tr.rot + srot;
      // During whip pans, tile the frame so the move wraps instead of revealing black.
      const tileX = Math.abs(tr.tx) > 1 ? -Math.sign(tr.tx) * o.sw * total : 0;
      const tileY = Math.abs(tr.ty) > 1 ? -Math.sign(tr.ty) * o.sh * total : 0;
      const drawTiled = (ox, oy) => {
        drawSrc(total, ox, oy, rot);
        if (tileX || tileY) drawSrc(total, ox + tileX, oy + tileY, rot);
      };
      const dmag = Math.hypot(tr.dx, tr.dy);
      if (dmag > 2) {
        // Directional (whip) blur: average N offset copies.
        const N = 7;
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1) - 0.5;
          L.globalAlpha = 1 / (i + 1);
          drawTiled(tx + tr.dx * u, ty + tr.dy * u);
        }
        L.globalAlpha = 1;
      } else {
        drawTiled(tx, ty);
      }
      L.filter = 'none';

      // RGB split
      const rgb = fx.rgb * 0.5 + fx.beatRgb * env + tr.rgb;
      if (rgb > 0.01) {
        const off = rgb * W * 0.018;
        const cols = ['#f00', '#0f0', '#00f'];
        this.chan.forEach((c, i) => {
          const x = c.getContext('2d');
          x.globalCompositeOperation = 'source-over';
          x.drawImage(this.layer, 0, 0);
          x.globalCompositeOperation = 'multiply';
          x.fillStyle = cols[i]; x.fillRect(0, 0, W, H);
          x.globalCompositeOperation = 'source-over';
        });
        L.fillStyle = '#000'; L.fillRect(0, 0, W, H);
        L.globalCompositeOperation = 'lighter';
        L.drawImage(this.chan[0], -off, off * 0.3);
        L.drawImage(this.chan[1], 0, 0);
        L.drawImage(this.chan[2], off, -off * 0.3);
        L.globalCompositeOperation = 'source-over';
      }

      // Glow / bloom
      if (fx.glow > 0.01) {
        const s = this.small, sx2 = s.getContext('2d');
        sx2.filter = `blur(${Math.max(1, Math.round(s.width * 0.012))}px) brightness(1.35)`;
        sx2.clearRect(0, 0, s.width, s.height);
        sx2.drawImage(this.layer, 0, 0, s.width, s.height);
        sx2.filter = 'none';
        L.globalCompositeOperation = 'screen';
        L.globalAlpha = clamp(fx.glow, 0, 1) * 0.85;
        L.drawImage(s, 0, 0, W, H);
        L.globalAlpha = 1; L.globalCompositeOperation = 'source-over';
      }
    }

    // Motion blur via frame accumulation. Reset when we jump (seek / clip change while paused).
    const A = this.actx;
    const mb = clamp(fx.motionBlur + tr.motion, 0, 1);
    const continuous = o.continuous && this.prevKey === o.key;
    A.globalCompositeOperation = 'source-over';
    A.globalAlpha = (mb > 0.01 && continuous) ? 1 - mb * 0.82 : 1;
    A.drawImage(this.layer, 0, 0);
    A.globalAlpha = 1;
    this.prevKey = o.key;

    // Output + overlays
    const O = this.octx;
    O.setTransform(1, 0, 0, 1, 0, 0);
    O.globalAlpha = 1; O.globalCompositeOperation = 'source-over'; O.filter = 'none';
    O.drawImage(this.acc, 0, 0);

    if (fx.vignette > 0.01) {
      if (!this.vigCache || this.vigCache.a !== fx.vignette) {
        const g = O.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${clamp(fx.vignette, 0, 1) * 0.9})`);
        this.vigCache = { a: fx.vignette, g };
      }
      O.fillStyle = this.vigCache.g; O.fillRect(0, 0, W, H);
    }
    if (fx.grain > 0.01 && this.noise.length) {
      const n = this.noise[Math.floor(o.T * 24) % this.noise.length];
      O.globalCompositeOperation = 'overlay';
      O.globalAlpha = clamp(fx.grain, 0, 1) * 0.35;
      O.drawImage(n, 0, 0, W, H);
      O.globalAlpha = 1; O.globalCompositeOperation = 'source-over';
    }
    const flash = clamp(fx.beatFlash * env * 0.85 + tr.flash, 0, 1);
    if (flash > 0.005) { O.fillStyle = `rgba(255,255,255,${flash})`; O.fillRect(0, 0, W, H); }
    if (tr.dark > 0.005) { O.fillStyle = `rgba(0,0,0,${tr.dark})`; O.fillRect(0, 0, W, H); }

    if (o.texts) for (const t of o.texts) this.drawText(t, o.T, env, t.id === o.selText);
  }

  textBox(t) {
    const { W, H } = this;
    const size = t.size * H / 1000;
    const O = this.octx;
    O.font = `${t.weight || 800} ${size}px ${t.font || 'system-ui'}`;
    const lines = String(t.text || '').split('\n');
    const w = Math.max(10, ...lines.map(l => O.measureText(l).width));
    const h = lines.length * size * 1.15;
    return { x: t.x * W - w / 2, y: t.y * H - h / 2, w, h, size, lines };
  }

  drawText(t, T, env, selected) {
    const O = this.octx, { W, H } = this;
    const local = T - t.start, dur = t.end - t.start;
    const pin = clamp(local / 0.35, 0, 1), pout = clamp((t.end - T) / 0.3, 0, 1);
    let alpha = 1, scale = 1, dy = 0, chars = Infinity;
    switch (t.anim) {
      case 'fade': alpha = Math.min(pin, pout); break;
      case 'pop': scale = local < 0.35 ? Math.max(0.01, easeOutBack(pin)) : 1; alpha = Math.min(1, pin * 3) * pout; break;
      case 'slide': dy = (1 - easeInOut(pin)) * H * 0.06; alpha = Math.min(pin, pout); break;
      case 'type': chars = Math.floor(clamp(local / Math.max(0.3, dur * 0.6), 0, 1) * String(t.text).length); break;
      case 'beat': scale = 1 + env * 0.18; break;
    }
    const b = this.textBox(t);
    O.save();
    O.globalAlpha = alpha;
    O.translate(t.x * W, t.y * H + dy);
    O.scale(scale, scale);
    O.textAlign = 'center'; O.textBaseline = 'middle';
    O.lineJoin = 'round';
    let remaining = chars;
    b.lines.forEach((line, i) => {
      const y = (i - (b.lines.length - 1) / 2) * b.size * 1.15;
      let s = line;
      if (remaining !== Infinity) { s = line.slice(0, Math.max(0, remaining)); remaining -= line.length; }
      if (t.glow) { O.shadowColor = t.color; O.shadowBlur = b.size * 0.5; }
      if (t.strokeW > 0) {
        O.lineWidth = b.size * t.strokeW * 0.18; O.strokeStyle = t.stroke || '#000';
        O.strokeText(s, 0, y);
      }
      O.fillStyle = t.color || '#fff';
      O.fillText(s, 0, y);
      O.shadowBlur = 0;
    });
    O.restore();
    if (selected) {
      O.save();
      O.strokeStyle = 'rgba(139,92,246,.9)'; O.lineWidth = Math.max(1, W / 400);
      O.setLineDash([6, 4]);
      O.strokeRect(b.x - 8, b.y - 6 + dy, b.w + 16, b.h + 12);
      O.restore();
    }
  }

  placeholder(msg) {
    const O = this.octx, { W, H } = this;
    O.setTransform(1, 0, 0, 1, 0, 0);
    O.fillStyle = '#0d0d14'; O.fillRect(0, 0, W, H);
    O.fillStyle = '#5d5d78'; O.textAlign = 'center'; O.textBaseline = 'middle';
    O.font = `600 ${Math.round(W * 0.045)}px system-ui`;
    O.fillText(msg, W / 2, H / 2);
    this.prevKey = null;
  }
}

/* Procedural demo clip so the editor can be tried without any files. */
function makeDemoSource(variant) {
  const c = document.createElement('canvas');
  c.width = 720; c.height = 1280;
  const x = c.getContext('2d');
  const palettes = [
    ['#0f172a', '#7c3aed', '#22d3ee', '#f472b6'],
    ['#1c1917', '#f97316', '#facc15', '#ef4444'],
    ['#052e16', '#10b981', '#a3e635', '#38bdf8'],
    ['#1e1b4b', '#e11d48', '#fb7185', '#fde68a'],
  ];
  const pal = palettes[variant % palettes.length];
  return {
    canvas: c,
    render(s) {
      const W = c.width, H = c.height;
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // rotating light beams
      x.save(); x.translate(W / 2, H * 0.42); x.rotate(s * 0.6);
      for (let i = 0; i < 8; i++) {
        x.rotate(Math.PI / 4);
        x.fillStyle = `rgba(255,255,255,${0.04 + 0.03 * Math.sin(s * 3 + i)})`;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -60); x.lineTo(W, 60); x.fill();
      }
      x.restore();
      // orbiting balls
      for (let i = 0; i < 6; i++) {
        const a = s * (1.2 + i * 0.25) + i;
        const r = 150 + i * 35;
        x.fillStyle = pal[2 + (i % 2)];
        x.beginPath();
        x.arc(W / 2 + Math.cos(a) * r, H * 0.42 + Math.sin(a * 1.3) * r, 26 + 12 * Math.sin(s * 4 + i), 0, Math.PI * 2);
        x.fill();
      }
      // runner figure moving across
      const px = ((s * 160) % (W + 200)) - 100, py = H * 0.78;
      x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineCap = 'round';
      const leg = Math.sin(s * 12) * 0.7;
      x.beginPath(); x.arc(px, py - 150, 26, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(px, py - 120); x.lineTo(px, py - 40);
      x.lineTo(px + Math.sin(leg) * 60, py + 30); x.moveTo(px, py - 40); x.lineTo(px - Math.sin(leg) * 60, py + 30);
      x.moveTo(px, py - 100); x.lineTo(px + Math.sin(-leg) * 55, py - 50); x.moveTo(px, py - 100); x.lineTo(px - Math.sin(-leg) * 55, py - 50);
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '800 64px system-ui'; x.textAlign = 'center';
      x.fillText(`CLIP ${variant + 1}`, W / 2, H * 0.12);
      x.font = '500 30px system-ui';
      x.fillText(s.toFixed(2) + 's', W / 2, H * 0.12 + 50);
    },
  };
}
