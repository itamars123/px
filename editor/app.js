/* Velo app: project state, playback engine, timeline, inspector, beats, export. */
'use strict';

const $ = id => document.getElementById(id);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
const fmtTime = s => {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r.toFixed(2).padStart(5, '0')}`;
};
let uidCounter = 1;
const newId = p => `${p}${uidCounter++}_${Math.random().toString(36).slice(2, 6)}`;

/* ------------------------------------------------------------------ state */
const media = {};            // id -> { id, type, name, url, el, gen, duration, w, h, thumb, peaks, beats, gain }
let state = { aspect: '9:16', res: 720, fps: 30, clips: [], texts: [], music: null, beats: [] };
let sel = null;              // { kind: 'clip' | 'text' | 'music', id }
let tab = 'clip';
let T = 0, playing = false, lastTs = 0, exporting = null;
let pps = 80;                // timeline pixels per second
const X0 = 12;               // timeline left padding
let timelineDirty = true, inspectorDirty = true;

const canvas = $('preview');
const renderer = new Renderer(canvas);

const SPEED_PRESETS = {
  montage: { label: 'Montage', pts: [[0, 1], [0.3, 0.25], [0.55, 4], [0.75, 0.25], [1, 1]] },
  velocity: { label: 'Velocity', pts: [[0, 3], [0.35, 3], [0.45, 0.3], [0.7, 0.3], [0.8, 3], [1, 3]] },
  hero: { label: 'Hero', pts: [[0, 1], [0.4, 1], [0.5, 0.15], [0.8, 0.15], [1, 1]] },
  bullet: { label: 'Bullet', pts: [[0, 1.5], [0.45, 0.1], [0.6, 0.1], [1, 2]] },
  flashIn: { label: 'Flash In', pts: [[0, 5], [0.3, 0.5], [1, 1]] },
  flashOut: { label: 'Flash Out', pts: [[0, 1], [0.7, 0.5], [1, 5]] },
  jump: { label: 'Jump Cut', pts: [[0, 1], [0.46, 1], [0.5, 6], [0.6, 6], [0.64, 1], [1, 1]] },
  pulse: { label: 'Pulse', pts: [[0, 0.4], [0.25, 3], [0.5, 0.4], [0.75, 3], [1, 0.4]] },
};

const TEXT_STYLES = {
  bold: { label: 'Bold', s: { font: 'system-ui', weight: 900, color: '#ffffff', stroke: '#000000', strokeW: 0.6, glow: false, anim: 'pop', size: 80 } },
  neon: { label: 'Neon', s: { font: 'system-ui', weight: 800, color: '#22d3ee', stroke: '#000000', strokeW: 0, glow: true, anim: 'beat', size: 84 } },
  title: { label: 'Title', s: { font: 'Impact, "Arial Black", sans-serif', weight: 400, color: '#facc15', stroke: '#000000', strokeW: 0.4, glow: false, anim: 'slide', size: 120 } },
  sub: { label: 'Subtitle', s: { font: 'system-ui', weight: 700, color: '#ffffff', stroke: '#000000', strokeW: 0.45, glow: false, anim: 'fade', size: 46, y: 0.82 } },
  type: { label: 'Typewriter', s: { font: 'ui-monospace, Menlo, Consolas, monospace', weight: 700, color: '#ffffff', stroke: '#000000', strokeW: 0.3, glow: false, anim: 'type', size: 56 } },
  script: { label: 'Script', s: { font: '"Brush Script MT", "Segoe Script", cursive', weight: 400, color: '#fb7185', stroke: '#000000', strokeW: 0, glow: true, anim: 'fade', size: 110 } },
};
const FONTS = [
  ['system-ui', 'Sans'], ['Georgia, serif', 'Serif'], ['Impact, "Arial Black", sans-serif', 'Impact'],
  ['ui-monospace, Menlo, Consolas, monospace', 'Mono'], ['"Brush Script MT", "Segoe Script", cursive', 'Script'],
];

/* ------------------------------------------------------------------ clip math */
const isStill = c => media[c.mediaId] && media[c.mediaId].type === 'image';
const rampPts = c => c.ramp || [{ u: 0, v: c.speed }, { u: 1, v: c.speed }];
function rampInt(pts, u) {         // integral of piecewise-linear speed from 0 to u
  let a = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    if (u <= p.u) break;
    const e = Math.min(u, q.u);
    const ve = p.v + (q.v - p.v) * ((e - p.u) / ((q.u - p.u) || 1));
    a += (e - p.u) * (p.v + ve) / 2;
  }
  return a;
}
function rampAt(pts, u) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    if (u <= q.u) return p.v + (q.v - p.v) * clamp((u - p.u) / ((q.u - p.u) || 1), 0, 1);
  }
  return pts[pts.length - 1].v;
}
const rampAvg = c => rampInt(rampPts(c), 1);
const clipDur = c => isStill(c) ? (c.out - c.in) : Math.max(0.05, (c.out - c.in) / rampAvg(c));
function srcTime(c, local) {
  if (isStill(c)) return local;
  const pts = rampPts(c), d = clipDur(c);
  const u = clamp(local / d, 0, 1);
  return c.in + (c.out - c.in) * rampInt(pts, u) / rampInt(pts, 1);
}
const speedAt = (c, local) => isStill(c) ? 1 : rampAt(rampPts(c), clamp(local / clipDur(c), 0, 1));

function layout() {
  let acc = 0;
  return state.clips.map(c => { const d = clipDur(c); const r = { c, start: acc, dur: d }; acc += d; return r; });
}
const totalDur = () => state.clips.reduce((a, c) => a + clipDur(c), 0);
function indexAt(items, t) {
  if (!items.length) return -1;
  for (let i = 0; i < items.length; i++) if (t < items[i].start + items[i].dur) return i;
  return items.length - 1;
}
const musicOffset = () => state.music ? state.music.offset : 0;
const timelineBeats = () => state.beats.map(b => b + musicOffset()).sort((a, b) => a - b);
function beatEnvelope(t, beats) {
  let lo = 0, hi = beats.length - 1, best = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (beats[m] <= t) { best = m; lo = m + 1; } else hi = m - 1; }
  if (best < 0) return 0;
  const dt = t - beats[best];
  return dt < 1.2 ? Math.exp(-dt * 7) : 0;
}

function dims(short) {
  const [a, b] = state.aspect.split(':').map(Number);
  if (a <= b) return [short, Math.round(short * b / a / 2) * 2];
  return [Math.round(short * a / b / 2) * 2, short];
}
const applyPreviewSize = () => { const [W, H] = dims(540); renderer.resize(W, H); };

/* ------------------------------------------------------------------ history */
const hist = { stack: [], idx: -1, timer: null };
function pushHist() {
  hist.timer = null;
  const s = JSON.stringify(state);
  if (hist.stack[hist.idx] === s) return;
  hist.stack = hist.stack.slice(0, hist.idx + 1);
  hist.stack.push(s);
  if (hist.stack.length > 150) hist.stack.shift();
  hist.idx = hist.stack.length - 1;
  updateUndoButtons();
}
function commit() { clearTimeout(hist.timer); hist.timer = setTimeout(pushHist, 300); }
function flushHist() { if (hist.timer) { clearTimeout(hist.timer); pushHist(); } }
function undo() { flushHist(); if (hist.idx <= 0) return; hist.idx--; restoreHist(); }
function redo() { flushHist(); if (hist.idx >= hist.stack.length - 1) return; hist.idx++; restoreHist(); }
function restoreHist() {
  state = JSON.parse(hist.stack[hist.idx]);
  if (sel && !findSel()) sel = null;
  syncProjectControls(); applyPreviewSize();
  T = clamp(T, 0, totalDur());
  refresh();
  updateUndoButtons();
}
function updateUndoButtons() {
  $('undoBtn').disabled = hist.idx <= 0;
  $('redoBtn').disabled = hist.idx >= hist.stack.length - 1;
}

function refresh() { timelineDirty = true; inspectorDirty = true; }
function edited() { timelineDirty = true; commit(); }
function findSel() {
  if (!sel) return null;
  if (sel.kind === 'clip') return state.clips.find(c => c.id === sel.id) || null;
  if (sel.kind === 'text') return state.texts.find(t => t.id === sel.id) || null;
  if (sel.kind === 'music') return state.music;
  return null;
}
const selClip = () => (sel && sel.kind === 'clip') ? findSel() : null;
const selText = () => (sel && sel.kind === 'text') ? findSel() : null;
function select(kind, id, toTab) {
  sel = kind ? { kind, id } : null;
  if (toTab) tab = toTab;
  else if (kind === 'text') tab = 'text';
  else if (kind === 'music') tab = 'music';
  else if (kind === 'clip' && (tab === 'text' || tab === 'music')) tab = 'clip';
  refresh();
}

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}

/* ------------------------------------------------------------------ audio graph */
let ac = null, exportDest = null;
function ensureAudio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      exportDest = ac.createMediaStreamDestination();
      Object.values(media).forEach(attachAudio);
    } catch (e) { console.warn('Audio graph unavailable', e); }
  }
  if (ac && ac.state === 'suspended') ac.resume();
}
function attachAudio(m) {
  if (!ac || m.gain || !(m.type === 'video' || m.type === 'audio')) return;
  try {
    const src = ac.createMediaElementSource(m.el);
    m.gain = ac.createGain();
    src.connect(m.gain); m.gain.connect(ac.destination); m.gain.connect(exportDest);
  } catch (e) { console.warn('attachAudio failed', e); }
}
function setVol(m, v) {
  if (m.gain) m.gain.gain.value = v;
  else m.el.volume = clamp(v, 0, 1);
}

/* ------------------------------------------------------------------ media import */
const once = (el, ev, ms = 8000) => new Promise((res, rej) => {
  const t = setTimeout(() => { el.removeEventListener(ev, ok); res(false); }, ms);
  const ok = () => { clearTimeout(t); el.removeEventListener('error', bad); res(true); };
  const bad = () => { clearTimeout(t); rej(new Error('Could not load media')); };
  el.addEventListener(ev, ok, { once: true });
  el.addEventListener('error', bad, { once: true });
});
function thumbFrom(src, w, hgt) {
  const c = document.createElement('canvas');
  c.height = 90; c.width = Math.max(1, Math.round(90 * w / hgt));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

async function importFile(file) {
  const url = URL.createObjectURL(file);
  const id = newId('m');
  const name = file.name.replace(/\.[^.]+$/, '');
  let m;
  try {
    if (file.type.startsWith('video/')) {
      const el = document.createElement('video');
      el.preload = 'auto'; el.playsInline = true; el.src = url;
      await once(el, 'loadeddata');
      if (!isFinite(el.duration)) { el.currentTime = 1e9; await once(el, 'durationchange', 3000); }
      m = { id, type: 'video', name, url, el, duration: el.duration, w: el.videoWidth, h: el.videoHeight };
      el.currentTime = Math.min(0.5, el.duration * 0.2); await once(el, 'seeked', 3000);
      m.thumb = thumbFrom(el, m.w, m.h);
      el.currentTime = 0;
    } else if (file.type.startsWith('image/')) {
      const el = new Image(); el.src = url; await el.decode();
      m = { id, type: 'image', name, url, el, duration: Infinity, w: el.naturalWidth, h: el.naturalHeight };
      m.thumb = thumbFrom(el, m.w, m.h);
    } else if (file.type.startsWith('audio/')) {
      const el = new Audio(); el.preload = 'auto'; el.src = url;
      await once(el, 'loadedmetadata');
      m = { id, type: 'audio', name, url, el, duration: el.duration };
      try {
        const buf = await file.arrayBuffer();
        const octx = new OfflineAudioContext(1, 1, 44100);
        const audio = await octx.decodeAudioData(buf);
        m.peaks = computePeaks(audio, 1600);
        m.beats = detectBeats(audio);
      } catch (e) { console.warn('Audio analysis failed', e); }
    } else {
      toast(`Unsupported file: ${file.name}`); return null;
    }
  } catch (e) {
    toast(`Couldn't load ${file.name}`); console.error(e); return null;
  }
  media[id] = m;
  attachAudio(m);
  renderMediaList();
  return m;
}

