// Rank eligible Lavalink nodes by current load, fresh stats and recent failures.
// Weak keys avoid retaining disconnected nodes. No polling or audio requests.
const { performance } = require('node:perf_hooks');
const health = new WeakMap();
const COOLDOWN_MS = 60_000;
function state(node) {
  let value = health.get(node);
  if (!value) health.set(node, value = { cooldownUntil: 0, latency: 0, pending: 0, voicePing: 0, voicePingAt: -Infinity });
  return value;
}
function noteNodeFailure(node, now = performance.now()) {
  if (node && typeof node === 'object') state(node).cooldownUntil = now + COOLDOWN_MS;
}
function noteVoicePing(node, ping, now = performance.now()) {
  if (!node || !Number.isFinite(ping) || ping < 0) return;
  const entry = state(node);
  entry.voicePing = entry.voicePing && now - entry.voicePingAt < 120_000 ? entry.voicePing * 0.75 + ping * 0.25 : ping;
  entry.voicePingAt = now;
}
function beginLookup(node) {
  const entry = state(node);
  const start = performance.now();
  entry.pending++;
  return (failed = false) => {
    entry.pending = Math.max(0, entry.pending - 1);
    const elapsed = performance.now() - start;
    entry.latency = entry.latency ? entry.latency * 0.75 + elapsed * 0.25 : elapsed;
    if (failed) noteNodeFailure(node);
  };
}
const positive = (value) => Number.isFinite(value) ? Math.max(0, value) : 0;
function rankNodes(riffy, { preferredNode, excludeNode, now = performance.now(), wallNow = Date.now(), preferredSlot = process.env.LAVA_PREFERRED_SLOT } = {}) {
  const nodes = (riffy.leastUsedNodes || []).filter(node => node && node.connected !== false &&
    node.sessionId !== null && node !== excludeNode && (!preferredNode || node === preferredNode));
  if (preferredNode) return nodes; // Existing queues stay on their encoding node.
  const local = new Map();
  for (const player of riffy.players?.values?.() || []) local.set(player.node, (local.get(player.node) || 0) + 1);
  const score = (node) => {
    const entry = state(node);
    const stats = node.stats;
    const fresh = Number.isFinite(node.lastStats) && wallNow >= node.lastStats && wallNow - node.lastStats < 150_000;
    const count = Math.max(positive(stats?.players), local.get(node) || 0);
    let penalty = count + entry.pending + Math.min(entry.latency / 1000, 8);
    if (now - entry.voicePingAt < 120_000) penalty += Math.min(entry.voicePing / 500, 4);
    if (fresh) {
      const cpu = Math.max(positive(stats?.cpu?.systemLoad), positive(stats?.cpu?.lavalinkLoad));
      penalty += 30 * Math.max(0, Math.min(cpu, 1) - 0.65);
      const expected = 3000 * positive(stats?.playingPlayers);
      if (expected > 0) {
        const frames = stats?.frameStats;
        const bad = Math.max(positive(frames?.nulled), positive(frames?.deficit));
        penalty += 50 * Math.min(1, bad / expected);
      }
    }
    // Optional small preference, never override congestion or a failure.
    if (fresh && node.name === 'Lava Host #' + preferredSlot) penalty -= 0.25;
    return [entry.cooldownUntil > now ? 1 : 0, penalty];
  };
  return nodes.sort((a, b) => {
    const [ac, ap] = score(a), [bc, bp] = score(b);
    return ac - bc || ap - bp;
  });
}
module.exports = { rankNodes, beginLookup, noteNodeFailure, noteVoicePing, COOLDOWN_MS };
