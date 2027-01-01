const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { request } = require('node:http');
const { createDashboard } = require('../dashboard/server');

test('Discord pairing, isolation, playback, release cache and revocation', async t => {
  const voice = new Map(['listener','bot'].map(id => [id, { channelId: 'room' }]));
  const guild = { available: true, name: 'A', voiceStates: { cache: voice }, channels: { cache: new Map() } };
  const player = {
    voiceChannel: 'room', current: { info: { title: 'Track' } }, queue: [],
    pause(value) { this.paused = value; }, stop() { this.skipped = true; },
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
  assert.equal((await post('state')).data.title, 'Track');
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
  voice.set('listener', { channelId: 'room' });
  assert.equal((await post('state')).status, 401);
});