async function importFiles(files) {
  const list = [...files];
  for (const f of list) {
    const m = await importFile(f);
    if (!m) continue;
    if (m.type === 'audio') setMusic(m.id);
    else addClip(m.id, false);
  }
  if (list.length) toast(`Imported ${list.length} file${list.length > 1 ? 's' : ''}`);
}

function addDemoClips() {
  const base = Object.values(media).filter(m => m.type === 'demo').length;
  for (let i = 0; i < 3; i++) {
    const v = base + i, gen = makeDemoSource(v);
    gen.render(1.2);
    const id = newId('m');
    media[id] = { id, type: 'demo', name: `Demo ${v + 1}`, gen, duration: 6, w: 720, h: 1280, thumb: thumbFrom(gen.canvas, 720, 1280) };
    addClip(id, false);
  }
  renderMediaList();
  toast('Added 3 demo clips');
}

function addClip(mediaId, announce = true) {
  const m = media[mediaId];
  if (!m) return;
  if (m.type === 'audio') { setMusic(mediaId); return; }
  const c = {
    id: newId('c'), mediaId, in: 0, out: m.type === 'image' ? 3 : m.duration,
    speed: 1, ramp: null, fx: {}, trans: { type: 'none', dur: 0.4 },
    fit: 'cover', mirror: false, volume: 1,
  };
  state.clips.push(c);
  select('clip', c.id);
  edited();
  if (announce) toast(`Added ${m.name}`);
}

function setMusic(mediaId) {
  const m = media[mediaId];
  if (state.music) { const old = media[state.music.mediaId]; if (old) old.el.pause(); }
  state.music = { mediaId, offset: 0, volume: 0.9 };
  if (m.beats && m.beats.length) state.beats = m.beats.slice();
  select('music', mediaId, 'music');
  edited();
  toast(m.beats && m.beats.length ? `Music added · ${m.beats.length} beats detected` : 'Music added');
}

function removeMedia(id) {
  const m = media[id];
  if (!m) return;
  state.clips = state.clips.filter(c => c.mediaId !== id);
  if (state.music && state.music.mediaId === id) { m.el.pause(); state.music = null; }
  if (m.el && m.el.pause) m.el.pause();
  delete media[id];
  if (sel && !findSel()) sel = null;
  renderMediaList(); edited(); refresh();
}

/* ------------------------------------------------------------------ audio analysis */
function computePeaks(buf, n) {
  const d = buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / n)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let mx = 0;
    for (let j = i * step, e = Math.min(d.length, j + step); j < e; j += 4) { const v = Math.abs(d[j]); if (v > mx) mx = v; }
    out[i] = mx;
  }
  return Array.from(out);
}

function detectBeats(buf) {
  const sr = buf.sampleRate, d0 = buf.getChannelData(0);
  const d1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : d0;
  const hop = 512, n = Math.floor(d0.length / hop);
  if (n < 8) return [];
  const low = new Float32Array(n), full = new Float32Array(n);
  const a = Math.exp(-2 * Math.PI * 160 / sr);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    let el = 0, ef = 0;
    for (let j = i * hop, e = j + hop; j < e; j++) {
      const s = (d0[j] + d1[j]) * 0.5;
      lp = a * lp + (1 - a) * s;
      el += lp * lp; ef += s * s;
    }
    low[i] = Math.sqrt(el / hop); full[i] = Math.sqrt(ef / hop);
  }
  const flux = new Float32Array(n);
  let ml = 0, mf = 0;
  const fl = new Float32Array(n), ff = new Float32Array(n);
  for (let i = 1; i < n; i++) { fl[i] = Math.max(0, low[i] - low[i - 1]); ff[i] = Math.max(0, full[i] - full[i - 1]); ml += fl[i]; mf += ff[i]; }
  ml = ml / n || 1; mf = mf / n || 1;
  for (let i = 0; i < n; i++) flux[i] = 2 * fl[i] / ml + ff[i] / mf;
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + flux[i];
  const w = Math.round(0.6 * sr / hop), minGap = 0.27;
  const beats = [];
  let last = -1;
  for (let i = 1; i < n - 1; i++) {
    const a0 = Math.max(0, i - w), b0 = Math.min(n, i + w);
    const avg = (pre[b0] - pre[a0]) / (b0 - a0);
    const f = flux[i];
    if (f > avg * 1.6 && f > 1.2 && f >= flux[i - 1] && f >= flux[i + 1]) {
      const t = i * hop / sr;
      if (t - last >= minGap) { beats.push(+t.toFixed(3)); last = t; }
    }
  }
  return beats;
}

