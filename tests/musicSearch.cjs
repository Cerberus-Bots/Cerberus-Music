const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Track } = require('riffy');
const { resolveMusic, sourceOption, createResolvedPlayer } = require('../util/musicSearch');
const { classifyLink } = require('../util/musicSources');

const sampleLinks = {
  soundcloud: 'https://soundcloud.com/synthetic/track',
  deezer: 'https://www.deezer.com/track/42',
  youtube: 'https://www.youtube.com/watch?v=synthetic',
  spotify: 'https://open.spotify.com/track/synthetic',
  applemusic: 'https://music.apple.com/us/album/example/42',
  jiosaavn: 'https://www.jiosaavn.com/song/example/synthetic',
  gaana: 'https://gaana.com/song/example',
  bandcamp: 'https://example.bandcamp.com/track/example',
  tidal: 'https://tidal.com/browse/track/42',
  qobuz: 'https://open.qobuz.com/track/42',
};
function track(sourceName, extra = {}) {
  return { encoded: 'audio', info: {
    sourceName, uri: sampleLinks[sourceName], identifier: 'synthetic',
    title: 'Synthetic sample', author: 'Demo artist', length: 2000,
    artworkUrl: 'https://example.invalid/image.png', ...extra,
  }};
}
function match(sourceName, extra) {
  return { loadType: 'search', data: [track(sourceName, extra)] };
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
  return { calls, leastUsedNodes: [{ rest, connected: true, sessionId: 'fake' }] };
}

test('song names use YouTube first and preserve the requester', async () => {
  const riffy = mockNode(match('youtube'));
  const result = await resolveMusic(riffy, ' song & artist ', 'user');
  assert.deepEqual(riffy.calls, [['GET', '/v4/loadtracks?identifier=ytsearch%3Asong%20%26%20artist']]);
  assert.ok(result.tracks[0] instanceof Track);
  assert.equal(result.tracks[0].info.requester, 'user');
  assert.equal(result.tracks[0].track, 'audio');
});

for (const [name, response] of Object.entries({
  empty: { loadType: 'empty' },
  failure: new Error('simulated failure'),
  redirect: match('soundcloud'),
})) {
  test('Spotify fallback after ' + name, async () => {
    const riffy = mockNode(response, match('spotify'));
    const result = await resolveMusic(riffy, 'song', 'user');
    assert.equal(riffy.calls.length, 2);
    assert.equal(riffy.calls[1][1], '/v4/loadtracks?identifier=spsearch%3Asong');
    assert.equal(result.tracks[0].info.sourceName, 'spotify');
  });
}

test('format error and empty Deezer result never generate track URLs', async () => {
  const riffy = mockNode(
    { loadType: 'empty' }, { loadType: 'empty' },
    { loadType: 'error', data: { cause: 'Did not detect any supported formats' } },
    { loadType: 'empty' },
  );
  const result = await resolveMusic(riffy, 'nba young boy navada', 'user');
  assert.match(result.searchError, /SoundCloud search failed/);
  assert.deepEqual(
    riffy.calls.map((call) => decodeURIComponent(call[1].split('=')[1])),
    ['ytsearch:nba young boy navada', 'spsearch:nba young boy navada', 'scsearch:nba young boy navada', 'dzsearch:nba young boy navada'],
  );
});

test('explicit searches stay on the chosen provider', async () => {
  const riffy = mockNode(match('youtube'), match('youtube'));
  assert.deepEqual((await resolveMusic(riffy, 'song', 'user', 'scsearch')).tracks, []);
  assert.equal((await resolveMusic(riffy, 'song', 'user', 'ytsearch')).tracks.length, 1);
  assert.equal(riffy.calls.length, 2);
});

test('playlist links bypass search and preserve ordered tracks on the resolving node', async () => {
  const query = 'https://soundcloud.com/artist/sets/music';
  const playlist = { loadType: 'playlist', data: { tracks: [track('soundcloud'), track('soundcloud')],
    info: { name: 'Music' } } };
  const riffy = mockNode(playlist);
  const result = await resolveMusic(riffy, query, 'user');
  assert.equal(result.loadType, 'playlist');
  assert.equal(result.tracks.length, 2);
  assert.equal(result.playlistInfo.name, 'Music');
  assert.equal(result.node, riffy.leastUsedNodes[0]);
  assert.deepEqual(riffy.calls, [['GET', '/v4/loadtracks?identifier=' + encodeURIComponent(query)]]);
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
  const second = mockNode(match('youtube'));
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const result = await resolveMusic(first, 'artist song', 'user');
  assert.equal(result.tracks[0].info.sourceName, 'youtube');
  assert.deepEqual(first.calls, second.calls);
  assert.match((await resolveMusic({ leastUsedNodes: [] }, 'song', 'user')).searchError, /connected/);
});

