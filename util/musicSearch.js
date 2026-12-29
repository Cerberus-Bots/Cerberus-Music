const { ApplicationCommandOptionType } = require('discord.js');
const { Track } = require('riffy');
const { searchProviders, classifyLink, supportsManager, looksLikeNonSearch } = require('./musicSources');

const YOUTUBE_NOTICE = '🔒 YouTube and YouTube Music are reserved for future Cerberus Premium. Playback is not available yet; a subscription alone does not grant audio streaming rights.';
function isRestrictedProvider(provider) { return provider?.manager === 'youtube'; }
function selectionLabel(provider) {
  if (isRestrictedProvider(provider)) return provider.title + ' · Premium (unavailable)';
  if (provider.manager === 'spotify') return provider.title + ' (metadata)';
  return provider.title;
}

const sourceOption = {
  name: 'source',
  description: 'Choose a service or leave blank for SoundCloud then Deezer. Leave blank for links.',
  type: ApplicationCommandOptionType.String,
  required: false,
  choices: Object.entries(searchProviders).map(([value, provider]) => ({ name: selectionLabel(provider), value })),
};

function empty(searchError = null) { return { loadType: 'empty', tracks: [], searchError }; }

// Riffy's leastUsedNodes is ordered by lifetime completed REST calls. That
// alone can overload a busy or slow node, especially when several guilds
// issue commands at once. Keep the current in-flight count weakly keyed by
// node, so a disconnected/replaced node cannot be retained by this module.
const pendingLookups = new WeakMap();
function availableNodes(riffy, preferredNode) {
  const nodes = (riffy.leastUsedNodes || []).filter(node =>
    node && node.connected !== false && node.sessionId !== null && node.rest?.makeRequest);
  if (preferredNode) return nodes.filter(node => node === preferredNode);
  const localPlayers = new Map();
  for (const player of riffy.players?.values?.() || []) {
    localPlayers.set(player.node, (localPlayers.get(player.node) || 0) + 1);
  }
  const load = node => {
    // Reported counts include our own sessions (and may lag). Do not add
    // local players twice, but never ignore an active local session.
    const reported = Number.isFinite(node.stats?.players) ? Math.max(0, node.stats.players) : 0;
    return Math.max(reported, localPlayers.get(node) || 0) + (pendingLookups.get(node) || 0);
  };
  // Stable sort preserves Riffy's order when current load is equal.
  return nodes.sort((a, b) => load(a) - load(b));
}

// Show only search services explicitly reported by an eligible ready node.
// Metadata not yet received is not evidence that a service is available.
function availableSearchSources(riffy, preferredNode) {
  const nodes = availableNodes(riffy, preferredNode);
  return Object.entries(searchProviders).filter(([, provider]) =>
    nodes.some(node => Array.isArray(node.info?.sourceManagers) && supportsManager(node, provider.manager)))
    .map(([value, provider]) => ({ label: selectionLabel(provider), value }));
}

function needsSourcePicker(query, source) {
  return !source && typeof query === 'string' && query.length > 0 && query.length <= 2048 &&
    !classifyLink(query) && !looksLikeNonSearch(query);
}

async function loadTracks(node, identifier) {
  pendingLookups.set(node, (pendingLookups.get(node) || 0) + 1);
  try {
    return await node.rest.makeRequest('GET', '/v4/loadtracks?identifier=' + encodeURIComponent(identifier));
  } finally {
    const remaining = pendingLookups.get(node) - 1;
    if (remaining) pendingLookups.set(node, remaining);
    else pendingLookups.delete(node);
  }
}

function safeTracks(data, provider, requester, node) {
  if (!Array.isArray(data) || isRestrictedProvider(provider)) return [];
  return data.filter(track => {
    const info = track?.info;
    const link = classifyLink(info?.uri);
    // Some Spotify playlists expose local files as identifier "local".
    // Never accept them or forward a non-HTTP or unapproved returned URL.
    return typeof track?.encoded === 'string' && track.encoded.length > 0 &&
      typeof info?.sourceName === 'string' && info.sourceName.toLowerCase() === provider.manager &&
      info.identifier !== 'local' && link?.manager === provider.manager;
  }).map(track => new Track(track, requester, node));
}

async function resolveLink(nodes, query, provider, requester) {
  for (const node of nodes) {
    if (!supportsManager(node, provider.manager)) continue;
    try {
      const result = await loadTracks(node, query);
      const data = result?.loadType === 'track' ? [result.data] :
        result?.loadType === 'playlist' ? result.data?.tracks :
        result?.loadType === 'search' ? result.data : [];
      const tracks = safeTracks(data, provider, requester, node);
      if (tracks.length) return { loadType: result.loadType, tracks, node,
        playlistInfo: result.loadType === 'playlist' ? result.data?.info : null };
    } catch {
      // Try only another explicitly configured, eligible node; do not repeat
      // a search on another service or echo node/URL errors to the user.
    }
  }
  return empty('No eligible connected node could load this ' + provider.title +
    ' link. Ask the node operator to check the source plugin and authorized access.');
}