/* ------------------------------------------------------------------ editing ops */
function splitAtPlayhead() {
  const items = layout(), i = indexAt(items, T);
  if (i < 0) return;
  const it = items[i], c = it.c, local = T - it.start;
  if (local < 0.05 || it.dur - local < 0.05) { toast('Move the playhead inside a clip to split'); return; }
  const a = JSON.parse(JSON.stringify(c)), b = JSON.parse(JSON.stringify(c));
  a.id = newId('c'); b.id = newId('c');
  b.trans = { type: 'none', dur: c.trans.dur };
  if (isStill(c)) { a.out = local; b.in = 0; b.out = it.dur - local; }
  else {
    const s = srcTime(c, local), u = local / it.dur;
    a.out = s; b.in = s;
    if (c.ramp) {
      const pts = c.ramp, vu = rampAt(pts, u);
      const left = pts.filter(p => p.u < u).map(p => ({ u: p.u / u, v: p.v }));
      left.push({ u: 1, v: vu });
      const right = [{ u: 0, v: vu }, ...pts.filter(p => p.u > u).map(p => ({ u: (p.u - u) / (1 - u), v: p.v }))];
      a.ramp = left; b.ramp = right;
    }
  }
  state.clips.splice(i, 1, a, b);
  select('clip', b.id);
  edited();
}

function duplicateSel() {
  const c = selClip(), t = selText();
  if (c) {
    const d = JSON.parse(JSON.stringify(c)); d.id = newId('c');
    state.clips.splice(state.clips.indexOf(c) + 1, 0, d);
    select('clip', d.id); edited();
  } else if (t) {
    const d = JSON.parse(JSON.stringify(t)); d.id = newId('t');
    const len = t.end - t.start; d.start = t.end; d.end = t.end + len;
    state.texts.push(d); select('text', d.id); edited();
  }
}

function deleteSel() {
  if (!sel) return;
  if (sel.kind === 'clip') state.clips = state.clips.filter(c => c.id !== sel.id);
  else if (sel.kind === 'text') state.texts = state.texts.filter(t => t.id !== sel.id);
  else if (sel.kind === 'music' && state.music) { media[state.music.mediaId].el.pause(); state.music = null; }
  sel = null; T = clamp(T, 0, totalDur());
  refresh(); edited();
}

function addText(styleKey = 'bold') {
  const total = totalDur();
  const start = clamp(T, 0, Math.max(0, total - 0.5));
  const t = {
    id: newId('t'), text: 'YOUR TEXT', start, end: Math.min(start + 2, Math.max(start + 2, total)),
    x: 0.5, y: 0.5, size: 80, color: '#ffffff', stroke: '#000000', strokeW: 0.6,
    font: 'system-ui', weight: 900, anim: 'pop', glow: false,
  };
  Object.assign(t, TEXT_STYLES[styleKey].s);
  state.texts.push(t);
  select('text', t.id, 'text');
  edited();
}

function tapBeat() {
  const b = +(T - musicOffset()).toFixed(3);
  state.beats.push(b);
  state.beats.sort((a, c) => a - c);
  edited(); inspectorDirty = true;
  toast(`Beat marked at ${fmtTime(T)}`);
}

/* Fit each clip between beat markers (every Nth beat). */
function syncCutsToBeats(every) {
  const beats = timelineBeats().filter((b, i) => i % every === 0 && b > 0);
  if (!beats.length) { toast('No beats yet — add music or tap beats with B'); return; }
  let acc = 0;
  for (const c of state.clips) {
    const minLen = 0.15;
    const candidates = beats.filter(b => b > acc + minLen);
    if (!candidates.length) break;
    let target = candidates[0] - acc;
    const m = media[c.mediaId];
    if (!isStill(c)) {
      const avg = rampAvg(c);
      const maxDur = (m.duration - c.in) / avg;
      if (target > maxDur) {
        const fit = candidates.filter(b => b - acc <= maxDur);
        target = fit.length ? fit[fit.length - 1] - acc : maxDur;
      }
      c.out = Math.min(m.duration, c.in + target * avg);
    } else {
      c.out = c.in + target;
    }
    acc += clipDur(c);
  }
  edited(); refresh();
  toast('Cuts synced to the beat');
}

/* ------------------------------------------------------------------ playback */
function play() {
  if (!state.clips.length) { toast('Add some clips first'); return; }
  ensureAudio();
  if (T >= totalDur() - 0.01) T = 0;
  playing = true; lastTs = performance.now();
  $('playBtn').textContent = '❚❚';
}
function pause() {
  playing = false;
  $('playBtn').textContent = '▶';
  Object.values(media).forEach(m => { if (m.el && m.el.pause && !m.el.paused) m.el.pause(); });
}
const togglePlay = () => playing ? pause() : play();

function syncMedia() {
  const items = layout();
  const i = indexAt(items, T);
  const cur = i >= 0 ? items[i] : null;
  const curM = cur ? media[cur.c.mediaId] : null;
  const next = i >= 0 ? items[i + 1] : null;
  const nextM = next ? media[next.c.mediaId] : null;

  for (const m of Object.values(media)) {
    if (m.type !== 'video' || m === curM) continue;
    if (!m.el.paused) m.el.pause();
    // Pre-roll the next clip's video so the cut doesn't stall.
    if (m === nextM && cur && cur.start + cur.dur - T < 1.2 && !m.el.seeking && Math.abs(m.el.currentTime - next.c.in) > 0.05) {
      m.el.currentTime = next.c.in;
    }
  }

  if (cur && curM && curM.type === 'video') {
    const el = curM.el, local = T - cur.start, s = srcTime(cur.c, local);
    setVol(curM, cur.c.volume);
    if (playing) {
      el.playbackRate = clamp(speedAt(cur.c, local), 0.0625, 16);
      if (el.paused) el.play().catch(() => {});
      if (!el.seeking && Math.abs(el.currentTime - s) > 0.3) el.currentTime = s;
    } else {
      if (!el.paused) el.pause();
      if (!el.seeking && Math.abs(el.currentTime - s) > 0.02) el.currentTime = s;
    }
  }

  if (state.music && media[state.music.mediaId]) {
    const m = media[state.music.mediaId], el = m.el, mt = T - state.music.offset;
    setVol(m, state.music.volume);
    if (playing && mt >= 0 && mt < m.duration) {
      if (el.paused) { el.currentTime = mt; el.play().catch(() => {}); }
      else if (Math.abs(el.currentTime - mt) > 0.2) el.currentTime = mt;
    } else if (!el.paused) el.pause();
    if (!playing && !el.seeking && mt >= 0 && mt < m.duration && Math.abs(el.currentTime - mt) > 0.05) el.currentTime = mt;
  }
}

