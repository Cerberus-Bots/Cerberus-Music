const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { request } = require('node:http');
const { createDashboard } = require('../dashboard/server');

test('Discord pairing, isolation, playback, release cache and revocation', async t => {
  const voice = new Map(['listener','bot'].map(id => [id, { channelId: 'room' }]));
  const guild = { available: true, name: 'A', voiceStates: { cache: voice }, channels: { cache: new Map() } };
  const player = {
    voiceChannel: 'room', current: { info: { title: 'Track', author: 'Demo artist', length: 120000, isSeekable: true, sourceName: 'test' } },
    queue: [{ info: { title: 'Next track', author: 'Another artist' } }], position: 0, volume: 75, loop: 'none',
    pause(value) { this.paused = value; }, stop() { this.skipped = true; },
    seek(value) { this.position = value; }, setVolume(value) { this.volume = value; }, setLoop(value) { this.loop = value; },
  };
  const client = {
    isReady: () => true, user: { id: 'bot' },
    guilds: { cache: new Map([['a', guild]]) },
    riffy: { players: new Map([['a', player]]) },
  };
  let calls = 0;
  const server = createDashboard(client, 'https://music.test', async () => {
    calls++;
    return { ok: true, json: async () => ({ tag_name: 'v3' }) };
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  let cookie = '';
  function post(action, headers = {}) {
    return new Promise((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port: server.address().port, method: 'POST', path: '/api/' + action,
        headers: { host: 'music.test', origin: 'https://music.test', 'x-cerberus': '1', cookie, ...headers },
      }, res => {
        let data = '';
        res.on('data', part => data += part);
        res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data), headers: res.headers }));
      });
      req.on('error', reject);
      req.end();
    });
  }
  const pair = client.musicDashboard.pair;
  assert.equal(pair('a', 'other'), null);
  assert.equal(pair('b', 'listener'), null);
  assert.equal((await post('state')).status, 401);
  const headers = { 'x-pair-code': pair('a', 'listener') };
  const login = await post('pair', headers);
  assert.equal(login.status, 200);
  cookie = login.headers['set-cookie'][0].split(';')[0];
  assert.equal((await post('pair', headers)).status, 401);
  const firstState = (await post('state')).data;
  assert.equal(firstState.title, 'Track');
  assert.equal(firstState.artist, 'Demo artist');
  assert.equal(firstState.volume, 75);
  assert.equal(firstState.seekable, true);
  assert.deepEqual(firstState.queue, [{ title: 'Next track', artist: 'Another artist' }]);
  assert.match(firstState.trackId, /^[a-f0-9]{24}$/);
  const track = { 'x-track-id': firstState.trackId };
  const value = n => ({ ...track, 'x-player-value': String(n) });
  assert.equal((await post('seek', { 'x-player-value': '1000' })).status, 400);
  assert.equal((await post('seek', value(-1))).status, 400);
  assert.equal((await post('seek', value(120001))).status, 400);
  assert.equal((await post('seek', value('1e3'))).status, 400);
  assert.equal((await post('seek', { ...value(1000), 'x-track-id': 'stale' })).status, 409);
  assert.equal((await post('seek', value(30000))).status, 200);
  assert.equal(player.position, 30000);
  assert.equal((await post('volume', value(60))).status, 409);
  player.dashboardUntil = 0;
  assert.equal((await post('volume', value(101))).status, 400);
  assert.equal((await post('volume', value(60))).status, 200);
  assert.equal(player.volume, 60);
  player.dashboardUntil = 0;
  assert.equal((await post('repeat', value('illegal'))).status, 400);
  assert.equal((await post('repeat', value('queue'))).status, 200);
  assert.equal(player.loop, 'queue');
  player.dashboardUntil = 0;
  player.current.info.isStream = true;
  assert.equal((await post('state')).data.seekable, false);
  assert.equal((await post('seek', value(5000))).status, 400);
  player.current.info.isStream = false;
  player.current = { info: { title: 'New track', length: 10000 } };
  assert.notEqual((await post('state')).data.trackId, firstState.trackId);
  assert.equal((await post('skip', track)).status, 409);
  assert.equal((await post('seek', value(1000))).status, 409);
  assert.equal(player.position, 30000);
  assert.equal((await post('skip', { origin: 'https://other.test' })).status, 403);
  assert.equal((await post('b/skip')).status, 404);
  assert.equal((await post('pause')).status, 200);
  assert.equal(player.paused, true);
  assert.equal((await post('skip')).status, 409);
  player.dashboardUntil = 0;
  await post('resume');
  assert.equal(player.paused, false);
  player.dashboardUntil = 0;
  await post('skip');
  assert.equal(player.skipped, true);
  assert.equal((await post('release')).data.latest, 'v3');
  await post('release');
  assert.equal(calls, 1);
  await post('logout');
  assert.equal((await post('state')).status, 401);
  cookie = (await post('pair', { 'x-pair-code': pair('a', 'listener') })).headers['set-cookie'][0].split(';')[0];
  voice.delete('listener');
  assert.equal((await post('skip')).status, 401);
  assert.equal((await post('volume', { 'x-player-value': '10' })).status, 401);
  voice.set('listener', { channelId: 'room' });
  assert.equal((await post('state')).status, 401);
});