// When there is an active voice player, resolve on its own node so an encoded
// track from a different plugin installation does not enter the shared queue.
async function resolveMusic(riffy, query, requester, source, { preferredNode } = {}) {
  if (typeof query !== 'string') return empty('Enter a song name or supported music link.');
  query = query.trim();
  if (!query || query.length > 2048) return empty('Enter a song name or supported music link.');
  const nodes = availableNodes(riffy, preferredNode);
  const link = classifyLink(query);
  if (link) {
    if (isRestrictedProvider(link)) return empty(YOUTUBE_NOTICE);
    if (source) return empty('Send a link without choosing a source, or search by artist and song title.');
    if (!nodes.length) return empty('No eligible music server is connected.');
    return resolveLink(nodes, query, link, requester);
  }
  if (looksLikeNonSearch(query)) return empty('That link or identifier is not supported. Use a public link from a supported music service.');
  if (source && !Object.hasOwn(searchProviders, source)) return empty('Choose a supported music search service.');
  if (source && isRestrictedProvider(searchProviders[source])) return empty(YOUTUBE_NOTICE);
  if (!nodes.length) return empty('No eligible music server is connected.');
  const sources = source ? [source] : ['scsearch', 'dzsearch'];
  const failed = [];
  let eligible = false;
  // Riffy.resolve retries empty searches as Spotify and YouTube IDs. Use the
  // v4 endpoint directly so an empty explicit search stays on its source.
  for (const service of sources) {
    const provider = searchProviders[service];
    for (const node of nodes) {
      if (!supportsManager(node, provider.manager)) continue;
      eligible = true;
      try {
        const result = await loadTracks(node, service + ':' + query);
        if (result?.loadType === 'empty') continue;
        if (result?.loadType !== 'search' || !Array.isArray(result.data)) throw new Error('Search unavailable');
        const tracks = safeTracks(result.data, provider, requester, node);
        if (tracks.length) return { loadType: 'search', tracks, node };
      } catch {
        // Never log a private search query or credentials in a node error.
        if (!failed.includes(provider.title)) failed.push(provider.title);
      }
    }
  }
  const searchError = !eligible ? 'No eligible connected node reports the requested music sources.' :
    failed.length ? failed.join(' and ') + ' search failed on the music server. Try a supported track link.' : null;
  return empty(searchError);
}

// Riffy autoplay can resolve through another source/node. Instead search by
// the previous artist on the same ready node, never across a restricted source.
// Recheck identity/queue after the asynchronous lookup before adding a track.
const pendingAutoplay = new WeakSet();
async function queueRelatedTrack(riffy, player) {
  const previous = player.previous;
  const manager = previous?.info?.sourceName?.toLowerCase();
  const source = Object.keys(searchProviders).find(key => searchProviders[key].manager === manager);
  const current = player.current;
  const node = player.node;
  const voice = player.voiceChannel;
  const valid = () => riffy.players.get(player.guildId) === player && player.autoplayEnabled &&
    player.node === node && player.voiceChannel === voice && player.current === current &&
    player.previous === previous && !player.playing && !player.paused && !player.queue.length;
  if (pendingAutoplay.has(player)) return true;
  if (!source || isRestrictedProvider(searchProviders[source]) || !node || !valid()) return false;
  const artist = previous.info.author;
  if (typeof artist !== 'string' || !artist.trim()) return false;
  pendingAutoplay.add(player);
  try {
    const result = await resolveMusic(riffy, artist.slice(0, 200), previous.info.requester, source, { preferredNode: node });
    if (!valid()) return false;
    const recent = new Set([previous, ...(player.history || [])].map(track => track?.info?.uri));
    const next = result.tracks.find(track => !recent.has(track.info.uri));
    if (!next) return false;
    player.queue.add(next);
    await player.play();
    return true;
  } finally { pendingAutoplay.delete(player); }
}

// Riffy.createConnection chooses the least-used node anew, after the lookup
// changed its request count. Explicitly keep the node which encoded the result.
function createResolvedPlayer(riffy, node, options) {
  if (!node || !availableNodes(riffy, node).length) return null;
  if (node.sessionId === null) return null; // WS open without a ready session
  const existing = riffy.players.get(options.guildId);
  if (existing) return existing.node === node ? existing : null;
  if (!riffy.initiated) return null;
  return riffy.createPlayer(node, options);
}

module.exports = { resolveMusic, sourceOption, createResolvedPlayer, availableSearchSources, needsSourcePicker, queueRelatedTrack, YOUTUBE_NOTICE };
