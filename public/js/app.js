'use strict';

const S = {
  locale: 'en', seed: 0, likes: 0,
  page: 1, totalPages: 100, view: 'table',
  songs: [], expanded: null,
  gPage: 1, gLoading: false, gDone: false, gSongs: [],
  audio: null, audioIdx: null, audioPlaying: false,
};

const $ = id => document.getElementById(id);
const localeSelect = $('localeSelect');
const seedInput = $('seedInput');
const randomBtn = $('randomBtn');
const likesSlider = $('likesSlider');
const likesVal = $('likesVal');
const btnTable = $('btnTable');
const btnGallery = $('btnGallery');
const tableView = $('tableView');
const galleryView = $('galleryView');
const tableBody = $('tableBody');
const pagination = $('pagination');
const galleryGrid = $('galleryGrid');
const gallerySentinel = $('gallerySentinel');

// ── Init ──────────────────────────────────────────────────────────────────
async function init() {
  // Random seed on first load
  S.seed = Math.floor(Math.random() * 900000000) + 100000000;
  seedInput.value = S.seed;
  likesSlider.value = 0;

  const res = await fetch('/api/locales');
  const list = await res.json();
  localeSelect.innerHTML = list.map(l => `<option value="${l.key}">${l.name}</option>`).join('');
  localeSelect.value = S.locale;

  await loadTable();
  setupInfiniteScroll();
}

// ── API ───────────────────────────────────────────────────────────────────
async function fetchSongs(page) {
  const r = await fetch(`/api/songs?locale=${S.locale}&seed=${S.seed}&page=${page}&likes=${S.likes}`);
  return r.json();
}

// ── TABLE ─────────────────────────────────────────────────────────────────
async function loadTable() {
  collapse();
  tableBody.innerHTML = `<tr><td colspan="7"><div class="spinner"><div class="spin-ring"></div>Loading…</div></td></tr>`;
  try {
    const data = await fetchSongs(S.page);
    S.songs = data.songs;
    renderTable();
    renderPagination();
  } catch {
    tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:#555">Failed to load. Please try again.</td></tr>`;
  }
}

function renderTable() {
  tableBody.innerHTML = S.songs.map(s => rowHtml(s)).join('');
  tableBody.querySelectorAll('.song-row').forEach(row => {
    row.addEventListener('click', () => toggleExpand(+row.dataset.idx));
  });
}

function rowHtml(s) {
  const single = s.album === 'Single';
  const lk = s.likes > 0
    ? `<span class="likes-badge"><svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><path d="M8 14l-1.4-1.3C2.4 9.1 0 7 0 4.5 0 2.4 1.9.5 4 .5c1.3 0 2.5.6 3.3 1.5l.7.8.7-.8C9.5 1.1 10.7.5 12 .5c2.1 0 4 1.9 4 4 0 2.5-2.4 4.6-6.6 8.2L8 14z"/></svg>${s.likes}</span>`
    : `<span style="color:#444;font-size:12px">—</span>`;
  return `<tr class="song-row" data-idx="${s.index}">
    <td><span class="expand-icon"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg></span></td>
    <td><span class="idx">${s.index}</span></td>
    <td><span class="song-name">${x(s.title)}</span></td>
    <td><span class="artist-name">${x(s.artist)}</span></td>
    <td><span class="album-name${single?' single':''}">${x(s.album)}</span></td>
    <td><span class="genre-tag">${x(s.genre)}</span></td>
    <td>${lk}</td>
  </tr>`;
}

function toggleExpand(idx) {
  if (S.expanded === idx) { collapse(); return; }
  collapse();
  S.expanded = idx;
  const song = S.songs.find(s => s.index === idx);
  if (!song) return;
  const row = tableBody.querySelector(`.song-row[data-idx="${idx}"]`);
  if (!row) return;
  row.classList.add('expanded');

  const expRow = document.createElement('tr');
  expRow.className = 'expand-row';
  expRow.dataset.for = idx;
  expRow.innerHTML = `<td colspan="7">${expandHtml(song)}</td>`;
  row.after(expRow);

  loadCover(expRow.querySelector('.cover-img'), song);
  wirePlayer(expRow, song);
  expRow.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      expRow.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      expRow.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      expRow.querySelector(`.tab-content[data-tab="${btn.dataset.tab}"]`).classList.add('active');
    });
  });
}

