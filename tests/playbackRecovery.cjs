const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const { test } = require('node:test');
const { Player } = require('riffy');
const { installPlaybackRecovery } = require('../util/playbackRecovery');

const failed = {
  type: 'TrackExceptionEvent',
  exception: { message: 'Simulated playback failure' },
};

function fixture({ backup = true, timeout = 8000, destroy } = {}) {
  const riffy = new EventEmitter();
  riffy.options = {};
  riffy.players = new Map();
  const calls = [];
  function node(name) {
    return {
      name,
      connected: true,
      rest: {
        updatePlayer: async (data) => { calls.push([name, 'update', data]); },
        destroyPlayer: async () => {
          calls.push([name, 'destroy']);
          if (name === 'primary') await destroy?.();
        },
      },
    };
  }
  const primary = node('primary');
  const secondary = node('backup');
  riffy.leastUsedNodes = backup ? [primary, secondary, node('third')] : [primary];

  const player = new Player(riffy, primary, { guildId: 'guild', voiceChannel: 'voice' });
  riffy.players.set(player.guildId, player);
  player.connection.voice = { token: 'fake-test-token', endpoint: 'example.invalid', sessionId: 'fake' };
  player.connected = true;
  player.playing = true;
  const first = { track: 'a', info: { title: 'first' } };
  const next = { track: 'b', info: { title: 'next' } };
  player.current = first;
  player.position = 42000;
  installPlaybackRecovery(player, { startTimeout: timeout });
  const events = [];
  for (const name of ['trackError', 'trackEnd', 'queueEnd'])
    riffy.on(name, () => events.push(name));
  const emit = (payload, track = player.current) =>
    player.handleEvent({ guildId: player.guildId, track: { encoded: track.track }, ...payload });
  return { player, riffy, emit, calls, events, first, next };
}

test('retries the same track once on a backup and keeps the queue order', async () => {
  const { player, emit, calls, events, first, next } = fixture();
  player.queue.add(next);
  await emit(failed);
  assert.equal(player.node.name, 'backup');
  const restore = calls.find(([name, action, value]) =>
    name === 'backup' && action === 'update' && value.data.track?.encoded === 'a');
  assert.equal(restore[2].data.position, 42000);
  assert.deepEqual([...player.queue], [next]);
  assert.deepEqual(events, []);
  await emit({ type: 'TrackStartEvent' });
  await emit(failed);
  assert.equal(player.current, next);
  assert.deepEqual(events, ['trackError', 'trackEnd']);
  assert.equal(calls.some(([name]) => name === 'third'), false);
  await emit({ type: 'TrackEndEvent', reason: 'stopped' }, first);
  assert.equal(player.current, next);
  assert.deepEqual(events, ['trackError', 'trackEnd']);
});

test('a clean finish and manual skip never start recovery', async () => {
  for (const reason of ['finished', 'stopped']) {
    const { player, emit, calls, events, next } = fixture();
    if (reason === 'stopped') player.stop();
    player.queue.add(next);
    await emit({ type: 'TrackEndEvent', reason });
    assert.equal(player.current, next);
    assert.deepEqual(events, ['trackEnd']);
    assert.ok(calls.every(([name]) => name === 'primary'));
  }
});

test('a rejected move falls through once and preserves the next track', async () => {
  const { player, emit, calls, events, next } = fixture({
    destroy: () => { throw Error('offline test'); },
  });
  player.queue.add(next);
  await emit(failed);
  assert.equal(player.current, next);
  assert.deepEqual(events, ['trackError', 'trackEnd']);
  assert.equal(calls.filter(([, action]) => action === 'destroy').length, 1);
});

test('with no backup, a failed last track emits queueEnd even when loop is on', async () => {
  const { player, emit, events } = fixture({ backup: false });
  player.loop = 'track';
  await emit({ type: 'TrackEndEvent', reason: 'loadFailed' });
  assert.equal(player.loop, 'track');
  assert.deepEqual(events, ['trackError', 'queueEnd']);
  assert.equal(player.playing, false);
});

test('a backup which never starts is skipped without a second attempt', async () => {
  const { player, riffy, emit, calls, events } = fixture({ timeout: 20 });
  const keepAlive = setTimeout(() => {}, 200);
  try {
    const ended = once(riffy, 'queueEnd');
    await emit({ type: 'TrackStuckEvent' });
    await ended;
    assert.deepEqual(events, ['trackError', 'queueEnd']);
    assert.equal(player.playing, false);
    assert.equal(calls.some(([name]) => name === 'third'), false);
  } finally {
    clearTimeout(keepAlive);
  }
});

test('a manual stop supersedes a recovery already in progress', async () => {
  let releaseMove;
  const moved = new Promise((resolve) => { releaseMove = resolve; });
  const { player, emit, calls, events } = fixture({ destroy: () => moved });
  const failure = emit(failed);
  player.stop();
  releaseMove();
  await failure;
  assert.equal(calls.at(-1)[2].data.track.encoded, null);
  await emit({ type: 'TrackEndEvent', reason: 'stopped' });
  assert.deepEqual(events, ['queueEnd']);
});

test('voice cleanup advances the queue without starting a reconnect', async () => {
  const { player, emit, calls, events, next } = fixture();
  player.queue.add(next);
  await emit({ type: 'TrackEndEvent', reason: 'cleanup' });
  assert.equal(player.current, next);
  assert.deepEqual(events, ['trackError', 'trackEnd']);
  assert.ok(calls.every(([name]) => name === 'primary'));
});

test('a voice socket close followed by a track error does not start a retry', async () => {
  const { player, emit, calls, events } = fixture();
  await emit({ type: 'WebSocketClosedEvent', code: 4006 });
  await emit(failed);
  assert.ok(calls.every(([name]) => name === 'primary'));
  assert.deepEqual(events, []);
  assert.equal(player.paused, true);
});