function renderFrame() {
  const items = layout();
  const i = indexAt(items, T);
  if (i < 0) { renderer.placeholder('Import clips or try the demo'); return; }
  const it = items[i], c = it.c, m = media[c.mediaId];
  if (!m) return;
  const local = clamp(T - it.start, 0, it.dur);
  const { W, H } = renderer;

  let tr = null;
  if (i > 0 && c.trans && c.trans.type !== 'none') {
    const half = Math.min(c.trans.dur, items[i - 1].dur, it.dur) / 2;
    if (local < half) tr = transitionParams(c.trans.type, 1 - local / half, 1, W, H, T);
  }
  const nx = items[i + 1];
  if (!tr && nx && nx.c.trans && nx.c.trans.type !== 'none') {
    const half = Math.min(nx.c.trans.dur, it.dur, nx.dur) / 2;
    const rem = it.dur - local;
    if (rem < half) tr = transitionParams(nx.c.trans.type, 1 - rem / half, -1, W, H, T);
  }

  let src = null, sw = 0, sh = 0;
  if (m.type === 'video') {
    if (m.el.readyState < 2) return;          // keep last frame while the video catches up
    src = m.el; sw = m.el.videoWidth; sh = m.el.videoHeight;
  } else if (m.type === 'image') {
    src = m.el; sw = m.w; sh = m.h;
  } else if (m.type === 'demo') {
    m.gen.render(srcTime(c, local)); src = m.gen.canvas; sw = m.w; sh = m.h;
  }

  const texts = state.texts.filter(t => T >= t.start && T < t.end);
  const st = selText();
  renderer.draw({
    src, sw, sh, fit: c.fit, mirror: c.mirror, fx: c.fx, tr,
    env: beatEnvelope(T, timelineBeats()), clipU: local / it.dur, T,
    key: c.id, continuous: playing, texts, selText: (st && !exporting) ? st.id : null,
  });
}

function loop(ts) {
  if (playing) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    T += dt;
    const total = totalDur();
    if (T >= total) {
      T = total;
      if (exporting) finishExport(); else pause();
    }
  }
  lastTs = ts;
  try {
    syncMedia();
    renderFrame();
  } catch (e) { console.error(e); }
  if (timelineDirty) { timelineDirty = false; renderTimeline(); }
  if (inspectorDirty) { inspectorDirty = false; renderInspector(); }
  updatePlayheadUI();
  if (tab === 'speed' && curveCtx.canvas && curveCtx.canvas.isConnected) drawCurve();
  if (exporting) {
    const p = clamp(T / Math.max(0.01, totalDur()), 0, 1);
    $('exportBar').style.width = (p * 100).toFixed(1) + '%';
  }
  requestAnimationFrame(loop);
}

function updatePlayheadUI() {
  const total = totalDur();
  $('timecode').textContent = `${fmtTime(T)} / ${fmtTime(total)}`;
  const x = X0 + T * pps;
  $('playhead').style.left = x + 'px';
  if (playing) {
    const sc = $('tlScroll');
    if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft) sc.scrollLeft = x - 80;
  }
}

/* ------------------------------------------------------------------ media list UI */
function renderMediaList() {
  const list = $('mediaList');
  list.innerHTML = '';
  for (const m of Object.values(media)) {
    const card = h('div', { class: 'media-card', title: m.type === 'audio' ? 'Use as music' : 'Add to timeline' },
      m.thumb ? h('img', { src: m.thumb, alt: '' }) : h('div', { class: 'audio-ico' }, '♪'),
      isFinite(m.duration) ? h('span', { class: 'dur' }, m.duration.toFixed(1) + 's') : h('span', { class: 'dur' }, 'IMG'),
      h('div', { class: 'meta' }, m.name));
    card.onclick = () => addClip(m.id);
    card.oncontextmenu = e => { e.preventDefault(); if (confirm(`Remove "${m.name}" from the project?`)) removeMedia(m.id); };
    list.append(card);
  }
}

/* ------------------------------------------------------------------ timeline UI */
function renderTimeline() {
  const items = layout(), total = totalDur();
  const scroll = $('tlScroll'), inner = $('tlInner');
  const musicEnd = state.music ? state.music.offset + media[state.music.mediaId].duration : 0;
  const textEnd = state.texts.reduce((a, t) => Math.max(a, t.end), 0);
  const span = Math.max(total, textEnd, Math.min(musicEnd, total + 30)) + 4;
  inner.style.width = Math.max(scroll.clientWidth, X0 + span * pps + 40) + 'px';

  // ruler
  const ruler = $('tlRuler'); ruler.innerHTML = '';
  const step = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60].find(s => s * pps >= 60) || 60;
  for (let t = 0; t <= span; t += step) ruler.append(h('div', { class: 'tick', style: `left:${t * pps}px` }, step < 1 ? t.toFixed(2) + 's' : fmtTime(t).replace(/\.00$/, '')));

  // video track
  const vt = $('videoTrack'); vt.innerHTML = '';
  items.forEach((it, i) => {
    const c = it.c, m = media[c.mediaId];
    const fxOn = Object.keys(c.fx || {}).some(k => c.fx[k] !== FX_DEFAULTS[k]);
    const speedLbl = isStill(c) ? '' : (c.ramp ? '〰 curve' : (Math.abs(c.speed - 1) > 0.01 ? c.speed.toFixed(2).replace(/\.?0+$/, '') + 'x' : ''));
    const el = h('div', {
      class: 'tl-item tl-clip' + (sel && sel.kind === 'clip' && sel.id === c.id ? ' selected' : ''),
      style: `left:${it.start * pps}px;width:${Math.max(4, it.dur * pps)}px;${m && m.thumb ? `background-image:url(${m.thumb})` : ''}`,
      'data-kind': 'clip', 'data-id': c.id,
    },
    speedLbl ? h('span', { class: 'badge' }, speedLbl) : null,
    fxOn ? h('span', { class: 'fxdot' }, '✦') : null,
    h('span', { class: 'lbl' }, `${m ? m.name : '?'} · ${it.dur.toFixed(1)}s`),
    h('div', { class: 'handle l', 'data-handle': 'l' }), h('div', { class: 'handle r', 'data-handle': 'r' }));
    vt.append(el);
    if (i > 0) {
      const has = c.trans && c.trans.type !== 'none';
      const mk = h('div', { class: 'trans-mark', 'data-trans': c.id, title: has ? TRANSITIONS[c.trans.type].label : 'Add transition', style: `left:${it.start * pps}px;${has ? '' : 'background:#3a3a4c'}` });
      vt.append(mk);
    }
  });

  // text track
  const tt = $('textTrack'); tt.innerHTML = '';
  for (const t of state.texts) {
    tt.append(h('div', {
      class: 'tl-item tl-text' + (sel && sel.kind === 'text' && sel.id === t.id ? ' selected' : ''),
      style: `left:${t.start * pps}px;width:${Math.max(4, (t.end - t.start) * pps)}px`,
      'data-kind': 'text', 'data-id': t.id,
    }, h('span', { class: 'lbl' }, 'T ' + String(t.text).split('\n')[0]),
    h('div', { class: 'handle l', 'data-handle': 'l' }), h('div', { class: 'handle r', 'data-handle': 'r' })));
  }

  // music track
  const mt = $('musicTrack'); mt.innerHTML = '';
  if (state.music) {
    const m = media[state.music.mediaId];
    const w = Math.max(4, m.duration * pps);
    const block = h('div', {
      class: 'tl-item tl-music' + (sel && sel.kind === 'music' ? ' selected' : ''),
      style: `left:${state.music.offset * pps}px;width:${w}px`, 'data-kind': 'music', 'data-id': m.id,
    });
    if (m.peaks) {
      const cv = document.createElement('canvas');
      const cw = Math.min(8000, Math.round(w)); cv.width = cw; cv.height = 40;
      const x = cv.getContext('2d'); x.fillStyle = 'rgba(167, 243, 208, .55)';
      for (let px = 0; px < cw; px++) {
        const v = m.peaks[Math.floor(px / cw * m.peaks.length)] || 0;
        const hh = Math.max(1, v * 36); x.fillRect(px, 20 - hh / 2, 1, hh);
      }
      block.append(cv);
    }
    block.append(h('span', { class: 'lbl' }, '♪ ' + m.name));
    mt.append(block);
  } else {
    mt.append(h('div', { class: 'hint', style: 'padding:10px 4px;margin:0' }, '♪ No music — import an audio file to add a soundtrack'));
  }

  // beats
  const bl = $('tlBeats'); bl.innerHTML = '';
  for (const b of timelineBeats()) bl.append(h('div', { class: 'beat', style: `left:${X0 + b * pps}px` }));
}

