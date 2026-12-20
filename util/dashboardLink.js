const { applyPreset, presets } = require('./presets');
const { randomUUID } = require('node:crypto');
const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { resolveMusic } = require('./musicSearch');
// ==========================================
// HELPERS
// ==========================================

// track.info.thumbnail can be a Promise in some Riffy versions — always resolve it.
async function resolveThumb(value) {
  try {
    const v = await Promise.resolve(value);
    return typeof v === 'string' && v.startsWith('http') ? v : null;
  } catch (_) {
    return null;
  }
}

// Turn a requester id (or object) into a readable name
function requesterName(client, requester) {
  if (!requester) return null;
  if (typeof requester === 'object') return requester.username || requester.id || null;
  const user = client.users.cache.get(String(requester));
  return user ? user.username : String(requester);
}

async function formatTrack(client, t, { withRequester = false } = {}) {
  const out = {
    title: t.info.title,
    author: t.info.author,
    uri: t.info.uri,
    length: t.info.length,
    isStream: Boolean(t.info.isStream || t.info.stream),
    source: t.info.sourceName,
    thumbnail: await resolveThumb(t.info.thumbnail),
  };
  if (withRequester) out.requester = requesterName(client, t.info.requester);
  return out;
}

async function formatPlayerState(client, player) {
  if (!player) {
    return {
      active: false,
      current: null,
      queue: [],
      queueLength: 0,
      history: [],
      volume: 100,
      paused: false,
      loop: 'none',
      position: 0,
    };
  }

  const history = Array.isArray(player.history) ? player.history.slice(-10).reverse() : [];

  return {
    active: true,
    guildId: player.guildId,
    guildName: client.guilds.cache.get(player.guildId)?.name || null,
    voiceChannel: client.channels.cache.get(player.voiceChannel)?.name || 'Voice channel',
    textChannel: player.textChannel,
    playing: player.playing,
    paused: player.paused,
    volume: player.volume,
    loop: player.loop || 'none',
    is247: Boolean(player.is247),
    preset: player.preset || 'clear',
    autoplay: Boolean(player.autoplayEnabled),
    position: player.position || 0,
    current: player.current ? await formatTrack(client, player.current, { withRequester: true }) : null,
    queueLength: player.queue.length,
    queue: await Promise.all(
      Array.from(player.queue)
        .slice(0, 50)
        .map((t) => formatTrack(client, t)),
    ),
    history: await Promise.all(history.map((t) => formatTrack(client, t))),
  };
}

// Replace the queue contents in place (works with Riffy's Array-based Queue)
function setQueue(player, items) {
  player.queue.length = 0;
  for (const t of items) player.queue.push(t);
}

function reply(status, data) {
  return { status, data };
}

