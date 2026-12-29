const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankNodes, beginLookup, noteNodeFailure, noteVoicePing, COOLDOWN_MS } = require('../util/nodeHealth');
function node(name, { players = 0, cpu = 0, deficit = 0, lastStats = 1000 } = {}) {
  return { name, connected: true, sessionId: 'mock', lastStats,
    stats: { players, playingPlayers: players, cpu: { systemLoad: cpu }, frameStats: { deficit } } };
}
const sort = (nodes, options = {}) => rankNodes({ leastUsedNodes: nodes, players: new Map() }, { now: 1000, wallNow: 1000, ...options });
test('high CPU and missing audio frames outweigh fewer players', () => {
  const bad = node('bad', { players: 1, cpu: .98, deficit: 900 });
  const good = node('good', { players: 3 });
  assert.equal(sort([bad, good])[0], good);
});
test('stale telemetry is not treated as current overload', () => {
  const bad = node('old', { players: 1, cpu: .98, deficit: 900, lastStats: 1000 });
  const good = node('good', { players: 3 });
  assert.equal(sort([bad, good], { wallNow: 200000 })[0], bad);
});
test('cooldown prefers healthy backup and expires automatically; no forced active-player switch', () => {
  const bad = node('bad'), good = node('good', { players: 3 });
  noteNodeFailure(bad, 1000);
  assert.equal(sort([bad, good])[0], good);
  assert.equal(sort([bad, good], { preferredNode: bad })[0], bad);
  assert.equal(sort([bad, good], { now: 1000 + COOLDOWN_MS })[0], bad);
});
test('private slot preference is a small tie-breaker, never overrides load or cooldown', () => {
  const pub = node('Lava Host #1'), priv = node('Lava Host #5');
  assert.equal(sort([pub, priv], { preferredSlot: '5' })[0], priv);
  priv.stats.players = 1;
  assert.equal(sort([pub, priv], { preferredSlot: '5' })[0], pub);
  priv.stats.players = 0; noteNodeFailure(priv, 1000);
  assert.equal(sort([pub, priv], { preferredSlot: '5' })[0], pub);
});
test('recent voice ping is a small ranking signal', () => {
  const slow = node('slow'), fast = node('fast');
  noteVoicePing(slow, 1000, 1000); noteVoicePing(fast, 30, 1000);
  assert.equal(sort([slow, fast])[0], fast);
});
test('lookup reservation is released and unready nodes never selected', () => {
  const a = node('a'), b = node('b'), unready = node('unready'); unready.sessionId = null;
  const finish = beginLookup(a);
  assert.deepEqual(sort([a, b, unready]), [b, a]);
  finish();
  assert.equal(sort([a, b, unready]).length, 2);
});