const timeAtX = clientX => (clientX - $('tlInner').getBoundingClientRect().left - X0) / pps;

function initTimelineInput() {
  const inner = $('tlInner');
  inner.addEventListener('pointerdown', e => {
    if (exporting || e.button > 0) return;
    const transEl = e.target.closest('[data-trans]');
    if (transEl) { select('clip', transEl.dataset.trans, 'trans'); return; }
    const item = e.target.closest('.tl-item');
    const handle = e.target.closest('[data-handle]');
    const t0 = timeAtX(e.clientX);
    if (!item) {
      // seek / scrub
      T = clamp(t0, 0, totalDur());
      const mv = ev => { T = clamp(timeAtX(ev.clientX), 0, totalDur()); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      return;
    }
    const kind = item.dataset.kind, id = item.dataset.id;
    select(kind, kind === 'music' ? id : id);
    timelineDirty = false; renderTimeline(); // re-render so selection shows; grab fresh element
    const el = [...inner.querySelectorAll('.tl-item')].find(n => n.dataset.id === id && n.dataset.kind === kind);
    const obj = findSel();
    if (!obj) return;
    const snap = JSON.parse(JSON.stringify(obj));
    let moved = false;
    const side = handle ? handle.dataset.handle : null;

    const mv = ev => {
      const dt = timeAtX(ev.clientX) - t0;
      if (!moved && Math.abs(ev.clientX - e.clientX) < 4) return;
      moved = true;
      if (kind === 'clip') {
        const c = obj;
        if (side) {
          if (isStill(c)) {
            c.out = clamp(snap.out + (side === 'r' ? dt : -dt), 0.2, 120);
          } else {
            const avg = rampAvg(c), m = media[c.mediaId];
            if (side === 'l') c.in = clamp(snap.in + dt * avg, 0, c.out - 0.1);
            else c.out = clamp(snap.out + dt * avg, c.in + 0.1, m.duration);
          }
          renderTimeline();
          const items = layout(), it = items.find(x => x.c === c);
          if (it) T = side === 'l' ? it.start : it.start + it.dur - 0.001;
        } else if (el) {
          el.classList.add('dragging');
          el.style.transform = `translateX(${ev.clientX - e.clientX}px)`;
        }
      } else if (kind === 'text') {
        const t = obj;
        if (side === 'l') t.start = clamp(snap.start + dt, 0, t.end - 0.2);
        else if (side === 'r') t.end = Math.max(t.start + 0.2, snap.end + dt);
        else { const len = snap.end - snap.start; t.start = Math.max(0, snap.start + dt); t.end = t.start + len; }
        renderTimeline();
      } else if (kind === 'music') {
        state.music.offset = +(snap.offset + dt).toFixed(3);
        renderTimeline();
      }
    };
    const up = ev => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
      if (!moved) {
        if (kind === 'clip' || kind === 'text') {
          // plain click: also seek inside the clicked item
          T = clamp(timeAtX(ev.clientX), 0, totalDur());
        }
        return;
      }
      if (kind === 'clip' && !side) {
        const t = timeAtX(ev.clientX);
        const others = layout().filter(x => x.c !== obj);
        const idx = others.filter(x => x.start + x.dur / 2 < t).length;
        state.clips = others.map(x => x.c);
        state.clips.splice(idx, 0, obj);
      }
      refresh(); edited();
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  });
}

/* ------------------------------------------------------------------ preview canvas input (drag text) */
function initPreviewInput() {
  canvas.addEventListener('pointerdown', e => {
    if (exporting) return;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * renderer.W, py = (e.clientY - r.top) / r.height * renderer.H;
    const active = state.texts.filter(t => T >= t.start && T < t.end).reverse();
    const hit = active.find(t => { const b = renderer.textBox(t); return px >= b.x - 10 && px <= b.x + b.w + 10 && py >= b.y - 10 && py <= b.y + b.h + 10; });
    if (!hit) {
      const items = layout(), i = indexAt(items, T);
      if (i >= 0) select('clip', items[i].c.id);
      return;
    }
    select('text', hit.id, 'text');
    const sx = hit.x, sy = hit.y;
    canvas.setPointerCapture(e.pointerId);
    const mv = ev => {
      hit.x = clamp(sx + (ev.clientX - e.clientX) / r.width, 0, 1);
      hit.y = clamp(sy + (ev.clientY - e.clientY) / r.height, 0, 1);
    };
    const up = () => { canvas.removeEventListener('pointermove', mv); canvas.removeEventListener('pointerup', up); inspectorDirty = true; edited(); };
    canvas.addEventListener('pointermove', mv); canvas.addEventListener('pointerup', up);
  });
}

/* ------------------------------------------------------------------ inspector UI */
function section(title, ...kids) { return h('div', { class: 'section' }, title ? h('h4', {}, title) : null, ...kids); }
function slider(label, get, set, min, max, step, fmt = v => v.toFixed(2), after) {
  const val = h('span', { class: 'val' }, fmt(get()));
  const inp = h('input', { type: 'range', min, max, step, value: get() });
  inp.oninput = () => { set(parseFloat(inp.value)); val.textContent = fmt(get()); edited(); if (after) after(); };
  return h('div', { class: 'row' }, h('label', {}, label), inp, val);
}
function seg(options, current, onPick) {
  return h('div', { class: 'seg' }, options.map(([v, l]) => h('button', { class: v === current ? 'active' : '', onclick: () => onPick(v) }, l)));
}
const empty = msg => h('div', { class: 'empty-state' }, msg);

function renderInspector() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const body = $('tabBody');
  body.innerHTML = '';
  const fn = { clip: inspClip, speed: inspSpeed, fx: inspFx, trans: inspTrans, text: inspText, music: inspMusic }[tab];
  body.append(...[].concat(fn()));
}

function needClip() {
  const c = selClip();
  if (c) return c;
  const items = layout(), i = indexAt(items, T);
  if (i >= 0) { sel = { kind: 'clip', id: items[i].c.id }; timelineDirty = true; return items[i].c; }
  return null;
}

function inspClip() {
  const c = needClip();
  if (!c) return empty(h('div', {}, 'No clips yet.', h('br'), 'Import videos/photos or add the demo clips, then select a clip on the timeline.'));
  const m = media[c.mediaId];
  const out = [];
  out.push(section('Clip', h('div', { class: 'hint' }, `${m.name} · ${m.type}${isFinite(m.duration) ? ' · ' + m.duration.toFixed(2) + 's source' : ''}`)));
  if (isStill(c)) {
    out.push(section('Duration', slider('Length', () => c.out, v => { c.out = v; }, 0.3, 15, 0.1, v => v.toFixed(1) + 's')));
  } else {
    out.push(section('Trim',
      slider('Start', () => c.in, v => { c.in = Math.min(v, c.out - 0.1); }, 0, m.duration, 0.01, v => v.toFixed(2) + 's'),
      slider('End', () => c.out, v => { c.out = Math.max(v, c.in + 0.1); }, 0, m.duration, 0.01, v => v.toFixed(2) + 's'),
      h('div', { class: 'hint' }, `On timeline: ${clipDur(c).toFixed(2)}s. Tip: drag the clip edges on the timeline to trim.`)));
  }
  out.push(section('Frame',
    h('div', { class: 'row wide' }, h('label', {}, 'Fit'), seg([['cover', 'Fill'], ['contain', 'Fit + blur bg']], c.fit, v => { c.fit = v; edited(); refresh(); })),
    h('div', { class: 'row wide' }, h('label', {}, 'Mirror'), seg([[false, 'Off'], [true, 'On']], c.mirror, v => { c.mirror = v; edited(); refresh(); }))));
  if (m.type === 'video') out.push(section('Audio', slider('Volume', () => c.volume, v => { c.volume = v; }, 0, 2, 0.01, v => Math.round(v * 100) + '%')));
  const idx = state.clips.indexOf(c);
  out.push(section('Arrange', h('div', { class: 'chip-grid two' },
    h('button', { onclick: () => { if (idx > 0) { state.clips.splice(idx, 1); state.clips.splice(idx - 1, 0, c); edited(); refresh(); } } }, '← Move left'),
    h('button', { onclick: () => { if (idx < state.clips.length - 1) { state.clips.splice(idx, 1); state.clips.splice(idx + 1, 0, c); edited(); refresh(); } } }, 'Move right →'),
    h('button', { onclick: splitAtPlayhead }, '✂ Split at playhead'),
    h('button', { onclick: duplicateSel }, '⧉ Duplicate'))));
  return out;
}

