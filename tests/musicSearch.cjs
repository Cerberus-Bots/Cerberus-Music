const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolveMusic } = require('../util/musicSearch');

function match(sourceName) {
  return { loadType: 'search', tracks: [{ info: { sourceName } }] };
}

test('song names use SoundCloud first and preserve the requester', async () => {
  const calls = [];
  const result = await resolveMusic({ resolve: args => {
    calls.push(args);
    return match('soundcloud');
  } }, ' song ', 'user');
  assert.deepEqual(calls, [{ query: 'song', requester: 'user', source: 'scsearch' }]);
  assert.deepEqual(result, match('soundcloud'));
});

for (const [name, response] of Object.entries({
  empty: () => ({ tracks: [] }),
  failure: () => { throw new Error('simulated failure'); },
  redirect: () => match('youtube'),
})) {
  test('Deezer fallback after ' + name, async () => {
    const calls = [];
    const result = await resolveMusic({ resolve: ({ source }) => {
      calls.push(source);
      return source === 'scsearch' ? response() : match('deezer');
    } }, 'song', 'user');
    assert.deepEqual(calls, ['scsearch', 'dzsearch']);
    assert.deepEqual(result, match('deezer'));
  });
}

test('explicit searches stay on the chosen provider', async () => {
  const riffy = { resolve: () => match('youtube') };
  assert.deepEqual((await resolveMusic(riffy, 'song', 'user', 'scsearch')).tracks, []);
  assert.deepEqual(await resolveMusic(riffy, 'song', 'user', 'ytsearch'), match('youtube'));
});

test('playlist links bypass search', async () => {
  const query = 'https://soundcloud.com/artist/sets/music';
  const playlist = { loadType: 'playlist', tracks: [], playlistInfo: { name: 'Music' } };
  const result = await resolveMusic({ resolve: args => {
    assert.deepEqual(args, { query, requester: 'user' });
    return playlist;
  } }, query, 'user');
  assert.equal(result, playlist);
});
