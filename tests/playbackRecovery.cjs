const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const { test } = require('node:test');
const { Player } = require('riffy');
const { installPlaybackRecovery } = require('../util/playbackRecovery');

const failed = {
  type: 'TrackExceptionEvent',
  exception: { message: 'Simulated playback failure' },
};

function fixture({ backup = true, stopTimeout, timeout = 8000, destroy, clock, stallTimeout, failVoice } = {}) {
  const riffy = new EventEmitter();
  riffy.options = {};
  riffy.players = new Map();
  const calls = [];
  function node(name) {
    return {
      name,
      connected: true,
      rest: {
        updatePlayer: async (data) => {
          calls.push([name, 'update', data]);
          if (name === 'backup' && data.data.voice) {
            if (!data.data.voice.channelId) throw Error('channelId missing');
            if (failVoice) return { status: 400, error: 'Bad Request' };
          }
        },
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
  const first = { track: 'a', info: { title: 'first', length: 180000, isSeekable: true } };
  const next = { track: 'b', info: { title: 'next' } };
  player.current = first;
  player.position = 42000;
  installPlaybackRecovery(player, { stopTimeout, startTimeout: timeout, now: clock, stallTimeout });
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
  assert.equal(calls.find(([name, action, value]) => name === 'backup' && action === 'update' && value.data.voice)[2].data.voice.channelId, 'voice');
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


test('modern Lavalink rejects missing voice fields; migration sends channelId and state', async () => {
  const { player, emit, calls } = fixture();
  await emit(failed);
  const voice = calls.find(([name, action, request]) => name === 'backup' && action === 'update' && request.data.voice);
  assert.equal(voice[2].data.voice.channelId, 'voice');
  assert.equal(player.node.name, 'backup');
  assert.equal(player.migrating, false);
});

test('a voice update HTTP error never sends playback to the rejected voice session', async () => {
  const { emit, calls, events } = fixture({ failVoice: true });
  await emit(failed);
  assert.ok(!calls.some(([name, action, request]) => name === 'backup' && action === 'update' && request.data.track?.encoded === 'a'));
  assert.deepEqual(events, ['trackError', 'queueEnd']);
});

function playerUpdate(player, timestamp, position, connected = true) {
  player.emit('playerUpdate', { state: { time: timestamp, position, connected, ping: 50 } });
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('three fresh stuck position updates trigger a single recovery preserving playback position', async () => {
  let clock = 0;
  const { player, calls, next } = fixture({ clock: () => clock, stallTimeout: 15000 });
  player.queue.add(next);
  playerUpdate(player, 1000, 42000);
  clock = 10000; playerUpdate(player, 2000, 42000);
  assert.equal(player.node.name, 'primary');
  clock = 15000; playerUpdate(player, 3000, 42000);
  await settle();
  assert.equal(player.node.name, 'backup');
  assert.equal(calls.find(([name, action, request]) => name === 'backup' && action === 'update' && request.data.track?.encoded === 'a')[2].data.position, 42000);
  assert.deepEqual([...player.queue], [next]);
});

test('moving position, duplicate updates, pause and disconnected voice do not trigger a move', async () => {
  let clock = 0;
  const { player, calls } = fixture({ clock: () => clock, stallTimeout: 15000 });
  playerUpdate(player, 1000, 0);
  clock = 15000; playerUpdate(player, 1000, 0); // duplicate packet
  assert.equal(player.node.name, 'primary');
  clock = 20000; playerUpdate(player, 2000, 10000);
  clock = 30000; await player.pause(true);
  clock = 60000; await player.pause(false); playerUpdate(player, 3000, 10000);
  clock = 70000; playerUpdate(player, 4000, 10000, false);
  clock = 90000; playerUpdate(player, 5000, 10000, false);
  await settle();
  assert.ok(!calls.some(([name]) => name === 'backup'));
});

test('live streams and ending tracks never trigger position-based recovery', async () => {
  let clock = 0;
  const { player, calls } = fixture({ clock: () => clock });
  player.current.info.isStream = true;
  playerUpdate(player, 1000, 0); clock = 20000; playerUpdate(player, 2000, 0);
  player.current.info.isStream = false;
  playerUpdate(player, 3000, 179500); clock = 40000; playerUpdate(player, 4000, 179500);
  await settle();
  assert.ok(!calls.some(([name]) => name === 'backup'));
});

test('missing stop event advances once and ignores a late confirmation', async () => {
  const { player, next, first, events, emit } = fixture({ stopTimeout: 10 });
  player.queue.add(next);
  player.loop = 'track';
  player.stop();
  player.stop();
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(player.current, next);
  assert.equal(player.loop, 'track');
  await emit({ type: 'TrackEndEvent', reason: 'stopped' }, first);
  assert.deepEqual(events, ['trackEnd']);
});
