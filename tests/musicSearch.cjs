const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Track } = require('riffy');
const { resolveMusic } = require('../util/musicSearch');

function match(sourceName) {
  return { loadType: 'search', data: [{ encoded: 'audio', info: { sourceName } }] };
}

function mockNode(...responses) {
  const calls = [];
  const rest = {
    version: 'v4',
    async makeRequest(method, path) {
      calls.push([method, path]);
      const result = responses.shift();
      if (result instanceof Error) throw result;
      return result;
    },
  };
  return { calls, leastUsedNodes: [{ rest }] };
}

test('song names use SoundCloud first and preserve the requester', async () => {
  const riffy = mockNode(match('soundcloud'));
  const result = await resolveMusic(riffy, ' song & artist ', 'user');
  assert.deepEqual(riffy.calls, [['GET', '/v4/loadtracks?identifier=scsearch%3Asong%20%26%20artist']]);
  assert.ok(result.tracks[0] instanceof Track);
  assert.equal(result.tracks[0].info.requester, 'user');
  assert.equal(result.tracks[0].track, 'audio');
});

for (const [name, response] of Object.entries({
  empty: { loadType: 'empty' },
  failure: new Error('simulated failure'),
  redirect: match('youtube'),
})) {
  test('Deezer fallback after ' + name, async () => {
    const riffy = mockNode(response, match('deezer'));
    const result = await resolveMusic(riffy, 'song', 'user');
    assert.equal(riffy.calls.length, 2);
    assert.equal(riffy.calls[1][1], '/v4/loadtracks?identifier=dzsearch%3Asong');
    assert.equal(result.tracks[0].info.sourceName, 'deezer');
  });
}

test('format error and empty Deezer result never generate track URLs', async () => {
  const riffy = mockNode(
    { loadType: 'error', data: { cause: 'Did not detect any supported formats' } },
    { loadType: 'empty' },
  );
  const result = await resolveMusic(riffy, 'nba young boy navada', 'user');
  assert.match(result.searchError, /SoundCloud search failed/);
  assert.deepEqual(
    riffy.calls.map((call) => decodeURIComponent(call[1].split('=')[1])),
    ['scsearch:nba young boy navada', 'dzsearch:nba young boy navada'],
  );
});

test('explicit searches stay on the chosen provider', async () => {
  const riffy = mockNode(match('youtube'), match('youtube'));
  assert.deepEqual((await resolveMusic(riffy, 'song', 'user', 'scsearch')).tracks, []);
  assert.equal((await resolveMusic(riffy, 'song', 'user', 'ytsearch')).tracks.length, 1);
  assert.equal(riffy.calls.length, 2);
});

test('playlist links bypass search', async () => {
  const query = 'https://soundcloud.com/artist/sets/music';
  const playlist = { loadType: 'playlist', tracks: [], playlistInfo: { name: 'Music' } };
  const result = await resolveMusic(
    {
      resolve: (args) => {
        assert.deepEqual(args, { query, requester: 'user' });
        return playlist;
      },
    },
    query,
    'user',
  );
  assert.equal(result, playlist);
});

test('filter changes use one update and reset prior effects', async () => {
  const { applyPreset } = require('../util/presets');
  const updates = [];
  const player = {
    guildId: 'test',
    node: {
      rest: {
        updatePlayer(value) {
          updates.push(value.data.filters);
        },
      },
    },
  };
  await applyPreset(player, 'nightcore');
  await applyPreset(player, 'bassboost');
  await applyPreset(player, 'clear');
  assert.equal(updates[0].timescale.pitch, 1.2);
  assert.equal(updates[1].timescale, null);
  assert.equal(updates[1].equalizer.length, 3);
  assert.deepEqual(updates[2].equalizer, []);
  assert.equal(updates.length, 3);
  await assert.rejects(applyPreset(player, 'unknown'));
});

test('format errors retry the next connected node before changing service', async () => {
  const first = mockNode({ loadType: 'error', data: { cause: 'format error' } });
  const second = mockNode(match('soundcloud'));
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const result = await resolveMusic(first, 'artist song', 'user');
  assert.equal(result.tracks[0].info.sourceName, 'soundcloud');
  assert.deepEqual(first.calls, second.calls);
  assert.match((await resolveMusic({ leastUsedNodes: [] }, 'song', 'user')).searchError, /connected/);
});
