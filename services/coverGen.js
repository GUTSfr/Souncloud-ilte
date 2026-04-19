'use strict';
const { mulberry32, hashStr } = require('./musicGen');

const PALETTES = [
  ['#0f0c29','#302b63','#24243e','#f64f59'],
  ['#1a1a2e','#16213e','#0f3460','#e94560'],
  ['#0d0d0d','#1a1a1a','#ff6b6b','#feca57'],
  ['#2c3e50','#4ca1af','#c4e0e5','#ffffff'],
  ['#0f2027','#203a43','#2c5364','#00d2ff'],
  ['#360033','#0b8793','#f7971e','#ffd200'],
  ['#1f1c2c','#928dab','#c471ed','#f64f59'],
  ['#141e30','#243b55','#4facfe','#00f2fe'],
  ['#0a0a0a','#1c1c1c','#00b09b','#96c93d'],
  ['#2d1b69','#11998e','#38ef7d','#ffffff'],
  ['#1a0533','#6441a5','#2a0845','#ff6ec7'],
  ['#0d0d0d','#111111','#fc4a1a','#f7b733'],
];

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function trunc(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function lum(hex) {
  const c = hex.replace('#','');
  return 0.299 * parseInt(c.slice(0,2),16)/255 + 0.587 * parseInt(c.slice(2,4),16)/255 + 0.114 * parseInt(c.slice(4,6),16)/255;
}

function generateCoverSvg(title, artist, seed) {
  const rng = mulberry32(hashStr(`cov_${seed}_${title}`));
  const sz = 300;
  const pal = PALETTES[Math.floor(rng() * PALETTES.length)];
  const bg = pal[0], mid = pal[1], acc1 = pal[2], acc2 = pal[3];
  const textCol = lum(bg) < 0.4 ? '#ffffff' : '#000000';
  const subCol = acc2 === '#ffffff' ? '#eeeeee' : acc2;

  const pat = Math.floor(rng() * 7);
  let art = '';

  if (pat === 0) {
    // Gradient mesh + circles
    art = `<defs>
      <radialGradient id="g1" cx="${(0.3+rng()*0.4).toFixed(2)}" cy="${(0.3+rng()*0.4).toFixed(2)}" r="0.7">
        <stop offset="0%" stop-color="${acc1}" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="g2" cx="${(0.3+rng()*0.4).toFixed(2)}" cy="${(0.3+rng()*0.4).toFixed(2)}" r="0.6">
        <stop offset="0%" stop-color="${acc2}" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${sz}" height="${sz}" fill="${bg}"/>
    <rect width="${sz}" height="${sz}" fill="${mid}" opacity="0.5"/>
    <rect width="${sz}" height="${sz}" fill="url(#g1)"/>
    <rect width="${sz}" height="${sz}" fill="url(#g2)"/>`;
    // Floating circles
    for (let i = 0; i < 4; i++) {
      const cx = rng() * sz, cy = rng() * sz * 0.7, r = 20 + rng() * 60;
      const c = i % 2 === 0 ? acc1 : acc2;
      art += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r.toFixed(0)}" fill="${c}" opacity="${(0.15+rng()*0.25).toFixed(2)}"/>`;
    }
  } else if (pat === 1) {
    // Geometric lines/grid
    art = `<rect width="${sz}" height="${sz}" fill="${bg}"/>`;
    const cols = 6 + Math.floor(rng() * 6);
    const step = sz / cols;
    for (let i = 0; i <= cols; i++) {
      const x = i * step;
      art += `<line x1="${x.toFixed(0)}" y1="0" x2="${x.toFixed(0)}" y2="${sz}" stroke="${acc1}" stroke-width="0.5" opacity="0.3"/>`;
    }
    for (let i = 0; i <= cols; i++) {
      const y = i * step;
      art += `<line x1="0" y1="${y.toFixed(0)}" x2="${sz}" y2="${y.toFixed(0)}" stroke="${acc2}" stroke-width="0.5" opacity="0.3"/>`;
    }
    // Big diagonal accent
    const cx = sz/2, cy = sz*0.38, r = 55 + rng() * 30;
    art += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(0)}" fill="none" stroke="${acc1}" stroke-width="3" opacity="0.8"/>`;
    art += `<circle cx="${cx}" cy="${cy}" r="${(r*0.6).toFixed(0)}" fill="${acc1}" opacity="0.2"/>`;
  } else if (pat === 2) {
    // Vinyl record style
    art = `<rect width="${sz}" height="${sz}" fill="${bg}"/>`;
    const cx = sz/2, cy = sz*0.40;
    art += `<circle cx="${cx}" cy="${cy}" r="85" fill="${mid}"/>`;
    for (let r2 = 75; r2 > 20; r2 -= 8) {
      art += `<circle cx="${cx}" cy="${cy}" r="${r2}" fill="none" stroke="${acc1}" stroke-width="0.5" opacity="${(0.1+r2/200).toFixed(2)}"/>`;
    }
    art += `<circle cx="${cx}" cy="${cy}" r="22" fill="${acc1}" opacity="0.9"/>`;
    art += `<circle cx="${cx}" cy="${cy}" r="7" fill="${bg}"/>`;
    art += `<circle cx="${cx}" cy="${cy}" r="3" fill="${acc2}"/>`;
  } else if (pat === 3) {
    // Abstract waves
    art = `<rect width="${sz}" height="${sz}" fill="${bg}"/>`;
    for (let y = 0; y < sz * 0.72; y += 12) {
      const amp = 8 + rng() * 18;
      const freq = 0.015 + rng() * 0.03;
      const phase = rng() * Math.PI * 2;
      let d = `M 0 ${y}`;
      for (let x = 0; x <= sz; x += 4) {
        d += ` L ${x} ${(y + Math.sin(x * freq + phase) * amp).toFixed(1)}`;
      }
      const c = rng() < 0.5 ? acc1 : acc2;
      art += `<path d="${d}" stroke="${c}" stroke-width="1.2" fill="none" opacity="${(0.2+rng()*0.4).toFixed(2)}"/>`;
    }
  } else if (pat === 4) {
    // Linear gradient + big star/burst
    art = `<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="50%" stop-color="${mid}"/>
      <stop offset="100%" stop-color="${acc1}" stop-opacity="0.8"/>
    </linearGradient></defs>
    <rect width="${sz}" height="${sz}" fill="url(#lg)"/>`;
    // Star
    const cx = sz/2, cy = sz*0.38, pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i/10)*Math.PI*2 - Math.PI/2;
      const r = i%2===0 ? 60 : 28;
      pts.push(`${(cx+Math.cos(a)*r).toFixed(1)},${(cy+Math.sin(a)*r).toFixed(1)}`);
    }
    art += `<polygon points="${pts.join(' ')}" fill="${acc2}" opacity="0.85"/>`;
  } else if (pat === 5) {
    // Dark gradient + sound bars
    art = `<defs><linearGradient id="lg2" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="${mid}"/>
    </linearGradient></defs>
    <rect width="${sz}" height="${sz}" fill="url(#lg2)"/>`;
    const bars = 11;
    const bw = 14, gap = 8;
    const totalW = bars*(bw+gap);
    const sx = (sz - totalW)/2;
    const cy2 = sz * 0.42;
    for (let i = 0; i < bars; i++) {
      const h = 18 + Math.abs(Math.sin(i * 0.7 + rng()*0.5)) * 65;
      const x = sx + i*(bw+gap);
      const c = i%3===0 ? acc2 : acc1;
      art += `<rect x="${x.toFixed(0)}" y="${(cy2-h/2).toFixed(0)}" width="${bw}" height="${h.toFixed(0)}" rx="4" fill="${c}" opacity="0.9"/>`;
    }
  } else {
    // Noise texture + centered glowing orb
    art = `<rect width="${sz}" height="${sz}" fill="${bg}"/>`;
    for (let i = 0; i < 300; i++) {
      const x = rng()*sz, y = rng()*sz*0.72, s = 1+rng()*4;
      const c = rng()<0.5?acc1:acc2;
      art += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${s.toFixed(0)}" height="${s.toFixed(0)}" fill="${c}" opacity="${(0.05+rng()*0.2).toFixed(2)}"/>`;
    }
    art += `<defs><radialGradient id="orb"><stop offset="0%" stop-color="${acc1}" stop-opacity="0.9"/><stop offset="100%" stop-color="${bg}" stop-opacity="0"/></radialGradient></defs>`;
    art += `<circle cx="${sz/2}" cy="${sz*0.38}" r="70" fill="url(#orb)"/>`;
  }

  // Label bar at bottom
  const safeTitle = esc(trunc(title.toUpperCase(), 20));
  const safeArtist = esc(trunc(artist.toUpperCase(), 22));
  const tfs = safeTitle.length > 14 ? 13 : 16;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">
  ${art}
  <rect x="0" y="${sz*0.72}" width="${sz}" height="${sz*0.28}" fill="${bg}" opacity="0.92"/>
  <rect x="0" y="${sz*0.72}" width="${sz}" height="2" fill="${acc1}"/>
  <text x="${sz/2}" y="${(sz*0.81).toFixed(0)}" text-anchor="middle" dominant-baseline="middle"
    font-family="'Arial Black',Arial,sans-serif" font-size="${tfs}" font-weight="900" letter-spacing="1.5"
    fill="${textCol}">${safeTitle}</text>
  <text x="${sz/2}" y="${(sz*0.91).toFixed(0)}" text-anchor="middle" dominant-baseline="middle"
    font-family="Arial,sans-serif" font-size="10" letter-spacing="2.5" font-weight="400"
    fill="${subCol}">${safeArtist}</text>
</svg>`;
}

module.exports = { generateCoverSvg };
