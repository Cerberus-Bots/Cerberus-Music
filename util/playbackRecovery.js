const { supportsManager } = require('./musicSources');
const { rankNodes, noteNodeFailure, noteVoicePing } = require('./nodeHealth');
const { performance } = require('node:perf_hooks');

// Riffy 1.0.12 moveTo omits channelId, required by modern Lavalink v4.
// Use the same state transfer, but include the full voice handshake and reject
// HTTP error objects (Riffy REST does not consistently throw for non-2xx).
async function movePlayer(player, backup, stillActive) {
  const old = player.node;
  const connection = player.connection;
  const channelId = player.voiceChannel;
  const { token, endpoint, sessionId } = connection?.voice || {};
  if (!token || !endpoint || !sessionId || !channelId) throw Error('Voice credentials unavailable');
  const track = player.current;
  const { player: unused, ...filters } = player.filters;
  const state = { track: { encoded: track.track }, position: player.position,
    volume: player.volume, paused: player.paused, filters };
  const check = (response) => {
    if (response?.error || (Number.isFinite(response?.status) && response.status >= 400))
      throw Error('Lavalink migration request rejected');
  };
  const current = () => stillActive() && player.connection === connection &&
    player.voiceChannel === channelId && connection.voice?.token === token &&
    connection.voice?.endpoint === endpoint && connection.voice?.sessionId === sessionId;
  player.migrating = true;
  try {
    if (old.connected) check(await old.rest.destroyPlayer(player.guildId));
    if (!current()) return false;
    if (!backup.connected || backup.sessionId === null) throw Error('Backup no longer ready');
    player.node = backup;
    check(await backup.rest.updatePlayer({ guildId: player.guildId, data: {
      voice: { token, endpoint, sessionId, channelId }
    } }));
    if (!current()) return false;
    check(await backup.rest.updatePlayer({ guildId: player.guildId, data: state }));
    return current();
  } finally {
    player.migrating = false;
  }
}
// Riffy 1.0.12 dispatches Lavalink events through handleEvent and normally
// stops or advances immediately on a track failure. Intercept only those
// failures so moving the same player does not race its automatic queue advance.
const installed = new WeakSet();

function installPlaybackRecovery(player, { stopTimeout = 4500, startTimeout = 8000, stallTimeout = 15000, now = () => performance.now() } = {}) {
  if (installed.has(player)) return;
  installed.add(player);
  const handle = player.handleEvent.bind(player);
  const stop = player.stop.bind(player);
  const pause = player.pause.bind(player);
  const riffy = player.riffy;
  let retry;
  let manuallyStopped;
  let voiceClosed;
  let skipped;
  let progress;

  const active = (track) =>
    riffy.players.get(player.guildId) === player && player.current === track;
  const clearTimer = () => clearTimeout(retry?.timer);

  let stopTimer;
  player.stop = function () {
    const track = player.current;
    if (!track) return stop();
    if (manuallyStopped === track) return;
    manuallyStopped = track;
    clearTimeout(stopTimer);
    // Some nodes accept the stop but never send TrackEndEvent.
    stopTimer = setTimeout(() => {
      if (active(track) && manuallyStopped === track && voiceClosed !== track && !retry?.moving) {
        void skipFailed(track, { reason: 'stopped' }).catch(() =>
          console.warn('[Playback recovery] Manual advance failed.'));
      }
    }, stopTimeout);
    stopTimer.unref?.();
    progress = undefined;
    clearTimer();
    return stop();
  };

  player.pause = function (...args) {
    progress = undefined; // Even a pause with no updates cannot look like a stall on resume.
    return pause(...args);
  };

  async function skipFailed(track, payload) {
    if (!active(track) || skipped === track) return;
    clearTimer();
    retry = undefined;
    clearTimeout(stopTimer);
    skipped = track;
    progress = undefined;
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
      progress = undefined;
      clearTimer();
      return handle(payload);
    }
    if (isStart) {
      if (manuallyStopped === track || (retry?.moving && voiceClosed === track)) return;
      progress = undefined;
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

    if (manuallyStopped === track && isEnd) {
      return skipFailed(track, payload);
    }

    if (cleanup) {
      // Cleanup can also mean a voice session was removed. Never reconnect for it.
      // Ignore late cleanup from the old node while waiting for the new start.
      if (retry?.track === track && !retry.started) return;
      return skipFailed(track, { exception: { message: 'Lavalink cleaned up the player' } });
    }

    if (!failed) {
      progress = undefined;
      clearTimer();
      retry = undefined;
      return handle(payload);
    }

    if (manuallyStopped === track || retry?.track === track)
      return skipFailed(track, payload);

    if (type === 'TrackStuckEvent') noteNodeFailure(player.node);
    const backup = rankNodes(riffy, { excludeNode: player.node }).find((node) => node.connected &&
      node.rest?.updatePlayer &&
      [track, ...player.queue].every(t =>
        typeof t.info?.sourceName !== 'string' || supportsManager(node, t.info.sourceName.toLowerCase())));
    if (!backup || !track.track || !player.connection?.isReady) return skipFailed(track, payload);

    const source = player.node;
    const attempt = { track, backup, moving: true };
    retry = attempt;
    console.warn('[Playback recovery] Retrying a failed track once:', source.name, '→', backup.name);
    try {
      // Keep the queue, volume, filters and playback position.
      const moved = await movePlayer(player, backup, () => active(track) && manuallyStopped !== track && voiceClosed !== track);
      if (!moved && active(track) && manuallyStopped !== track && voiceClosed !== track)
        throw Error('Voice session changed during recovery');
    } catch {
      noteNodeFailure(backup);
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
      if (manuallyStopped === track && !voiceClosed) return skipFailed(track, payload);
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

  // A node can keep its WebSocket open while a seekable track freezes at 0:00
  // or mid-track. Detect repeated fresh player updates with no forward movement.
  // No polling or recovery for paused/live tracks, intentional stop, voice loss,
  // near-end tracks, or stale/duplicate updates. At most one move per track.
  player.on('playerUpdate', packet => {
    const track = player.current;
    const state = packet?.state;
    if (state?.connected) noteVoicePing(player.node, state.ping);
    const position = state?.position;
    const length = track?.info?.length;
    if (!track || !active(track) || player.paused || player.migrating || retry?.moving ||
      manuallyStopped === track || voiceClosed === track || skipped === track ||
      track.info?.isStream || track.info?.isSeekable === false || !state?.connected ||
      !Number.isFinite(position) || !Number.isFinite(length) || length - position < 2000) {
      progress = undefined;
      return;
    }
    const time = now();
    if (!progress || progress.track !== track || progress.node !== player.node || position !== progress.position) {
      progress = { track, node: player.node, position, since: time, stamp: state.time };
      return;
    }
    if (Number.isFinite(state.time) && Number.isFinite(progress.stamp) && state.time <= progress.stamp) return;
    progress.stamp = state.time;
    if (time - progress.since < stallTimeout) return;
    progress = undefined;
    void player.handleEvent({ type: 'TrackStuckEvent', guildId: player.guildId,
      track: { encoded: track.track }, exception: { message: 'Playback position stopped advancing' } })
      .catch(() => console.warn('[Playback recovery] Stall recovery failed.'));
  });
}

module.exports = { installPlaybackRecovery };