function createActions(client) {
  const actions = Object.create(null);
  const selections = new Map();

  actions.installed = async ({ ids }) =>
    reply(
      200,
      ids.filter((id) => client.guilds.cache.has(id)),
    );

  // Get live state for a guild
  actions['state'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    return reply(200, await formatPlayerState(client, player));
  };

  // Skip current track
  actions['skip'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    if (player.loop === 'track') player.setLoop('none');
    player.stop();
    return reply(200, { ok: true });
  };

  // Pause / Resume toggle
  actions['pause'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const shouldPause = typeof body.paused === 'boolean' ? body.paused : !player.paused;
    await player.pause(shouldPause);
    player.playing = !shouldPause && Boolean(player.current);
    return reply(200, { ok: true, paused: player.paused });
  };

  // Set volume (0–100)
  actions['volume'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const raw = Number(body.volume);
    const vol = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
    player.setVolume(vol);
    return reply(200, { ok: true, volume: player.volume });
  };

  // Loop mode ("none" | "track" | "queue")
  actions['loop'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const mode = ['none', 'track', 'queue'].includes(body.mode) ? body.mode : 'none';
    player.setLoop(mode);
    return reply(200, { ok: true, loop: player.loop });
  };

  actions.filter = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    if (typeof body.preset !== 'string' || !Object.hasOwn(presets, body.preset) || body.preset === 'earrape')
      return reply(400, { error: 'Unsupported filter' });
    await applyPreset(player, body.preset);
    return reply(200, { preset: player.preset });
  };

  // Clear queue
  actions['clear'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    player.queue.clear();
    return reply(200, { ok: true });
  };

  // Stop & disconnect
  actions['stop'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    player.stop();
    player.destroy();
    return reply(200, { ok: true });
  };

  // Shuffle the queue (Fisher–Yates)
  actions['shuffle'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const items = Array.from(player.queue);
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    setQueue(player, items);
    return reply(200, { ok: true });
  };

  // Remove one track from the queue by index
  actions['remove'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const index = Number(body.index);
    const items = Array.from(player.queue);
    if (!Number.isInteger(index) || index < 0 || index >= items.length) {
      return reply(400, { error: 'Invalid index' });
    }
    const [removed] = items.splice(index, 1);
    setQueue(player, items);
    return reply(200, { ok: true, removed: removed?.info?.title });
  };

  // Move a queue item from one position to another
  actions['move'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const from = Number(body.from);
    const to = Number(body.to);
    const items = Array.from(player.queue);
    const valid = (n) => Number.isInteger(n) && n >= 0 && n < items.length;
    if (!valid(from) || !valid(to)) {
      return reply(400, { error: 'Invalid position' });
    }
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    setQueue(player, items);
    return reply(200, { ok: true });
  };

  // Seek within the current track (position in ms)
  actions['seek'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    const track = player.current;
    if (!track) return reply(409, { error: 'Nothing is playing' });
    if (track.info.isStream || track.info.stream) return reply(409, { error: "Can't seek a live stream" });
    const raw = Number(body.position);
    if (!Number.isFinite(raw)) return reply(400, { error: 'Invalid position' });
    const position = Math.max(0, Math.min(track.info.length - 1000, Math.floor(raw)));
    player.seek(position);
    player.position = position;
    return reply(200, { ok: true, position });
  };

  // Autoplay on/off
  actions['autoplay'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    player.autoplayEnabled = typeof body.enabled === 'boolean' ? body.enabled : !player.autoplayEnabled;
    return reply(200, { ok: true, autoplay: Boolean(player.autoplayEnabled) });
  };

  // 24/7 mode on/off
  actions['247'] = async ({ guildId, body }) => {
    const player = client.riffy.players.get(guildId);
    if (!player) return reply(404, { error: 'No active player' });
    player.is247 = typeof body.enabled === 'boolean' ? body.enabled : !player.is247;
    return reply(200, { ok: true, is247: Boolean(player.is247) });
  };

  // Keep resolved tracks on the bot. Browsers receive only short-lived selection IDs.
  async function find(body, userId) {
    const query = String(body.query || '')
      .trim()
      .slice(0, 500);
    if (!query) return reply(400, { error: 'Enter a song name or link.' });
    if (/^https?:/i.test(query)) {
      const url = URL.canParse(query) && new URL(query);
      const providers = [
        'soundcloud.com',
        'youtube.com',
        'youtu.be',
        'deezer.com',
        'bandcamp.com',
        'spotify.com',
        'music.apple.com',
        'tidal.com',
      ];
      if (
        !url ||
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.port ||
        !providers.some((host) => url.hostname === host || url.hostname.endsWith('.' + host))
      ) {
        return reply(400, { error: 'Use an HTTPS music provider link or a track name.' });
      }
    }
    const result = await resolveMusic(client.riffy, query, userId, body.source);
    if (!result?.tracks?.length)
      return reply(404, { error: result?.searchError || 'No matches. Try a different source.' });
    return result;
  }

  actions.search = async ({ guildId, userId, body }) => {
    const result = await find(body, userId);
    if (result.status) return result;
    const key = guildId + ':' + userId;
    const id = randomUUID();
    const tracks = result.tracks.slice(0, 8);
    if (selections.size >= 500) selections.delete(selections.keys().next().value);
    selections.set(key, { id, tracks, expires: Date.now() + 120000 });
    return reply(200, { id, tracks: await Promise.all(tracks.map((track) => formatTrack(client, track))) });
  };

  actions.play = async ({ guildId, userId, body }) => {
    let added;
    if (body.selection) {
      const item = selections.get(guildId + ':' + userId);
      const track =
        item &&
        item.id === body.selection &&
        item.expires > Date.now() &&
        Number.isInteger(body.index) &&
        item.tracks[body.index];
      if (!track) return reply(409, { error: 'Search expired. Search again to refresh the results.' });
      added = [track];
    } else {
      const result = await find(body, userId);
      if (result.status) return result;
      added = result.loadType === 'playlist' ? result.tracks : [result.tracks[0]];
    }
    let player = client.riffy.players.get(guildId);
    if (!player) {
      const voice = client.guilds.cache.get(guildId).voiceStates.cache.get(userId)?.channel;
      if (!voice || voice.type !== ChannelType.GuildVoice)
        return reply(409, { error: 'Join a voice channel in this server first.' });
      if (!voice.joinable || !voice.speakable)
        return reply(403, { error: 'Allow Cerberus to connect and speak in your channel.' });
      player = client.riffy.createConnection({
        guildId,
        voiceChannel: voice.id,
        textChannel: voice.id,
        deaf: true,
      });
    }
    for (const track of added) {
      track.info.requester = userId;
      player.queue.add(track);
    }
    if (!player.playing && !player.paused && !player.dashboardStarting) {
      player.dashboardStarting = true;
      try {
        await player.play();
      } finally {
        player.dashboardStarting = false;
      }
    }
    return reply(200, { added: added.length, title: added[0].info.title });
  };

  return actions;
}