function expandHtml(s) {
  const lyrHtml = s.lyrics.map((l, i) => {
    if (!l) return `<p data-line="${i}">&nbsp;</p>`;
    if (l.startsWith('*') && l.endsWith('*'))
      return `<p data-line="${i}"><em>${x(l.slice(1,-1))}</em></p>`;
    return `<p data-line="${i}">${x(l)}</p>`;
  }).join('');

  const single = s.album === 'Single';
  const albumLine = single ? `<em>Single</em>` : `from <strong>${x(s.album)}</strong>`;

  return `<div class="expand-content">
    <div class="cover-area">
      <div class="cover-img"></div>
      <span class="likes-badge" style="margin-top:6px">
        <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><path d="M8 14l-1.4-1.3C2.4 9.1 0 7 0 4.5 0 2.4 1.9.5 4 .5c1.3 0 2.5.6 3.3 1.5l.7.8.7-.8C9.5 1.1 10.7.5 12 .5c2.1 0 4 1.9 4 4 0 2.5-2.4 4.6-6.6 8.2L8 14z"/></svg>
        ${s.likes} like${s.likes!==1?'s':''}
      </span>
    </div>
    <div class="song-details">
      <div class="detail-title">${x(s.title)}</div>
      <div class="detail-meta">${albumLine} · <strong>${x(s.artist)}</strong></div>
      <div class="detail-sub">${x(s.label)}, ${s.year} · ${x(s.genre)}</div>
      <div class="audio-player">
        <button class="play-btn" data-seed="${s.audioSeed}" data-idx="${s.index}">
          <svg class="ico-play" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21"/></svg>
          <svg class="ico-pause" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="display:none"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          <svg class="ico-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:none;animation:spin .7s linear infinite"><circle cx="12" cy="12" r="10"/><line x1="12" y1="2" x2="12" y2="6"/></svg>
        </button>
        <div class="progress-bar" data-idx="${s.index}"><div class="progress-fill"></div></div>
        <span class="time-disp">0:00 / 0:25</span>
      </div>
      <div class="tabs">
        <button class="tab-btn active" data-tab="review">Review</button>
        <button class="tab-btn" data-tab="lyrics">Lyrics</button>
      </div>
      <div class="tab-content active" data-tab="review">
        <p class="review-text">${x(s.review)}</p>
      </div>
      <div class="tab-content" data-tab="lyrics">
        <div class="lyrics-box" data-idx="${s.index}">${lyrHtml}</div>
      </div>
    </div>
  </div>`;
}

function collapse() {
  if (S.expanded !== null) {
    const row = tableBody.querySelector(`.song-row[data-idx="${S.expanded}"]`);
    if (row) row.classList.remove('expanded');
    const er = tableBody.querySelector(`.expand-row[data-for="${S.expanded}"]`);
    if (er) er.remove();
    S.expanded = null;
  }
  stopAudio();
}

// ── COVER ─────────────────────────────────────────────────────────────────
function loadCover(el, song) {
  el.innerHTML = `<div class="spin-ring" style="margin:auto;margin-top:45px"></div>`;
  fetch(`/api/cover/${song.coverSeed}?title=${encodeURIComponent(song.title)}&artist=${encodeURIComponent(song.artist)}`)
    .then(r => r.text())
    .then(svg => { el.innerHTML = svg; })
    .catch(() => { el.innerHTML = '<div style="width:100%;height:100%;background:#1a1a1a"></div>'; });
}

// ── AUDIO ─────────────────────────────────────────────────────────────────
function wirePlayer(container, song) {
  const btn = container.querySelector('.play-btn');
  const bar = container.querySelector('.progress-bar');
  const fill = container.querySelector('.progress-fill');
  const time = container.querySelector('.time-disp');

  btn.addEventListener('click', async () => {
    if (S.audioIdx === song.index && S.audioPlaying) { pauseAudio(btn); return; }
    if (S.audioIdx === song.index && S.audio && !S.audioPlaying) { resumeAudio(btn); return; }
    await startAudio(song, btn, fill, time);
  });

  bar.addEventListener('click', e => {
    if (!S.audio) return;
    const r = bar.getBoundingClientRect();
    S.audio.currentTime = ((e.clientX - r.left) / r.width) * S.audio.duration;
  });
}

