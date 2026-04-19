'use strict';

const locales = require('../data/locales');
const { mulberry32, hashStr } = require('./musicGen');

function rngFor(seed) {
  const r = mulberry32(seed >>> 0);
  return {
    next: () => r(),
    int: (a, b) => a + Math.floor(r() * (b - a + 1)),
    pick: arr => arr[Math.floor(r() * arr.length)],
    bool: p => r() < p,
  };
}

function recordSeed(userSeed, pageNum, idx) {
  const s = ((BigInt(userSeed) * 6364136223846793005n + BigInt(pageNum) * 1442695040888963407n + BigInt(idx + 1)) & 0xFFFFFFFFFFFFFFFFn);
  return Number(s & 0xFFFFFFFFn);
}

function generateLikes(seed, avg) {
  if (avg === 0) return 0;
  if (avg >= 10) return 10;
  const r = mulberry32(hashStr(`lk_${seed}`));
  const floor = Math.floor(avg);
  const frac = avg - floor;
  return Math.min(10, floor + (r() < frac ? 1 : 0));
}

function buildArtist(rng, loc) {
  if (rng.bool(0.42)) return rng.pick(loc.bandNames);
  const first = rng.pick(loc.firstNames);
  const last = rng.pick(loc.lastNames);
  return `${first} ${last}`;
}

function buildReview(rng, loc) {
  return `${rng.pick(loc.reviewStarts)} ${rng.pick(loc.reviewMids)} ${rng.pick(loc.reviewEnds)}`;
}

function buildLyrics(rng, loc) {
  const lines = [];
  const count = rng.int(2, 3);
  for (let v = 0; v < count; v++) {
    lines.push(rng.pick(loc.lyricLines));
    lines.push(rng.pick(loc.lyricLines));
    if (v === 0) {
      lines.push(`*${rng.pick(loc.lyricLines)}*`);
      lines.push(`*${rng.pick(loc.lyricLines)}*`);
    } else {
      lines.push(rng.pick(loc.lyricLines));
      lines.push(rng.pick(loc.lyricLines));
    }
    lines.push('');
  }
  return lines;
}

function generatePage(localeKey, userSeed, pageNum, pageSize, avgLikes) {
  const loc = locales[localeKey] || locales.en;
  const songs = [];

  for (let i = 0; i < pageSize; i++) {
    const globalIdx = (pageNum - 1) * pageSize + i;
    const seed = recordSeed(userSeed, pageNum, i);
    const rng = rngFor(seed);

    const title = rng.pick(loc.songTitles);
    const artist = buildArtist(rng, loc);
    const album = rng.bool(0.25) ? 'Single' : rng.pick(loc.albumTitles);
    const genre = rng.pick(loc.genres);
    const label = rng.pick(loc.labels);
    const year = 1995 + rng.int(0, 29);
    const review = buildReview(rng, loc);
    const lyrics = buildLyrics(rng, loc);
    const likes = generateLikes(recordSeed(userSeed, pageNum, i + 50000), avgLikes);
    const audioSeed = recordSeed(userSeed, 0, globalIdx + 1);
    const coverSeed = seed;

    songs.push({ index: globalIdx + 1, title, artist, album, genre, label, year, review, lyrics, likes, audioSeed, coverSeed });
  }

  return songs;
}

module.exports = { generatePage };