test('Listening Station controls are scoped to Discord; local playlist uses only browser object URLs', async t => {
  const { JSDOM } = require('jsdom');
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const html = readFileSync(join(__dirname, '../dashboard/index.html'), 'utf8');
  const script = readFileSync(join(__dirname, '../dashboard/app.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://music.test', runScripts: 'outside-only' });
  const { window } = dom;
  t.after(() => window.close());
  const $ = id => window.document.getElementById(id);
  const calls = [], urls = [], revoked = [];
  let paired = false, paused = false, position = 0, volume = 100, loop = 'none';
  window.fetch = async (path, request) => {
    calls.push([path, request.headers]);
    if (path === '/api/pair') paired = true;
    if (!paired) return { ok: false, status: 401 };
    if (path === '/api/pause') paused = true;
    if (path === '/api/resume') paused = false;
    if (path === '/api/seek') position = Number(request.headers['X-Player-Value']);
    if (path === '/api/volume') volume = Number(request.headers['X-Player-Value']);
    if (path === '/api/repeat') loop = request.headers['X-Player-Value'];
    return { ok: true, json: async () => path === '/api/state' ? {
      title: 'Synthetic song title', artist: 'Test artist', queue: [{ title: '<script>not markup</script>', artist: 'Synthetic' }], count: 1,
      trackId: 'example-id', duration: 120000, seekable: true, position, volume, loop, paused, guild: 'Demo guild', channel: 'Demo channel'
    } : { version: '4.0', latest: '3.5' } };
  };
  window.URL.createObjectURL = file => { urls.push(file.name); return 'blob:https://music.test/' + urls.length; };
  window.URL.revokeObjectURL = url => revoked.push(url);
  window.HTMLMediaElement.prototype.load = () => {};
  window.HTMLMediaElement.prototype.pause = function () { this.dispatchEvent(new window.Event('pause')); };
  window.HTMLMediaElement.prototype.play = function () { this.dispatchEvent(new window.Event('play')); return Promise.resolve(); };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  window.eval(script);
  await settle();
  assert.equal($('login').hidden, false);
  assert.equal($('room').hidden, true);
  $('code').value = 'test-code'; $('pair-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
  await settle();
  assert.equal($('room').hidden, false);
  assert.equal($('title').textContent, 'Synthetic song title');
  assert.equal($('queue-list').querySelector('script'), null);
  assert.match($('queue-list').textContent, /<script>not markup/);
  $('toggle').click(); await settle();
  assert.equal(paused, true);
  assert.equal($('toggle').getAttribute('aria-label'), 'Resume');
  $('seek').value = '30000'; $('seek').dispatchEvent(new window.Event('input')); $('seek').dispatchEvent(new window.Event('change'));
  await settle();
  assert.equal(position, 30000);
  assert.equal(calls.find(([path]) => path === '/api/seek')[1]['X-Track-Id'], 'example-id');
  $('volume').value = '45'; $('volume').dispatchEvent(new window.Event('input')); $('volume').dispatchEvent(new window.Event('change'));
  await settle(); assert.equal(volume, 45);
  $('repeat').value = 'track'; $('repeat').dispatchEvent(new window.Event('change'));
  await settle(); assert.equal(loop, 'track');
  $('local-mode').click();
  const before = calls.length;
  assert.equal($('discord').hidden, true);
  assert.equal($('local').hidden, false);
  const one = new window.File(['synthetic-test-bytes'], 'one.wav', { type: 'audio/wav' });
  const two = new window.File(['synthetic-test-bytes'], 'two.ogg', { type: 'audio/ogg' });
  const invalid = new window.File(['test'], 'not-audio.txt', { type: 'text/plain' });
  Object.defineProperty($('local-files'), 'files', { configurable: true, value: [one, two, invalid] });
  $('local-files').dispatchEvent(new window.Event('change'));
  assert.equal($('local-count').textContent, '2 files');
  assert.equal($('local-title').textContent, 'one.wav');
  assert.deepEqual(urls, ['one.wav']);
  $('local-next').click(); await settle();
  assert.equal($('local-title').textContent, 'two.ogg');
  assert.equal($('local-status').textContent, 'NOW PLAYING');
  assert.deepEqual(revoked, ['blob:https://music.test/1']);
  $('local-repeat').click(); assert.equal($('audio').loop, true);
  $('local-clear').click();
  assert.deepEqual(revoked, ['blob:https://music.test/1', 'blob:https://music.test/2']);
  assert.equal($('local-count').textContent, '0 files');
  assert.equal(calls.length, before, 'Local file actions never contact the dashboard API');
});
