'use strict';
const express = require('express');
const path = require('path');
const { generatePage } = require('./services/dataGen');
const { generateSong } = require('./services/musicGen');
const { generateCoverSvg } = require('./services/coverGen');
const locales = require('./data/locales');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Song cache
const cache = new Map();
function getSong(seed) {
  if (cache.has(seed)) return cache.get(seed);
  const buf = generateSong(seed, 25);
  if (cache.size >= 40) cache.delete(cache.keys().next().value);
  cache.set(seed, buf);
  return buf;
}

app.get('/api/locales', (req, res) => {
  res.json(Object.entries(locales).map(([k, v]) => ({ key: k, name: v.name })));
});

app.get('/api/songs', (req, res) => {
  const locale = req.query.locale || 'en';
  const seed = parseInt(req.query.seed) || 42;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const likes = Math.min(10, Math.max(0, parseFloat(req.query.likes) || 0));
  if (!locales[locale]) return res.status(400).json({ error: 'Unknown locale' });
  const songs = generatePage(locale, seed, page, 10, likes);
  res.json({ page, songs });
});

app.get('/api/audio/:seed', (req, res) => {
  try {
    const wav = getSong(parseInt(req.params.seed) || 1);
    res.set({ 'Content-Type': 'audio/wav', 'Content-Length': wav.length, 'Cache-Control': 'public,max-age=86400' });
    res.send(wav);
  } catch (e) { res.status(500).end(); }
});

app.get('/api/cover/:seed', (req, res) => {
  try {
    const svg = generateCoverSvg(req.query.title || 'Unknown', req.query.artist || 'Unknown', parseInt(req.params.seed) || 1);
    res.set({ 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public,max-age=86400' });
    res.send(svg);
  } catch (e) { res.status(500).end(); }
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`🎵 SoundCloud Lite → http://localhost:${PORT}`));