/* ---- speed curve editor */
const curveCtx = { canvas: null, clip: null, drag: -1 };
const V_MIN = 0.1, V_MAX = 10;
function curveGeom() {
  const cv = curveCtx.canvas, dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const pad = 14;
  return {
    dpr, W, H, pad,
    x: u => pad + u * (W - pad * 2),
    y: v => pad + (1 - (Math.log10(v) + 1) / 2) * (H - pad * 2),
    u: x => clamp((x - pad) / (W - pad * 2), 0, 1),
    v: y => clamp(Math.pow(10, (1 - (y - pad) / (H - pad * 2)) * 2 - 1), V_MIN, V_MAX),
  };
}
function drawCurve() {
  const cv = curveCtx.canvas, c = curveCtx.clip;
  if (!cv || !c || !c.ramp) return;
  const g = curveGeom(), x = cv.getContext('2d');
  x.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
  x.clearRect(0, 0, g.W, g.H);
  x.font = '10px system-ui'; x.fillStyle = '#6b6b84';
  for (const v of [0.1, 0.5, 1, 2, 5, 10]) {
    x.strokeStyle = v === 1 ? '#3f3f58' : '#20202c'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(g.pad, g.y(v)); x.lineTo(g.W - g.pad, g.y(v)); x.stroke();
    x.fillText(v + 'x', 2, g.y(v) - 2);
  }
  // fill under curve
  const pts = c.ramp;
  x.beginPath(); x.moveTo(g.x(0), g.y(1));
  pts.forEach(p => x.lineTo(g.x(p.u), g.y(p.v)));
  x.lineTo(g.x(1), g.y(1)); x.closePath();
  x.fillStyle = 'rgba(139, 92, 246, .18)'; x.fill();
  x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(g.x(p.u), g.y(p.v)) : x.moveTo(g.x(p.u), g.y(p.v)));
  x.strokeStyle = '#a78bfa'; x.lineWidth = 2.5; x.stroke();
  pts.forEach((p, i) => {
    x.beginPath(); x.arc(g.x(p.u), g.y(p.v), i === curveCtx.drag ? 7 : 5.5, 0, Math.PI * 2);
    x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#8b5cf6'; x.lineWidth = 2; x.stroke();
  });
  // playhead within this clip
  const it = layout().find(r => r.c === c);
  if (it && T >= it.start && T <= it.start + it.dur) {
    const u = (T - it.start) / it.dur;
    x.strokeStyle = '#f43f5e'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(g.x(u), 4); x.lineTo(g.x(u), g.H - 4); x.stroke();
  }
}
function initCurveInput(cv) {
  const hitPoint = (e) => {
    const g = curveGeom(), r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const pts = curveCtx.clip.ramp;
    let best = -1, bd = 14;
    pts.forEach((p, i) => { const d = Math.hypot(g.x(p.u) - mx, g.y(p.v) - my); if (d < bd) { bd = d; best = i; } });
    return { best, mx, my, g };
  };
  cv.addEventListener('pointerdown', e => {
    const { best } = hitPoint(e);
    if (best < 0) return;
    curveCtx.drag = best; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (curveCtx.drag < 0) return;
    const g = curveGeom(), r = cv.getBoundingClientRect();
    const pts = curveCtx.clip.ramp, i = curveCtx.drag, p = pts[i];
    let v = g.v(e.clientY - r.top);
    if (Math.abs(Math.log10(v)) < 0.04) v = 1; // snap to 1x
    p.v = +v.toFixed(3);
    if (i > 0 && i < pts.length - 1) p.u = +clamp(g.u(e.clientX - r.left), pts[i - 1].u + 0.02, pts[i + 1].u - 0.02).toFixed(4);
    timelineDirty = true;
  });
  const end = () => { if (curveCtx.drag >= 0) { curveCtx.drag = -1; edited(); inspectorDirty = true; } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', e => {
    const { best, mx, my, g } = hitPoint(e);
    const pts = curveCtx.clip.ramp;
    if (best > 0 && best < pts.length - 1) pts.splice(best, 1);
    else if (best < 0) {
      const u = g.u(mx);
      if (u <= 0.01 || u >= 0.99) return;
      const i = pts.findIndex(p => p.u > u);
      pts.splice(i, 0, { u: +u.toFixed(4), v: +g.v(my).toFixed(3) });
    }
    edited(); inspectorDirty = true;
  });
}

function inspSpeed() {
  const c = needClip();
  if (!c) return empty('Select a clip to change its speed.');
  if (isStill(c)) return empty('Photos have no speed — change their length in the Clip tab.');
  const out = [];
  const mode = c.ramp ? 'curve' : 'constant';
  out.push(section('Mode', seg([['constant', 'Constant'], ['curve', 'Speed curve']], mode, v => {
    if (v === 'curve' && !c.ramp) c.ramp = SPEED_PRESETS.velocity.pts.map(([u, s]) => ({ u, v: s }));
    if (v === 'constant') c.ramp = null;
    edited(); refresh();
  })));
  if (!c.ramp) {
    const toS = x => +Math.pow(10, x).toFixed(2), toX = s => Math.log10(s);
    out.push(section('Speed',
      slider('Speed', () => toX(c.speed), x => { let s = toS(x); if (Math.abs(x) < 0.03) s = 1; c.speed = s; }, -1, 1, 0.005, x => c.speed.toFixed(2) + 'x', () => { inspectorDirty = false; }),
      h('div', { class: 'chip-grid' }, [0.25, 0.5, 1, 1.5, 2, 4].map(s => h('button', { class: Math.abs(c.speed - s) < 0.01 ? 'active' : '', onclick: () => { c.speed = s; edited(); refresh(); } }, s + 'x')))));
  } else {
    out.push(section('Presets', h('div', { class: 'chip-grid' }, Object.entries(SPEED_PRESETS).map(([k, p]) =>
      h('button', { onclick: () => { c.ramp = p.pts.map(([u, v]) => ({ u, v })); edited(); refresh(); } }, p.label)))));
    const cv = h('canvas', { id: 'curveCanvas' });
    curveCtx.canvas = cv; curveCtx.clip = c; curveCtx.drag = -1;
    initCurveInput(cv);
    out.push(section('Curve', h('div', { class: 'curve-box' }, cv),
      h('div', { class: 'hint' }, 'Drag points to ramp speed (log scale, 0.1x–10x). Double-click to add or remove a point.')));
  }
  out.push(section('Result', h('div', { class: 'hint' }, `Source ${(c.out - c.in).toFixed(2)}s → ${clipDur(c).toFixed(2)}s on the timeline`)));
  out.push(section(null, h('button', {
    onclick: () => {
      for (const o of state.clips) if (o !== c && !isStill(o)) { o.speed = c.speed; o.ramp = c.ramp ? JSON.parse(JSON.stringify(c.ramp)) : null; }
      edited(); refresh(); toast('Speed applied to all clips');
    },
  }, 'Apply to all clips')));
  return out;
}