async function startAudio(song, btn, fill, time) {
  stopAudio();
  btn.querySelector('.ico-play').style.display = 'none';
  btn.querySelector('.ico-spin').style.display = '';
  btn.classList.add('loading');

  const audio = new Audio(`/api/audio/${song.audioSeed}`);
  S.audio = audio; S.audioIdx = song.index;

  audio.addEventListener('canplay', () => {
    btn.querySelector('.ico-spin').style.display = 'none';
    btn.querySelector('.ico-pause').style.display = '';
    btn.classList.remove('loading');
    audio.play();
    S.audioPlaying = true;
  });

  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    fill.style.width = pct + '%';
    time.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
    syncLyrics(song, audio.currentTime, audio.duration);
  });

  audio.addEventListener('ended', () => {
    btn.querySelector('.ico-pause').style.display = 'none';
    btn.querySelector('.ico-play').style.display = '';
    fill.style.width = '0%';
    S.audioPlaying = false;
  });

  audio.addEventListener('error', () => {
    btn.querySelector('.ico-spin').style.display = 'none';
    btn.querySelector('.ico-play').style.display = '';
    btn.classList.remove('loading');
  });

  audio.load();
}

function pauseAudio(btn) {
  if (S.audio) { S.audio.pause(); S.audioPlaying = false; }
  btn.querySelector('.ico-pause').style.display = 'none';
  btn.querySelector('.ico-play').style.display = '';
}
function resumeAudio(btn) {
  if (S.audio) { S.audio.play(); S.audioPlaying = true; }
  btn.querySelector('.ico-play').style.display = 'none';
  btn.querySelector('.ico-pause').style.display = '';
}
function stopAudio() {
  if (S.audio) { S.audio.pause(); S.audio.src = ''; S.audio = null; }
  S.audioIdx = null; S.audioPlaying = false;
}

function syncLyrics(song, cur, dur) {
  const box = document.querySelector(`.lyrics-box[data-idx="${song.index}"]`);
  if (!box) return;
  const lines = [...box.querySelectorAll('p[data-line]')].filter(l => l.textContent.trim() !== '\u00A0');
  if (!lines.length) return;
  const active = Math.floor((cur / dur) * lines.length);
  lines.forEach((l, i) => l.classList.toggle('lyr-active', i === active));
  if (lines[active]) lines[active].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function fmt(s) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

// ── PAGINATION ─────────────────────────────────────────────────────────────
function renderPagination() {
  const p = S.page, t = S.totalPages;
  let pages = [];
  if (t <= 7) { pages = Array.from({length:t},(_,i)=>i+1); }
  else {
    pages = [1];
    if (p > 3) pages.push('…');
    for (let i = Math.max(2,p-1); i <= Math.min(t-1,p+1); i++) pages.push(i);
    if (p < t-2) pages.push('…');
    pages.push(t);
  }
  pagination.innerHTML = [
    `<button class="page-btn" onclick="gp(${p-1})" ${p<=1?'disabled':''}>«</button>`,
    ...pages.map(pg => pg==='…'
      ? `<button class="page-btn" disabled style="border:none;background:transparent">…</button>`
      : `<button class="page-btn${pg===p?' active':''}" onclick="gp(${pg})">${pg}</button>`
    ),
    `<button class="page-btn" onclick="gp(${p+1})" ${p>=t?'disabled':''}>»</button>`,
  ].join('');
}

function gp(page) {
  if (page < 1 || page > S.totalPages) return;
  S.page = page;
  loadTable();
  window.scrollTo({top:0,behavior:'smooth'});
}
window.gp = gp;

// ── GALLERY ───────────────────────────────────────────────────────────────
function resetGallery() {
  S.gPage = 1; S.gSongs = []; S.gDone = false; S.gLoading = false;
  galleryGrid.innerHTML = '';
  galleryGrid.appendChild(gallerySentinel);
  window.scrollTo(0, 0);
}

async function loadGalleryPage() {
  if (S.gLoading || S.gDone) return;
  S.gLoading = true;
  showGallerySpinner(true);
  try {
    const data = await fetchSongs(S.gPage);
    S.gSongs.push(...data.songs);
    renderGalleryBatch(data.songs);
    S.gPage++;
    if (data.songs.length < 10) S.gDone = true;
  } catch {}
  S.gLoading = false;
  showGallerySpinner(false);
}

function renderGalleryBatch(songs) {
  for (const s of songs) {
    const card = document.createElement('div');
    card.className = 'gallery-card';
    const lk = s.likes > 0 ? `<span class="likes-badge"><svg width="9" height="9" viewBox="0 0 16 16" fill="currentColor"><path d="M8 14l-1.4-1.3C2.4 9.1 0 7 0 4.5 0 2.4 1.9.5 4 .5c1.3 0 2.5.6 3.3 1.5l.7.8.7-.8C9.5 1.1 10.7.5 12 .5c2.1 0 4 1.9 4 4 0 2.5-2.4 4.6-6.6 8.2L8 14z"/></svg>${s.likes}</span>` : '';
    card.innerHTML = `
      <div class="gallery-cover" data-seed="${s.coverSeed}" data-t="${encodeURIComponent(s.title)}" data-a="${encodeURIComponent(s.artist)}">
        <div class="spin-ring" style="margin:auto;margin-top:30%"></div>
      </div>
      <div class="gallery-info">
        <div class="g-idx">#${s.index}</div>
        <div class="g-title">${x(s.title)}</div>
        <div class="g-artist">${x(s.artist)}</div>
        <div class="g-footer"><span class="g-genre">${x(s.genre)}</span>${lk}</div>
      </div>`;
    galleryGrid.insertBefore(card, gallerySentinel);

    // Lazy load cover
    const coverEl = card.querySelector('.gallery-cover');
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        const url = `/api/cover/${coverEl.dataset.seed}?title=${coverEl.dataset.t}&artist=${coverEl.dataset.a}`;
        fetch(url).then(r=>r.text()).then(svg=>{coverEl.innerHTML=svg;}).catch(()=>{coverEl.innerHTML='';});
        io.disconnect();
      }
    });
    io.observe(coverEl);
  }
}