function connectDashboard(client) {
  const url = process.env.DASHBOARD_URL?.trim();
  if (!url) return;
  const token = process.env.DASHBOARD_LINK_TOKEN?.trim();
  const target = URL.canParse(url) && new URL(url);
  if (
    !target ||
    target.origin !== url.replace(/\/$/, '') ||
    !(
      target.protocol === 'https:' ||
      (target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname))
    ) ||
    !token ||
    token.length < 32
  ) {
    console.warn('Dashboard disabled. Check DASHBOARD_URL and DASHBOARD_LINK_TOKEN.');
    return;
  }
  const actions = createActions(client);
  const checks = new Map();
  async function handle(message) {
    try {
      const action = actions[message.action];
      if (!action) return reply(400, { error: 'Unknown action' });
      if (message.action !== 'installed') {
        const { guildId, userId } = message;
        const guild = client.guilds.cache.get(guildId);
        if (!guild) return reply(404, { error: 'Add Cerberus to this server first.' });
        const key = guildId + ':' + userId;
        if (message.action !== 'state' || !(checks.get(key) > Date.now())) {
          const member = await guild.members.fetch({ user: userId, force: true }).catch(() => null);
          if (!member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
            checks.delete(key);
            return reply(403, { error: 'Manage Server permission required.' });
          }
          if (checks.size >= 1000) checks.delete(checks.keys().next().value);
          checks.set(key, Date.now() + 30000);
        }
      }
      return await action(message);
    } catch (error) {
      console.error('Dashboard request failed', error.message);
      return reply(500, { error: 'Player request failed' });
    }
  }
  if (process.env.DASHBOARD_TRANSPORT === 'fps') {
    return require('./fpsLink').connectFps(target, token, client.user.id, handle);
  }
  const socket = require('socket.io-client').io(target.origin, {
    auth: { token, clientId: client.user.id },
    transports: ['websocket'],
    reconnectionDelayMax: 30000,
  });
  socket.on('connect', () => console.log('Remote dashboard connected'));
  socket.on('connect_error', () => {
    if (!socket.active) console.warn('Dashboard connection refused. Check the link token.');
  });
  socket.on('request', async (message, ack) => {
    if (typeof ack !== 'function') return;
    ack(await handle(message));
  });
  return socket;
}

module.exports = { connectDashboard };