function inspFx() {
  const c = needClip();
  if (!c) return empty('Select a clip to add effects.');
  const fx = c.fx;
  const g = k => (fx[k] ?? FX_DEFAULTS[k]);
  const s = k => v => { fx[k] = v; };
  const out = [];
  out.push(section('Effect packs', h('div', { class: 'chip-grid' }, Object.entries(FX_PRESETS).map(([k, p]) =>
    h('button', {
      onclick: () => {
        c.fx = Object.assign({}, p.fx);
        if (p.fx.look) applyLook(c, p.fx.look, p.fx);
        edited(); refresh();
      },
    }, h('span', { class: 'ico' }, p.ico), p.label)))));
  out.push(section('Look', h('div', { class: 'chip-grid' }, Object.entries(LOOKS).map(([k, l]) =>
    h('button', { class: g('look') === k ? 'active' : '', onclick: () => { applyLook(c, k); edited(); refresh(); } }, l.label)))));
  out.push(section('Color',
    slider('Brightness', () => g('brightness'), s('brightness'), 0.3, 2, 0.01),
    slider('Contrast', () => g('contrast'), s('contrast'), 0.3, 2.5, 0.01),
    slider('Saturation', () => g('saturate'), s('saturate'), 0, 3, 0.01),
    slider('Hue', () => g('hue'), s('hue'), -180, 180, 1, v => Math.round(v) + '°'),
    slider('Warmth', () => g('sepia'), s('sepia'), 0, 1, 0.01)));
  out.push(section('Motion',
    slider('Motion blur', () => g('motionBlur'), s('motionBlur'), 0, 1, 0.01),
    slider('Shake', () => g('shake'), s('shake'), 0, 1, 0.01),
    slider('Zoom', () => g('zoom'), s('zoom'), 1, 2.5, 0.01, v => v.toFixed(2) + 'x'),
    slider('Ken Burns', () => g('kenBurns'), s('kenBurns'), 0, 1, 0.01),
    slider('Blur', () => g('blur'), s('blur'), 0, 30, 0.5, v => v.toFixed(1) + 'px')));
  out.push(section('Stylize',
    slider('RGB split', () => g('rgb'), s('rgb'), 0, 1, 0.01),
    slider('Glow', () => g('glow'), s('glow'), 0, 1, 0.01),
    slider('Vignette', () => g('vignette'), s('vignette'), 0, 1, 0.01),
    slider('Grain', () => g('grain'), s('grain'), 0, 1, 0.01)));
  out.push(section('On the beat',
    h('div', { class: 'hint' }, state.beats.length ? `${state.beats.length} beat markers drive these effects.` : 'Add music (beats auto-detected) or tap beats with B to drive these.'),
    slider('Zoom pulse', () => g('beatZoom'), s('beatZoom'), 0, 1, 0.01),
    slider('Shake hit', () => g('beatShake'), s('beatShake'), 0, 1.5, 0.01),
    slider('Flash', () => g('beatFlash'), s('beatFlash'), 0, 1, 0.01),
    slider('RGB hit', () => g('beatRgb'), s('beatRgb'), 0, 1.5, 0.01)));
  out.push(section(null, h('div', { class: 'chip-grid two' },
    h('button', { onclick: () => { state.clips.forEach(o => { o.fx = JSON.parse(JSON.stringify(c.fx)); }); edited(); refresh(); toast('Effects applied to all clips'); } }, 'Apply to all clips'),
    h('button', { onclick: () => { c.fx = {}; edited(); refresh(); } }, 'Reset effects'))));
  return out;
}
function applyLook(c, k, keep) {
  const l = LOOKS[k];
  c.fx.look = k;
  for (const key of ['brightness', 'contrast', 'saturate', 'hue', 'sepia']) {
    c.fx[key] = (keep && keep[key] != null) ? keep[key] : l[key];
  }
}

function inspTrans() {
  const c = needClip();
  if (!c) return empty('Select a clip to set the transition into it.');
  const idx = state.clips.indexOf(c);
  if (idx === 0) return empty(h('div', {}, 'This is the first clip.', h('br'), 'Transitions play at the cut into a clip — select a later clip, or click a ◆ marker between clips on the timeline.'));
  const out = [];
  out.push(section('Transition into this clip', h('div', { class: 'chip-grid' }, Object.entries(TRANSITIONS).map(([k, t]) =>
    h('button', { class: c.trans.type === k ? 'active' : '', onclick: () => { c.trans.type = k; edited(); refresh(); previewCut(c); } },
      h('span', { class: 'ico' }, t.ico), t.label)))));
  out.push(section('Timing', slider('Duration', () => c.trans.dur, v => { c.trans.dur = v; }, 0.1, 1.5, 0.01, v => v.toFixed(2) + 's')));
  out.push(section(null, h('div', { class: 'chip-grid two' },
    h('button', { onclick: () => previewCut(c) }, '▶ Preview cut'),
    h('button', { onclick: () => { state.clips.forEach((o, i) => { if (i > 0) o.trans = { ...c.trans }; }); edited(); refresh(); toast('Transition applied to all cuts'); } }, 'Apply to all cuts'))));
  return out;
}
function previewCut(c) {
  const it = layout().find(r => r.c === c);
  if (!it) return;
  T = Math.max(0, it.start - Math.max(0.6, c.trans.dur));
  play();
  const stopAt = it.start + Math.max(0.6, c.trans.dur);
  const chk = () => { if (!playing) return; if (T >= stopAt) pause(); else requestAnimationFrame(chk); };
  requestAnimationFrame(chk);
}

function inspText() {
  const out = [];
  out.push(section('Add text', h('div', { class: 'chip-grid' }, Object.entries(TEXT_STYLES).map(([k, s]) =>
    h('button', { onclick: () => addText(k) }, s.label)))));
  if (state.texts.length) {
    out.push(section('Layers', h('div', { class: 'text-list' }, state.texts.map(t =>
      h('button', { class: sel && sel.id === t.id ? 'active' : '', onclick: () => { select('text', t.id, 'text'); T = t.start + 0.01; } },
        h('span', {}, String(t.text).split('\n')[0].slice(0, 24) || '(empty)'), h('span', { class: 'val' }, fmtTime(t.start)))))));
  }
  const t = selText();
  if (!t) { out.push(empty('Pick a style above to add a text layer, then drag it on the preview.')); return out; }
  const ta = h('textarea', {}, t.text);
  ta.oninput = () => { t.text = ta.value; edited(); };
  out.push(section('Content', ta));
  const fontSel = h('select', {}, FONTS.map(([v, l]) => h('option', { value: v, selected: t.font === v }, l)));
  fontSel.onchange = () => { t.font = fontSel.value; edited(); };
  const col = h('input', { type: 'color', value: t.color }); col.oninput = () => { t.color = col.value; edited(); };
  const scol = h('input', { type: 'color', value: t.stroke }); scol.oninput = () => { t.stroke = scol.value; edited(); };
  out.push(section('Style',
    h('div', { class: 'row wide' }, h('label', {}, 'Font'), fontSel),
    h('div', { class: 'row wide' }, h('label', {}, 'Colors'), h('div', { style: 'display:flex;gap:8px;align-items:center' }, col, h('span', { class: 'hint' }, 'fill'), scol, h('span', { class: 'hint' }, 'outline'))),
    slider('Size', () => t.size, v => { t.size = v; }, 16, 220, 1, v => Math.round(v)),
    slider('Outline', () => t.strokeW, v => { t.strokeW = v; }, 0, 1.5, 0.01),
    h('div', { class: 'row wide' }, h('label', {}, 'Glow'), seg([[false, 'Off'], [true, 'On']], !!t.glow, v => { t.glow = v; edited(); refresh(); }))));
  out.push(section('Animation', h('div', { class: 'chip-grid' }, [['none', 'None'], ['fade', 'Fade'], ['pop', 'Pop'], ['slide', 'Slide up'], ['type', 'Type'], ['beat', 'Beat bounce']].map(([v, l]) =>
    h('button', { class: t.anim === v ? 'active' : '', onclick: () => { t.anim = v; T = t.start; edited(); refresh(); } }, l)))));
  out.push(section('Placement',
    slider('X', () => t.x, v => { t.x = v; }, 0, 1, 0.005),
    slider('Y', () => t.y, v => { t.y = v; }, 0, 1, 0.005),
    slider('Start', () => t.start, v => { t.start = Math.min(v, t.end - 0.1); }, 0, Math.max(totalDur(), t.end), 0.01, v => v.toFixed(2) + 's'),
    slider('End', () => t.end, v => { t.end = Math.max(v, t.start + 0.1); }, 0, Math.max(totalDur(), t.end) + 2, 0.01, v => v.toFixed(2) + 's')));
  out.push(section(null, h('div', { class: 'chip-grid two' },
    h('button', { onclick: duplicateSel }, '⧉ Duplicate'), h('button', { onclick: deleteSel }, '🗑 Delete'))));
  return out;
}

