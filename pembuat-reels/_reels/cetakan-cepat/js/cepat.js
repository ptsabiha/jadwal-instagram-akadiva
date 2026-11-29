// Reels Akadiva "Tanya Cepat" (sejak 29 Nov 2026): 15–30 detik. Pertanyaan sudah terbaca di frame pertama (tanpa pita logo),
// adegan cepat mengikuti Suara Ridwan, ada polling A/B, lalu ajakan menjawab di komentar. Logo Akadiva hanya di adegan terakhir.
// window.render(t) hanya bergantung pada t. Ukuran 1080×1920. Data: <kerja>/konten.json (format "cepat") + <kerja>/vo/dur.json.
const Q = new URLSearchParams(location.search), W = innerWidth, H = innerHeight, S = W / 1080;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const x = cv.getContext('2d');
const KERJA = Q.get('kerja') || '_kerja';
const K = await (await fetch(KERJA + '/konten.json')).json();
let VO = {};
try { const r = await fetch(KERJA + '/vo/dur.json'); if (r.ok) VO = await r.json(); } catch {}
await Promise.all(['700 100px Oswald', '600 40px Sora', '700 40px Sora'].map(f => document.fonts.load(f)));
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('gambar tidak ada: ' + src)); i.src = src; });
const LOGO = await img('img/akadiva.png');
const FOTO = K.latar ? await img('foto/' + K.latar) : null;

const NAVY = '#12305C', NAVY3 = '#081A33', GOLD = '#F6C85A', WHITE = '#FFFFFF';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = p => 1 - Math.pow(1 - clamp(p), 3);
const back = p => { p = clamp(p); const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };

// ───────── timeline: every scene lasts as long as its line of voice (+ a short breath)
const A = K.adegan, SC = [], EV = [];
let t = 0;
A.forEach((a, i) => {
  const d = VO[a.id] ?? Math.max(1.4, String(a.text || '').split(/\s+/).length * .36);
  const v = t + (i === 0 ? .2 : .1);
  const nChat = a.jenis === 'chat' ? (a.chat || []).length : 0;
  const extra = (a.jenis === 'pilihan' ? .6 : 0) + (i === A.length - 1 ? 1.3 : 0) + Math.max(0, nChat * 1.5 + .8 - d);
  const t1 = Math.max(t + 1.5, v + d + .3 + extra);
  SC.push({ ...a, i, t0: t, t1, v, d });
  EV.push({ type: 'vo', id: a.id, t: +v.toFixed(3) });
  if (i > 0) EV.push({ type: 'tap', t: +t.toFixed(3), jenis: a.jenis || 'poin' });
  t = t1;
});
const DUR = +t.toFixed(3);
const sceneAt = tt => SC.find(s => tt >= s.t0 && tt < s.t1) || SC[SC.length - 1];

// ───────── text: "\n" breaks a line, *kata* is gold
const parse = line => {
  const out = [];
  String(line).split('*').forEach((seg, k) => seg.split(/\s+/).filter(Boolean).forEach(w => {
    if (/^[,.!?:;]+$/.test(w) && out.length) out[out.length - 1].w += w;   // "*operator*," : the comma stays on its word
    else out.push({ w, gold: k % 2 === 1 });
  }));
  return out;
};
const linesOf = (s, upper) => String(s || '').split('\n').map(parse).map(L => L.map(o => ({ ...o, w: upper ? o.w.toUpperCase() : o.w })));
const font = (sz, fam = 'Oswald', wt = 700) => `${wt} ${Math.round(sz * S)}px ${fam}`;
const lineW = (L, f, sp) => { x.font = f; return L.reduce((a, o, k) => a + x.measureText(o.w).width + (k ? sp : 0), 0); };
function fit(Ls, maxW, maxSz, minSz, fam = 'Oswald', wt = 700) {
  for (let s = maxSz; s > minSz; s -= 2) if (Ls.every(L => lineW(L, font(s, fam, wt), s * S * .26) <= maxW * S)) return s;
  return minSz;
}