function showGallerySpinner(show) {
  const ex = galleryGrid.querySelector('.gspinner');
  if (show && !ex) {
    const el = document.createElement('div');
    el.className = 'spinner gspinner';
    el.style.gridColumn = '1 / -1';
    el.innerHTML = '<div class="spin-ring"></div><span>Loading more…</span>';
    galleryGrid.insertBefore(el, gallerySentinel);
  } else if (!show && ex) ex.remove();
}

function setupInfiniteScroll() {
  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && S.view === 'gallery') loadGalleryPage();
  }, { rootMargin: '300px' });
  io.observe(gallerySentinel);
}

// ── VIEW TOGGLE ───────────────────────────────────────────────────────────
function setView(v) {
  S.view = v;
  btnTable.classList.toggle('active', v === 'table');
  btnGallery.classList.toggle('active', v === 'gallery');
  tableView.style.display = v === 'table' ? 'block' : 'none';
  galleryView.style.display = v === 'gallery' ? 'block' : 'none';
  if (v === 'gallery' && !S.gSongs.length) { resetGallery(); loadGalleryPage(); }
}

// ── EVENT HANDLERS ────────────────────────────────────────────────────────
function onParamsChange() {
  S.page = 1;
  stopAudio();
  loadTable();
  resetGallery();
  if (S.view === 'gallery') loadGalleryPage();
}

localeSelect.addEventListener('change', () => { S.locale = localeSelect.value; onParamsChange(); });

let seedTimer;
seedInput.addEventListener('input', () => {
  clearTimeout(seedTimer);
  seedTimer = setTimeout(() => {
    const v = parseInt(seedInput.value);
    if (!isNaN(v) && v > 0) { S.seed = v; onParamsChange(); }
  }, 500);
});

randomBtn.addEventListener('click', () => {
  S.seed = Math.floor(Math.random() * 900000000) + 100000000;
  seedInput.value = S.seed;
  onParamsChange();
});

likesSlider.addEventListener('input', () => {
  S.likes = parseFloat(likesSlider.value);
  likesVal.textContent = S.likes % 1 === 0 ? S.likes : S.likes.toFixed(1);
  // Reload only likes — titles unchanged because seed is same
  loadTable();
  if (S.view === 'gallery') { resetGallery(); loadGalleryPage(); }
});

btnTable.addEventListener('click', () => setView('table'));
btnGallery.addEventListener('click', () => setView('gallery'));

// ── Helper ────────────────────────────────────────────────────────────────
function x(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

init();
