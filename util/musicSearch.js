const { ApplicationCommandOptionType } = require('discord.js');
const { Track } = require('riffy');
const { searchProviders, classifyLink, supportsManager, looksLikeNonSearch } = require('./musicSources');

const sourceOption = {
  name: 'source',
  description: 'Choose a service or leave blank for YouTube → Spotify → SoundCloud → Deezer. Leave blank for links.',
  type: ApplicationCommandOptionType.String,
  required: false,
  choices: Object.entries(searchProviders).map(([value, provider]) => ({ name: provider.title, value })),
};

function empty(searchError = null) { return { loadType: 'empty', tracks: [], searchError }; }

// Share current load and failure history with playback recovery.
const { rankNodes, beginLookup } = require('./nodeHealth');
function availableNodes(riffy, preferredNode) {
  return rankNodes(riffy, { preferredNode }).filter(node => node.rest?.makeRequest);
}

async function loadTracks(node, identifier, timeout = 10000) {
  let timer;
  const finish = beginLookup(node);
  let failed = false;
  try {
    return await Promise.race([
      node.rest.makeRequest('GET', '/v4/loadtracks?identifier=' + encodeURIComponent(identifier)),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Lookup timed out')), timeout);
      }),
    ]);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    clearTimeout(timer);
    finish(failed);
  }
}

function safeTracks(data, provider, requester, node) {
  if (!Array.isArray(data)) return [];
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
    if (source) return empty('Send a link without choosing a source, or search by artist and song title.');
    if (!nodes.length) return empty('No eligible music server is connected.');
    return resolveLink(nodes, query, link, requester);
  }
  if (looksLikeNonSearch(query)) return empty('That link or identifier is not supported. Use a public link from a supported music service.');
  if (!nodes.length) return empty('No eligible music server is connected.');
  if (source && !Object.hasOwn(searchProviders, source)) return empty('Choose a supported music search service.');
  const sources = source ? [source] : ['ytsearch', 'spsearch', 'scsearch', 'dzsearch'];
  const failed = [];
  let eligible = false;
  // Riffy.resolve retries empty searches as Spotify and YouTube IDs. Use the
  // v4 endpoint directly so an empty explicit search stays on its source.
  for (const service of sources) {
    const provider = searchProviders[service];
    const deadline = performance.now() + 4500;
    for (const node of nodes) {
      if (!supportsManager(node, provider.manager)) continue;
      eligible = true;
      try {
        const remaining = deadline - performance.now();
        if (remaining <= 0) break;
        const result = await loadTracks(node, service + ':' + query, Math.min(3000, remaining));
        if (node.connected === false || node.sessionId === null) continue;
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

module.exports = { resolveMusic, sourceOption, createResolvedPlayer };
