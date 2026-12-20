const { ApplicationCommandOptionType } = require('discord.js');

const { Track } = require('riffy');

const providers = {
  scsearch: 'SoundCloud',
  dzsearch: 'Deezer',
  spsearch: 'Spotify',
  ytsearch: 'YouTube',
};

const sourceOption = {
  name: 'source',
  description: 'Choose a service or leave blank for SoundCloud then Deezer. Leave blank for links.',
  type: ApplicationCommandOptionType.String,
  required: false,
  choices: Object.entries(providers).map(([value, name]) => ({ name, value })),
};

async function resolveMusic(riffy, query, requester, source) {
  query = query.trim();
  if (/^https?:\/\//i.test(query)) {
    if (/^https:\/\/open\.spotify\.com\//i.test(query)) {
      for (const node of riffy.leastUsedNodes) {
        try {
          const result = await riffy.resolve({ query, requester, node });
          if (result?.tracks?.length) return result;
        } catch {
          // The next connected node may have a working LavaSrc installation.
        }
      }
      return { loadType: 'empty', tracks: [], searchError:
        'No connected node could load this Spotify link. Try a song name or ask the host to check LavaSrc and Spotify access.' };
    }
    return riffy.resolve({ query, requester });
  }
  const sources = source ? [source] : ['scsearch', 'dzsearch'];
  // Riffy.resolve retries empty searches as Spotify and YouTube IDs.
  // Use the v4 search endpoint directly so only real links use URL resolution.
  const nodes = riffy.leastUsedNodes;
  if (!nodes.length) return { loadType: 'empty', tracks: [], searchError: 'No music server is connected.' };
  const failed = [];
  for (const service of sources) {
    if (!query || !Object.hasOwn(providers, service)) break;
    // A broken decoder on one server should not prevent other nodes from searching.
    for (const node of nodes) {
      try {
        const identifier = encodeURIComponent(service + ':' + query);
        const result = await node.rest.makeRequest('GET', '/v4/loadtracks?identifier=' + identifier);
        if (result.loadType === 'empty') break;
        if (result.loadType !== 'search' || !Array.isArray(result.data)) {
          throw new Error(result.data?.cause || result.data?.message || 'Search unavailable');
        }
        const tracks = result.data
          .filter(
            (track) =>
              track.encoded && track.info?.sourceName?.toLowerCase() === providers[service].toLowerCase(),
          )
          .map((track) => new Track(track, requester, node));
        if (tracks.length) return { loadType: 'search', tracks };
        break;
      } catch (error) {
        console.warn('[music search]', service, error.message);
        if (!failed.includes(providers[service])) failed.push(providers[service]);
      }
    }
  }
  const searchError = failed.length
    ? failed.join(' and ') + ' search failed on the music server. Try a direct track link.'
    : null;
  return { loadType: 'empty', tracks: [], searchError };
}

module.exports = { resolveMusic, sourceOption };