test('Spotify links retry connected nodes and explain failure', async () => {
  const query = 'https://open.spotify.com/track/synthetic';
  const first = mockNode(new Error('Offline'));
  const second = mockNode({ loadType: 'track', data: track('spotify') });
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const success = await resolveMusic(first, query, 'user');
  assert.equal(success.node, second.leastUsedNodes[0]);
  assert.equal(success.tracks.length, 1);
  assert.deepEqual(first.calls, second.calls);
  const failed = await resolveMusic(mockNode({loadType: 'empty'}), query, 'user');
  assert.match(failed.searchError, /source plugin/);
});

test('explicit Spotify search requests LavaSrc metadata', async () => {
  const riffy = mockNode(match('spotify'));
  const result = await resolveMusic(riffy, 'song', 'user', 'spsearch');
  assert.equal(result.tracks.length, 1);
  assert.match(riffy.calls[0][1], /identifier=spsearch%3Asong$/);
});

for (const response of [{ loadType: 'empty' }, match('youtube')]) {
  test('non-matching first node does not hide matching tracks on a backup node: ' + response.loadType, async () => {
    const first = mockNode(response);
    const second = mockNode(match('soundcloud'));
    first.leastUsedNodes.push(...second.leastUsedNodes);
    const result = await resolveMusic(first, 'artist song', 'user', 'scsearch');
    assert.equal(result.tracks[0].info.sourceName, 'soundcloud');
    assert.deepEqual(first.calls, second.calls);
  });
}

for (const [prefix, source] of Object.entries({
  amsearch: 'applemusic', jssearch: 'jiosaavn', gaanasearch: 'gaana',
  bcsearch: 'bandcamp', tdsearch: 'tidal', qbsearch: 'qobuz', ytmsearch: 'youtube',
})) {
  test('explicit documented search: ' + prefix, async () => {
    const riffy = mockNode(match(source));
    riffy.leastUsedNodes[0].info = { sourceManagers: [source.toUpperCase()] };
    const result = await resolveMusic(riffy, 'synthetic sample', 'user', prefix);
    assert.equal(result.tracks.length, 1);
    assert.equal(result.tracks[0].info.sourceName, source);
    assert.equal(result.node, riffy.leastUsedNodes[0]);
    assert.deepEqual(riffy.calls, [['GET', '/v4/loadtracks?identifier=' +
      encodeURIComponent(prefix + ':synthetic sample')]]);
    assert.ok(sourceOption.choices.some(choice => choice.value === prefix));
  });
}

test('known missing source capability skips the first node without requests', async () => {
  const first = mockNode(new Error('must not call'));
  const second = mockNode(match('gaana'));
  first.leastUsedNodes[0].info = { sourceManagers: ['youtube'] };
  second.leastUsedNodes[0].info = { sourceManagers: ['GAANA'] };
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const result = await resolveMusic(first, 'synthetic', 'user', 'gaanasearch');
  assert.equal(first.calls.length, 0);
  assert.equal(second.calls.length, 1);
  assert.equal(result.node, second.leastUsedNodes[0]);
});

test('active voice session can only resolve against its own connected node', async () => {
  const first = mockNode(match('spotify'));
  const second = mockNode(match('spotify'));
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const result = await resolveMusic(first, 'synthetic', 'user', 'spsearch',
    { preferredNode: second.leastUsedNodes[0] });
  assert.equal(first.calls.length, 0);
  assert.equal(second.calls.length, 1);
  assert.equal(result.node, second.leastUsedNodes[0]);
  assert.deepEqual((await resolveMusic(first, 'synthetic', 'user', 'spsearch',
    { preferredNode: { connected: false } })).tracks, []);
});

test('explicit search does not forward a direct link', async () => {
  const riffy = mockNode(new Error('must not call'));
  const result = await resolveMusic(riffy, sampleLinks.applemusic, 'user', 'scsearch');
  assert.match(result.searchError, /link without choosing/);
  assert.equal(riffy.calls.length, 0);
});