function inspMusic() {
  const out = [];
  const pick = h('label', { class: 'btn primary file-btn' }, state.music ? 'Replace music' : '+ Add music',
    h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange: e => importFiles(e.target.files) }));
  if (!state.music) {
    out.push(section('Soundtrack', pick, h('p', { class: 'hint' }, 'Import a song — beats are detected automatically and drive beat effects, plus "Sync cuts to beats".')));
  } else {
    const m = media[state.music.mediaId];
    out.push(section('Soundtrack', h('div', { class: 'hint' }, `♪ ${m.name} · ${m.duration.toFixed(1)}s`), pick));
    out.push(section('Mix',
      slider('Volume', () => state.music.volume, v => { state.music.volume = v; }, 0, 1.5, 0.01, v => Math.round(v * 100) + '%'),
      slider('Offset', () => state.music.offset, v => { state.music.offset = v; }, -m.duration, Math.max(10, totalDur()), 0.01, v => v.toFixed(2) + 's'),
      h('div', { class: 'hint' }, 'Negative offset skips the song intro. You can also drag the music block on the timeline.')));
  }
  out.push(section('Beats',
    h('div', { class: 'hint' }, `${state.beats.length} beat markers. While playing, press B (or ● Beat) to tap beats by hand.`),
    h('div', { class: 'chip-grid two' },
      state.music ? h('button', {
        onclick: () => {
          const m = media[state.music.mediaId];
          if (m.beats) { state.beats = m.beats.slice(); edited(); refresh(); toast(`${m.beats.length} beats detected`); }
          else toast('Could not analyse this audio file');
        },
      }, '⚡ Auto-detect') : null,
      h('button', { onclick: () => { state.beats = []; edited(); refresh(); } }, 'Clear beats'),
      h('button', {
        onclick: () => { // thin out: keep every other beat
          state.beats = state.beats.filter((_, i) => i % 2 === 0); edited(); refresh();
        },
      }, 'Halve beats'),
      h('button', { onclick: tapBeat }, '● Tap beat'))));
  const everySel = h('select', {}, [1, 2, 4, 8].map(n => h('option', { value: n }, `every ${n} beat${n > 1 ? 's' : ''}`)));
  everySel.value = '2';
  out.push(section('Auto edit',
    h('div', { class: 'row wide' }, h('label', {}, 'Cut on'), everySel),
    h('button', { class: 'primary', style: 'width:100%;justify-content:center', onclick: () => syncCutsToBeats(+everySel.value) }, '♫ Sync cuts to beats'),
    h('p', { class: 'hint' }, 'Trims each clip so every cut lands on a beat.')));
  if (state.music) out.push(section(null, h('button', { onclick: () => { sel = { kind: 'music' }; deleteSel(); } }, '🗑 Remove music')));
  return out;
}

/* ------------------------------------------------------------------ export */
function pickMime() {
  const opts = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
}
async function startExport() {
  if (!state.clips.length) { toast('Nothing to export yet'); return; }
  if (!window.MediaRecorder || !canvas.captureStream) { toast('Export is not supported in this browser'); return; }
  ensureAudio(); pause();
  const [W, H] = dims(state.res);
  renderer.resize(W, H);
  T = 0;
  $('exportModal').classList.remove('hidden');
  $('exportLink').classList.add('hidden');
  $('exportTitle').textContent = 'Exporting…';
  $('exportMsg').textContent = `Rendering ${W}×${H} @ ${state.fps}fps in real time (${fmtTime(totalDur())}). Keep this tab visible.`;
  $('exportCancel').textContent = 'Cancel';
  $('exportBar').style.width = '0%';
  syncMedia();
  await new Promise(r => setTimeout(r, 500));   // let the first seek land

  const stream = canvas.captureStream(state.fps);
  if (exportDest) exportDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const mime = pickMime();
  let rec;
  try {
    rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: H >= 1080 || W >= 1080 ? 14e6 : 8e6, audioBitsPerSecond: 192000 });
  } catch (e) {
    rec = new MediaRecorder(stream);
  }
  exporting = { rec, chunks: [], mime: rec.mimeType || mime, cancelled: false };
  rec.ondataavailable = e => { if (e.data && e.data.size) exporting.chunks.push(e.data); };
  rec.onstop = () => {
    const ex = exporting; exporting = null;
    applyPreviewSize();
    stream.getVideoTracks().forEach(t => t.stop());
    if (ex.cancelled) { $('exportModal').classList.add('hidden'); return; }
    const type = (ex.mime || 'video/webm').split(';')[0];
    const blob = new Blob(ex.chunks, { type });
    const url = URL.createObjectURL(blob);
    const a = $('exportLink');
    a.href = url; a.download = `velo-edit-${Date.now()}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
    a.classList.remove('hidden');
    $('exportTitle').textContent = 'Export complete';
    $('exportMsg').textContent = `${(blob.size / 1048576).toFixed(1)} MB · ${type}`;
    $('exportCancel').textContent = 'Close';
    $('exportBar').style.width = '100%';
  };
  rec.start(250);
  play();
}
function finishExport() {
  pause();
  if (exporting && exporting.rec.state !== 'inactive') exporting.rec.stop();
}
function cancelExport() {
  if (exporting) { exporting.cancelled = true; finishExport(); }
  else $('exportModal').classList.add('hidden');
}

/* ------------------------------------------------------------------ wiring */
function syncProjectControls() {
  $('aspect').value = state.aspect; $('res').value = String(state.res); $('fps').value = String(state.fps);
}

function init() {
  applyPreviewSize();
  syncProjectControls();
  pushHist();

  $('fileInput').onchange = e => { importFiles(e.target.files); e.target.value = ''; };
  $('demoBtn').onclick = addDemoClips;
  $('playBtn').onclick = togglePlay;
  $('toStartBtn').onclick = () => { T = 0; };
  $('toEndBtn').onclick = () => { T = totalDur(); pause(); };
  $('splitBtn').onclick = splitAtPlayhead;
  $('dupBtn').onclick = duplicateSel;
  $('delBtn').onclick = deleteSel;
  $('addTextBtn').onclick = () => addText('bold');
  $('tapBeatBtn').onclick = tapBeat;
  $('undoBtn').onclick = undo;
  $('redoBtn').onclick = redo;
  $('exportBtn').onclick = startExport;
  $('exportCancel').onclick = cancelExport;
  $('tlZoom').oninput = e => { pps = +e.target.value; timelineDirty = true; };
  $('aspect').onchange = e => { state.aspect = e.target.value; applyPreviewSize(); edited(); };
  $('res').onchange = e => { state.res = +e.target.value; edited(); };
  $('fps').onchange = e => { state.fps = +e.target.value; edited(); };
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; inspectorDirty = true; });

  initTimelineInput();
  initPreviewInput();

  document.addEventListener('keydown', e => {
    if (exporting) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' && e.target.type !== 'range' || tag === 'textarea' || tag === 'select') return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k === 's') splitAtPlayhead();
    else if (k === 'b') tapBeat();
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); }
    else if (k === 'arrowleft') { e.preventDefault(); T = clamp(T - (e.shiftKey ? 1 : 1 / 30), 0, totalDur()); }
    else if (k === 'arrowright') { e.preventDefault(); T = clamp(T + (e.shiftKey ? 1 : 1 / 30), 0, totalDur()); }
    else if (k === 'home') T = 0;
    else if (k === 'end') T = totalDur();
  });

  // Drag & drop import
  let dragDepth = 0;
  window.addEventListener('dragenter', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dragDepth++; document.body.classList.add('drop-active'); } });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('drop-active'); });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('drop-active');
    if (e.dataTransfer && e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
  });
  window.addEventListener('resize', () => { timelineDirty = true; });

  updateUndoButtons();
  requestAnimationFrame(ts => { lastTs = ts; loop(ts); });
}

init();
