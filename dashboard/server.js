'use strict';
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { version } = require('../package.json');

const files = new Map([
  ['/', ['text/html', 'index.html']],
  ['/app.js', ['text/javascript', 'app.js']],
  ['/style.css', ['text/css', 'style.css']],
].map(([url, [type, file]]) => [url, [type, readFileSync(join(__dirname, file))]]));

function releases(request) {
  let expires = 0, cached;
  return () => {
    if (Date.now() >= expires) {
      expires = Date.now() + 300000;
      cached = Promise.resolve().then(async () => {
        const result = await request('https://api.github.com/repos/Cerberus-Bots/Cerberus-Music/releases/latest', {
          headers: { 'User-Agent': 'Cerberus-Music-Dashboard' }, signal: AbortSignal.timeout(4000),
        });
        if (!result.ok) return null;
        const release = await result.json();
        return String(release.tag_name).slice(0, 64);
      }).catch(() => null);
    }
    return cached;
  };
}

function createDashboard(client, origin, request = fetch) {
  const site = new URL(origin);
  if (site.protocol !== 'https:' || site.origin !== origin) throw Error('Expected an HTTPS origin without a trailing slash');
  const codes = new Map(), sessions = new Map(), trackIds = new WeakMap();
  const trackId = track => {
    if (!track || typeof track !== 'object') return null;
    if (!trackIds.has(track)) trackIds.set(track, randomBytes(12).toString('hex'));
    return trackIds.get(track);
  };
  const loopModes = new Set(['none', 'track', 'queue']);
  const integer = (value, min, max) => typeof value === 'string' && /^\d{1,12}$/.test(value) &&
    Number.isSafeInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
  const latest = releases(request);
  const cookie = '__Host-cerberus';
  function save(map, key, value, ttl) {
    for (const [id, item] of map) if (item.until <= Date.now()) map.delete(id);
    if (map.size >= 5000) map.delete(map.keys().next().value);
    map.set(key, { ...value, until: Date.now() + ttl });
  }
  function room({ guildId, userId, channel }) {
    const guild = client.guilds.cache.get(guildId);
    const player = client.riffy.players.get(guildId);
    const voice = guild?.voiceStates.cache;
    if (!client.isReady() || !guild?.available || !player?.voiceChannel ||
        player.voiceChannel !== channel || voice.get(userId)?.channelId !== channel ||
        voice.get(client.user.id)?.channelId !== channel) return null;
    return { player, guild };
  }
  function pair(guildId, userId) {
    const scope = { guildId, userId, channel: client.riffy.players.get(guildId)?.voiceChannel };
    if (!room(scope)) return null;
    const code = randomBytes(16).toString('hex');
    save(codes, code, scope, 90000);
    return code;
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; media-src 'self' blob:");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    function send(status, data = {}) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    }
    try {
      const path = req.url;
      if (req.headers.host !== site.host) return send(403);
      if (req.method === 'GET' && files.has(path)) {
        const [type, body] = files.get(path);
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
        return res.end(body);
      }
      if (req.method !== 'POST' || req.headers.origin !== origin ||
          req.headers['x-cerberus'] !== '1') return send(403);
      const id = req.headers.cookie?.match(/(?:^|; *)__Host-cerberus=([a-f0-9]{64})(?:;|$)/)?.[1];
      const setCookie = (value, age) => res.setHeader('Set-Cookie',
        cookie + '=' + value + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age);
      if (path === '/api/pair') {
        const code = req.headers['x-pair-code'];
        const scope = codes.get(code);
        codes.delete(code);
        if (!scope || scope.until <= Date.now() || !room(scope)) return send(401);
        const token = randomBytes(32).toString('hex');
        sessions.delete(id);
        save(sessions, token, scope, 3600000);
        setCookie(token, 3600);
        return send(200);
      }
      const session = sessions.get(id);
      const active = session && session.until > Date.now() && room(session);
      if (!active || path === '/api/logout') {
        sessions.delete(id);
        setCookie('', 0);
        return send(path === '/api/logout' ? 200 : 401);
      }
      const { player, guild } = active;
      if (path === '/api/release') return send(200, { version, latest: await latest() });
      if (path === '/api/state') {
        const info = player.current?.info;
        return send(200, {
          guild: guild.name, channel: guild.channels.cache.get(session.channel)?.name,
          title: info?.title, artist: info?.author, paused: !!player.paused,
          position: Number.isFinite(player.position) ? Math.max(0, player.position) : 0,
          duration: info?.isStream || !Number.isFinite(info?.length) ? 0 : Math.max(0, info.length),
          seekable: !!info && !info.isStream && info.isSeekable !== false && Number.isFinite(info.length) && info.length > 0,
          trackId: trackId(player.current), source: info?.sourceName, volume: Number.isFinite(player.volume) ? Math.max(0, Math.min(100, player.volume)) : 100,
          loop: loopModes.has(player.loop) ? player.loop : 'none',
          count: player.queue.length, queue: player.queue.slice(0, 25).map(t => ({ title: t.info?.title || 'Unknown', artist: t.info?.author || '' })),
        });
      }
      if (!['/api/pause', '/api/resume', '/api/skip', '/api/seek', '/api/volume', '/api/repeat'].includes(path)) return send(404);
      const expected = req.headers['x-track-id'];
      if (!player.current || (expected && expected !== trackId(player.current))) return send(409);
      const raw = req.headers['x-player-value'];
      const info = player.current.info;
      if (path === '/api/seek') {
        if (!expected) return send(400);
        if (!info || info.isStream || info.isSeekable === false || !Number.isFinite(info.length) ||
            info.length <= 0 || !integer(raw, 0, Math.floor(info.length))) return send(400);
      }
      if (path === '/api/volume' && !integer(raw, 0, 100)) return send(400);
      if (path === '/api/repeat' && !loopModes.has(raw)) return send(400);
      if (player.dashboardUntil > Date.now()) return send(409);
      player.dashboardUntil = Date.now() + 1200;
      if (path === '/api/skip') await player.stop();
      else if (path === '/api/seek') await player.seek(Number(raw));
      else if (path === '/api/volume') await player.setVolume(Number(raw));
      else if (path === '/api/repeat') await player.setLoop(raw);
      else await player.pause(path === '/api/pause');
      send(200);
    } catch {
      send(500);
    }
  });
  server.on('listening', () => { client.musicDashboard = { origin, pair }; });
  server.on('close', () => { delete client.musicDashboard; });
  return server;
}

function start(client, env) {
  try {
    const server = createDashboard(client, env.MUSIC_WEB_ORIGIN);
    server.on('error', err => console.error('[Dashboard]', err.code));
    server.listen(Number(env.MUSIC_WEB_PORT || 8787), env.MUSIC_WEB_HOST || '127.0.0.1');
    server.unref();
  } catch (error) {
    console.error('[Dashboard] Check MUSIC_WEB_ORIGIN and port settings.');
  }
}
module.exports = { createDashboard, start };