const blockedInputs = [
  'file:///tmp/song.mp3', '/tmp/song.mp3', 'ftp://example.com/song',
  'http://127.0.0.1/admin', 'https://[::1]/private', 'https://169.254.169.254/',
  'https://unknown.example/media.mp3', 'https://open.spotify.com.evil.invalid/track/synthetic',
  'https://user:pass@open.spotify.com/track/synthetic',
  'https://open.spotify.com:9000/track/synthetic',
  'https://www.youtube.com/redirect?q=http://10.0.0.1/',
  'https://open.spotify.com/track/synthetic?access_token=private',
  'https://example.invalid/song',
  'https://pornhub.com/view_video.php?viewkey=synthetic',
  'https://soundgasm.net/u/synthetic/sample',
  'ftts://hello', 'https://open.spotify.com\evil.invalid/track/synthetic',
];
test('blocked schemes, unsafe addresses, unknown URLs, credentials and adult hosts are not forwarded', async () => {
  for (const input of blockedInputs) {
    assert.equal(classifyLink(input), null, input);
    const riffy = mockNode(new Error('must not call'));
    assert.match((await resolveMusic(riffy, input, 'user')).searchError, /not supported/, input);
    assert.equal(riffy.calls.length, 0, input);
  }
});

test('Spotify local tracks, mismatched returned hosts and foreign source results are excluded', async () => {
  const riffy = mockNode({ loadType: 'playlist', data: { tracks: [
    track('spotify', { identifier: 'local', uri: null }),
    track('spotify', { uri: 'file:///local/test.mp3' }),
    track('spotify', { uri: 'https://evil.invalid/track' }),
    track('youtube'), track('spotify'),
  ], info: { name: 'Test' } }});
  const result = await resolveMusic(riffy, 'https://open.spotify.com/playlist/synthetic', 'user');
  assert.equal(result.tracks.length, 1);
  assert.equal(result.tracks[0].info.uri, sampleLinks.spotify);
});

test('new player is created on result node, even if another node is now least used', () => {
  const first = mockNode().leastUsedNodes[0];
  const resolved = mockNode().leastUsedNodes[0];
  const calls = [];
  const riffy = {
    initiated: true, players: new Map(), leastUsedNodes: [first, resolved],
    createPlayer(node, options) { calls.push([node, options]); const player = {node};
      this.players.set(options.guildId, player); return player; },
    createConnection() { throw Error('must not choose a different node'); },
  };
  const opts = { guildId: 'g', voiceChannel: 'voice', textChannel: 'text' };
  const player = createResolvedPlayer(riffy, resolved, opts);
  assert.equal(player.node, resolved);
  assert.deepEqual(calls, [[resolved, opts]]);
  assert.equal(createResolvedPlayer(riffy, resolved, opts), player);
  assert.equal(createResolvedPlayer(riffy, first, opts), null);
  riffy.players.delete('g'); riffy.leastUsedNodes = [first];
  assert.equal(createResolvedPlayer(riffy, resolved, opts), null);
  first.sessionId = null;
  assert.equal(createResolvedPlayer(riffy, first, opts), null);
  assert.equal(calls.length, 1);
});

test('link-only service URLs use their matching source-manager when reported', async () => {
  const query = 'https://audiomack.com/demo/song/synthetic';
  const first = mockNode(new Error('no audiomack plugin'));
  first.leastUsedNodes[0].info = {sourceManagers:['youtube']};
  const second = mockNode({loadType:'track',data:track('audiomack',{uri:query})});
  second.leastUsedNodes[0].info = {sourceManagers:['AudioMack']};
  first.leastUsedNodes.push(...second.leastUsedNodes);
  const result = await resolveMusic(first, query, 'user');
  assert.equal(result.tracks.length,1);
  assert.equal(first.calls.length,0);
  assert.equal(second.calls.length,1);
  assert.equal(result.node,second.leastUsedNodes[0]);
});


test('automatic search stops on the first valid fallback', async () => {
  for (const provider of ['soundcloud', 'deezer']) {
    const misses = Array(provider === 'soundcloud' ? 2 : 3).fill({ loadType: 'empty' });
    const riffy = mockNode(...misses, match(provider));
    const result = await resolveMusic(riffy, 'demo', 'user');
    assert.equal(result.tracks[0].info.sourceName, provider);
    assert.equal(riffy.calls.length, misses.length + 1);
  }
});

test('a stalled YouTube request cannot block Spotify', async () => {
  const riffy = mockNode(new Promise(() => {}), match('spotify'));
  const result = await resolveMusic(riffy, 'demo', 'user');
  assert.equal(result.tracks[0].info.sourceName, 'spotify');
});
