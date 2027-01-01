const { supportsManager } = require('./musicSources');
// Riffy 1.0.12 dispatches Lavalink events through handleEvent and normally
// stops or advances immediately on a track failure. Intercept only those
// failures so moving the same player does not race its automatic queue advance.
const installed = new WeakSet();

function installPlaybackRecovery(player, { startTimeout = 8000 } = {}) {
  if (installed.has(player)) return;
  installed.add(player);
  const handle = player.handleEvent.bind(player);
  const stop = player.stop.bind(player);
  const riffy = player.riffy;
  let retry;
  let manuallyStopped;
  let voiceClosed;
  let skipped;

  const active = (track) =>
    riffy.players.get(player.guildId) === player && player.current === track;
  const clearTimer = () => clearTimeout(retry?.timer);

  player.stop = function () {
    manuallyStopped = player.current;
    clearTimer();
    return stop();
  };

  async function skipFailed(track, payload) {
    if (!active(track) || skipped === track) return;
    clearTimer();
    retry = undefined;
    skipped = track;
    player.playing = false;
    if (manuallyStopped !== track) {
      riffy.emit('trackError', player, track, payload);
    }
    // Route through Riffy's usual queue/history events, but do not loop a
    // failed track or invoke its loadFailed branch with an empty queue.
    const loop = player.loop;
    let advance;
    try {
      player.loop = 'none';
      advance = player.trackEnd(player, track, { ...payload, reason: 'stopped' });
    } finally {
      player.loop = loop;
    }
    try {
      await advance;
    } catch {
      console.warn('[Playback recovery] Could not start the next queued track.');
    }
  }

  player.handleEvent = async function (payload) {
    const track = player.current;
    const { type } = payload;
    const reason = String(payload.reason || '').replaceAll('_', '').toLowerCase();
    const isEnd = type === 'TrackEndEvent';
    const isStart = type === 'TrackStartEvent';
    const trackEvent = isEnd || isStart || type === 'TrackExceptionEvent' || type === 'TrackStuckEvent';
    if (trackEvent && (!track || !active(track) ||
      (payload.track?.encoded && track.track && payload.track.encoded !== track.track))) return;

    if (type === 'WebSocketClosedEvent') {
      voiceClosed = track;
      clearTimer();
      return handle(payload);
    }
    if (isStart) {
      if (manuallyStopped === track || (retry?.moving && voiceClosed === track)) return;
      voiceClosed = undefined;
      skipped = undefined;
      manuallyStopped = undefined;
      if (retry?.track === track) {
        clearTimer();
        if (retry.moving) {
          if (player.node === retry.backup) retry.startEvent = payload;
          return;
        }
        retry.started = true;
      } else {
        clearTimer();
        retry = undefined;
      }
    }

    const cleanup = isEnd && reason === 'cleanup';
    const failed = type === 'TrackExceptionEvent' || type === 'TrackStuckEvent' ||
      (isEnd && reason === 'loadfailed');

    if (!track || !active(track) || (!failed && !isEnd)) return handle(payload);
    if (skipped === track || voiceClosed === track) return;
    if (retry?.moving) {
      // Destruction of the old player can emit cleanup, even during a successful move.
      if (failed && player.node === retry.backup)
        retry.failure = payload;
      return;
    }

    if (cleanup) {
      // Cleanup can also mean a voice session was removed. Never reconnect for it.
      // Ignore late cleanup from the old node while waiting for the new start.
      if (retry?.track === track && !retry.started) return;
      return skipFailed(track, { exception: { message: 'Lavalink cleaned up the player' } });
    }

    if (!failed) {
      clearTimer();
      retry = undefined;
      return handle(payload);
    }

    if (manuallyStopped === track || retry?.track === track)
      return skipFailed(track, payload);

    const backup = riffy.leastUsedNodes.find((node) => node.connected && node !== player.node &&
      [track, ...player.queue].every(t =>
        typeof t.info?.sourceName !== 'string' || supportsManager(node, t.info.sourceName.toLowerCase())));
    if (!backup || !track.track || !player.connection?.isReady) return skipFailed(track, payload);

    const source = player.node;
    const attempt = { track, backup, moving: true };
    retry = attempt;
    console.warn('[Playback recovery] Retrying a failed track once:', source.name, '→', backup.name);
    try {
      // moveTo preserves the current track, position, volume, filters and queue.
      await player.moveTo(backup);
    } catch {
      attempt.moving = false;
      return skipFailed(track, payload);
    }
    attempt.moving = false;
    if (!active(track)) {
      if (!riffy.players.has(player.guildId)) {
        await backup.rest.destroyPlayer(player.guildId).catch(() => {});
      }
      return;
    }
    if (manuallyStopped === track || voiceClosed === track) {
      stop();
      return;
    }
    if (attempt.failure) return skipFailed(track, attempt.failure);
    if (attempt.startEvent) {
      attempt.started = true;
      return handle(attempt.startEvent);
    }
    attempt.timer = setTimeout(() => {
      if (retry === attempt && !attempt.started)
        void skipFailed(track, { exception: { message: 'Backup node did not start playback' } });
    }, startTimeout);
    attempt.timer.unref?.();
  };
}

module.exports = { installPlaybackRecovery };