// ───────── background: one photo for the whole reel, a slow push in; darker behind text-heavy scenes
function background(tt) {
  x.fillStyle = NAVY3; x.fillRect(0, 0, W, H);
  if (FOTO) {
    const z = 1.06 + .1 * tt / DUR, r = Math.max(W / FOTO.width, H / FOTO.height) * z, w = FOTO.width * r, h = FOTO.height * r;
    const fx = clamp(K.latar_x ?? .5), fy = clamp(K.latar_y ?? .5);
    x.drawImage(FOTO, (W - w) * fx, (H - h) * fy, w, h);
  } else {
    const g = x.createRadialGradient(W * .7, H * .25, 40 * S, W * .5, H * .5, H * .8);
    g.addColorStop(0, '#2C5FAE'); g.addColorStop(.55, NAVY); g.addColorStop(1, NAVY3);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // gaya "daftar-animasi": slow drifting shapes so a photo-less reel still moves
    const sh = [[.15, .2, 700, -32, '#2C5FAE', .35], [.85, .75, 900, -32, '#1F4E96', .4], [.7, .1, 420, 58, GOLD, .12], [.2, .9, 520, 58, GOLD, .1]];
    sh.forEach(([fx, fy, w, rot, col, a], k) => {
      x.save(); x.globalAlpha = a; x.translate(W * fx + Math.sin(tt * .35 + k) * 60 * S, H * fy + Math.cos(tt * .3 + k * 2) * 80 * S);
      x.rotate((rot + tt * (k % 2 ? 2 : -2)) * Math.PI / 180); x.fillStyle = col; rrect(-w * S / 2, -w * S * .16, w * S, w * S * .32, 70 * S); x.fill(); x.restore();
    });
  }
  // how dark: the first scene keeps the photo visible, later scenes are darker so the words stay sharp
  const s = sceneAt(tt), prev = SC[s.i - 1], dk = sc => (!FOTO ? .18 : sc && sc.i === 0 ? .38 : .72);
  const k = prev ? easeOut((tt - s.t0) / .3) : 1, a = dk(prev) + (dk(s) - dk(prev)) * k;
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(8,26,51,${a * .75})`); g.addColorStop(.45, `rgba(8,26,51,${a})`); g.addColorStop(1, `rgba(8,26,51,${Math.min(.95, a + .2)})`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}

function rrect(px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }

// lines of words in white sticker boxes (the hook), gold words get a marker stroke behind them
function stickers(Ls, cy, sz, appear) {
  const f = font(sz), sp = sz * S * .26, lh = sz * S * 1.3, pad = sz * S * .3, bh = sz * S * 1.14;
  const y0 = cy - (Ls.length * lh) / 2;
  Ls.forEach((L, k) => {
    const p = appear(k); if (p <= 0) return;
    const w = lineW(L, f, sp), bw = w + pad * 2, yy = y0 + k * lh;
    x.save(); x.translate(W / 2, yy + bh / 2); x.rotate((k % 2 ? .9 : -1.2) * Math.PI / 180); const sc = back(p) * .2 + .8; x.scale(sc, sc); x.globalAlpha = clamp(p * 3);
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30 * S; x.shadowOffsetY = 10 * S;
    x.fillStyle = WHITE; rrect(-bw / 2, -bh / 2, bw, bh, sz * S * .16); x.fill(); x.shadowColor = 'transparent';
    x.font = f; x.textBaseline = 'middle'; let px = -w / 2;
    for (const o of L) {
      const ww = x.measureText(o.w).width;
      if (o.gold) { x.fillStyle = GOLD; rrect(px - sp * .3, -bh * .4, ww + sp * .6, bh * .8, sz * S * .1); x.fill(); }
      x.fillStyle = NAVY; x.fillText(o.w, px, sz * S * .04); px += ww + sp;
    }
    x.restore();
  });
  return y0 + Ls.length * lh;
}

// plain big words (white, gold accents) with a soft shadow
function words(Ls, cy, sz, appear, fam = 'Oswald', wt = 700) {
  const f = font(sz, fam, wt), sp = sz * S * .26, lh = sz * S * (fam === 'Oswald' ? 1.12 : 1.3), y0 = cy - (Ls.length * lh) / 2;
  Ls.forEach((L, k) => {
    const p = appear(k); if (p <= 0) return;
    const w = lineW(L, f, sp); let px = W / 2 - w / 2; const yy = y0 + k * lh + lh / 2;
    x.save(); x.globalAlpha = clamp(p * 2.5); x.font = f; x.textBaseline = 'middle';
    x.translate(0, (1 - easeOut(p)) * 40 * S); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 24 * S; x.shadowOffsetY = 6 * S;
    for (const o of L) { x.fillStyle = o.gold ? GOLD : WHITE; x.fillText(o.w, px, yy); px += x.measureText(o.w).width + sp; }
    x.restore();
  });
  return y0 + Ls.length * lh;
}

function scene(s, tt) {
  const u = tt - s.t0, first = s.i === 0;
  const pop = (delay = 0) => first && delay === 0 ? 1 : clamp((u - delay) / .22);
  const jenis = s.jenis || (first ? 'kait' : 'poin');
  // punch in: a new scene starts a little large and settles
  const z = first ? 1 : 1 + .06 * (1 - easeOut(u / .25));
  x.save(); x.translate(W / 2, H * .45); x.scale(z, z); x.translate(-W / 2, -H * .45);
  if (jenis === 'kait') {
    const Ls = linesOf(s.layar, true), sz = fit(Ls, 860, 128, 60);
    stickers(Ls, H * .44, sz, k => first ? 1 : pop(k * .07));
  } else if (jenis === 'pilihan') {
    const Ls = linesOf(s.layar, true), sz = fit(Ls, 900, 92, 54);
    const yb = words(Ls, H * .29, sz, () => pop());
    const P = s.pilihan || [], bw = 880 * S, bh = 150 * S, gap = 34 * S, y0 = Math.max(yb + 60 * S, H * .4);
    P.forEach((label, k) => {
      const p = clamp((u - (s.v - s.t0) - .25 - k * .35) / .25); if (p <= 0 && !first) return;
      const pp = first ? 1 : p, yy = y0 + k * (bh + gap);
      x.save(); x.translate(W / 2, yy + bh / 2); const sc = .85 + .15 * back(pp); x.scale(sc, sc); x.globalAlpha = clamp(pp * 3);
      x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30 * S; x.shadowOffsetY = 10 * S;
      x.fillStyle = WHITE; rrect(-bw / 2, -bh / 2, bw, bh, 34 * S); x.fill(); x.shadowColor = 'transparent';
      x.fillStyle = GOLD; x.beginPath(); x.arc(-bw / 2 + 85 * S, 0, 52 * S, 0, 7); x.fill();
      x.fillStyle = NAVY; x.font = font(64); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String.fromCharCode(65 + k), -bw / 2 + 85 * S, 3 * S);
      const L = [parse(label)], lsz = fit(L, 660, 58, 34, 'Sora', 700);
      x.textAlign = 'left'; x.font = font(lsz, 'Sora', 700); x.fillText(label.replace(/\*/g, ''), -bw / 2 + 170 * S, 2 * S);
      x.restore();
    });
  } else if (jenis === 'tutup') {
    const Ls = linesOf(s.layar, true), sz = fit(Ls, 900, 100, 56);
    const yb = words(Ls, H * .34, sz, k => pop(k * .08));
    const p = first ? 1 : clamp((u - .45) / .3); if (p > 0) {
      const lw = 440 * S, lh = lw * LOGO.height / LOGO.width, cw = lw + 110 * S, ch = lh + 90 * S, cy = Math.max(yb + 90 * S, H * .5) + ch / 2;
      x.save(); x.translate(W / 2, cy); x.rotate(-1.2 * Math.PI / 180); const sc = .8 + .2 * back(p); x.scale(sc, sc); x.globalAlpha = clamp(p * 3);
      x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 34 * S; x.shadowOffsetY = 12 * S;
      x.fillStyle = '#F7F5EF'; rrect(-cw / 2, -ch / 2, cw, ch, 24 * S); x.fill(); x.shadowColor = 'transparent';
      x.drawImage(LOGO, -lw / 2, -lh / 2, lw, lh); x.restore();
      x.save(); x.globalAlpha = clamp(p * 2); x.fillStyle = WHITE; x.font = font(40, 'Sora', 600); x.textAlign = 'center';
      x.fillText(K.situs || 'akadiva.com', W / 2, cy + ch / 2 + 80 * S); x.restore();
    }
  } else if (jenis === 'chat') {   // a chat that fills in message by message (with typing dots), like a phone screen
    const M = s.chat || [], cw = 920 * S, cx0 = (W - cw) / 2, top = H * .25, hb = 120 * S;
    const p0 = pop();
    x.save(); x.globalAlpha = clamp(p0 * 3); x.translate(0, (1 - easeOut(p0)) * 60 * S);
    // lay the bubbles out first (wrapped), so the card is as tall as it needs
    const bf = font(47, 'Sora', 600), nf = font(30, 'Sora', 700), maxB = cw * .8, padX = 32 * S, padY = 24 * S, lhB = 62 * S;
    const wrap = str => { x.font = bf; const out = []; let cur = ''; for (const w of String(str).split(/\s+/)) { const tst = cur ? cur + ' ' + w : w; if (x.measureText(tst).width > maxB - 2 * padX && cur) { out.push(cur); cur = w; } else cur = tst; } if (cur) out.push(cur); return out; };
    const B = M.map(m => { const L = wrap(m.isi); x.font = bf; const tw = Math.max(...L.map(l => x.measureText(l).width)); x.font = nf; const nw = m.dari ? x.measureText(m.dari).width : 0;
      return { ...m, L, w: Math.min(maxB, Math.max(tw, nw) + 2 * padX), h: L.length * lhB + 2 * padY + (m.dari ? 38 * S : 0) }; });
    const gapB = 26 * S, inner = B.reduce((a, b) => a + b.h + gapB, 0) + 40 * S, ch = Math.max(hb + inner + 40 * S, H * .42);
    x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 40 * S; x.shadowOffsetY = 14 * S;
    x.fillStyle = '#ECE5DA'; rrect(cx0, top, cw, ch, 40 * S); x.fill(); x.shadowColor = 'transparent';
    x.save(); rrect(cx0, top, cw, ch, 40 * S); x.clip();
    x.fillStyle = NAVY; x.fillRect(cx0, top, cw, hb);
    x.fillStyle = GOLD; x.beginPath(); x.arc(cx0 + 75 * S, top + hb / 2, 36 * S, 0, 7); x.fill();
    x.fillStyle = WHITE; x.font = font(36, 'Sora', 700); x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillText(s.ruang || 'Grup Wali Murid', cx0 + 130 * S, top + hb / 2 - 16 * S);
    x.font = font(25, 'Sora', 600); x.globalAlpha *= .75; x.fillText(s.status || 'online', cx0 + 130 * S, top + hb / 2 + 24 * S); x.globalAlpha = clamp(p0 * 3);
    // messages: spread over the voice, each after ~0.45 s of typing dots
    const span = Math.max(s.d, M.length * 1.5), t0m = s.v - s.t0 + .15;
    let yy = top + hb + 34 * S;
    B.forEach((b, k) => {
      const at = first ? -1 : t0m + k * span / Math.max(1, M.length), right = b.sisi === 'kanan', bx = right ? cx0 + cw - 30 * S - b.w : cx0 + 30 * S;
      if (u < at - .45) return;
      if (u < at) {                                         // typing dots
        const dw = 130 * S, dh = 70 * S, dx = right ? cx0 + cw - 30 * S - dw : cx0 + 30 * S;
        x.fillStyle = right ? '#D4F2C4' : WHITE; rrect(dx, yy, dw, dh, 24 * S); x.fill();
        for (let j = 0; j < 3; j++) { const a = .35 + .65 * Math.max(0, Math.sin((u * 9 - j * .9))); x.fillStyle = `rgba(90,100,110,${a})`; x.beginPath(); x.arc(dx + 38 * S + j * 27 * S, yy + dh / 2, 8 * S, 0, 7); x.fill(); }
        yy += b.h + gapB; return;
      }
      const p = first ? 1 : clamp((u - at) / .2);
      x.save(); x.globalAlpha = clamp(p * 3) * clamp(p0 * 3); x.translate(bx + (right ? b.w : 0), yy + b.h); const sc = .7 + .3 * back(p); x.scale(sc, sc); x.translate(-(bx + (right ? b.w : 0)), -(yy + b.h));
      x.shadowColor = 'rgba(0,0,0,.12)'; x.shadowBlur = 8 * S; x.shadowOffsetY = 3 * S;
      x.fillStyle = right ? '#D4F2C4' : WHITE; rrect(bx, yy, b.w, b.h, 24 * S); x.fill(); x.shadowColor = 'transparent';
      let ty = yy + padY; x.textBaseline = 'top'; x.textAlign = 'left';
      if (b.dari) { x.font = nf; x.fillStyle = right ? '#1F7A4D' : '#1F4E96'; x.fillText(b.dari, bx + padX, ty); ty += 38 * S; }
      x.font = bf; x.fillStyle = '#16202E';
      b.L.forEach((l, j) => { const segs = l.split('*'); let px = bx + padX; segs.forEach((sg, q) => { x.fillStyle = q % 2 ? '#B7791F' : '#16202E'; x.fillText(sg, px, ty + j * lhB); px += x.measureText(sg).width; }); });
      x.restore();
      yy += b.h + gapB;
    });
    x.restore();
    // a caption line above the phone (e.g. "POV: jam 9 malam")
    if (s.layar) { const Ls = linesOf(s.layar, true), sz = fit(Ls, 900, 70, 44); words(Ls, top - 80 * S, sz, () => 1); }
    x.restore();
  } else {   // poin: optional big number, then the words
    let cy = H * .45;
    if (s.nomor) {
      const p = pop(); x.save(); x.translate(W / 2, H * .3); const sc = .7 + .3 * back(p); x.scale(sc, sc); x.globalAlpha = clamp(p * 3);
      x.fillStyle = GOLD; x.beginPath(); x.arc(0, 0, 92 * S, 0, 7); x.fill();
      x.fillStyle = NAVY; x.font = font(110); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(s.nomor), 0, 6 * S); x.restore();
      cy = H * .5;
    }
    const Ls = linesOf(s.layar, true), sz = fit(Ls, 900, 118, 58);
    words(Ls, cy, sz, k => pop(.05 + k * .07));
  }
  x.restore();
}

// progress segments + handle: a story-like bar invites watching to the end; the handle is small, not an ad band
function chrome(tt) {
  if (Q.has('sampul')) return;
  const n = SC.length, m = 90 * S, g = 10 * S, w = (W - 2 * m - g * (n - 1)) / n, y = 250 * S, h = 8 * S;
  SC.forEach((s, k) => {
    const f = clamp((tt - s.t0) / (s.t1 - s.t0));
    x.fillStyle = 'rgba(255,255,255,.3)'; rrect(m + k * (w + g), y, w, h, h / 2); x.fill();
    if (f > 0) { x.fillStyle = WHITE; rrect(m + k * (w + g), y, Math.max(h, w * f), h, h / 2); x.fill(); }
  });
  x.save(); x.globalAlpha = .8; x.fillStyle = WHITE; x.font = font(30, 'Sora', 600); x.textAlign = 'center'; x.textBaseline = 'top';
  x.fillText('@akadiva.app', W / 2, y + 30 * S); x.restore();
}

window.render = tt => {
  tt = clamp(tt, 0, DUR - 1e-3);
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'left';
  background(tt);
  scene(sceneAt(tt), tt);
  const s = sceneAt(tt), fl = s.i > 0 ? clamp(1 - (tt - s.t0) / .1) : 0;
  if (fl > 0) { x.fillStyle = `rgba(255,255,255,${.16 * fl})`; x.fillRect(0, 0, W, H); }
  chrome(tt);
};
window.DUR = DUR; window.EV = EV; window.SC = SC;
window.TEXTS = () => [];
window.render(+(Q.get('t') || 0));
window.READY = true;
