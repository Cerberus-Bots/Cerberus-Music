const { ApplicationCommandOptionType } = require('discord.js');

const { Track } = require('riffy');

const providers = {
  scsearch: 'SoundCloud',
  dzsearch: 'Deezer',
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
    return riffy.resolve({ query, requester });
  }
  const sources = source ? [source] : ['scsearch', 'dzsearch'];
  // Riffy.resolve retries empty searches as Spotify and YouTube IDs.
  // Use the v4 search endpoint directly so only real links use URL resolution.
  const node = riffy.leastUsedNodes[0];
  const failed = [];
  for (const service of sources) {
    if (!query || !Object.hasOwn(providers, service)) break;
    try {
      const identifier = encodeURIComponent(service + ':' + query);
      const result = await node.rest.makeRequest('GET', '/v4/loadtracks?identifier=' + identifier);
      if (result.loadType === 'empty') continue;
      if (result.loadType !== 'search' || !Array.isArray(result.data)) {
        throw new Error(result.data?.cause || result.data?.message || 'Search unavailable');
      }
      const tracks = result.data.filter(track =>
        track.encoded && track.info?.sourceName?.toLowerCase() === providers[service].toLowerCase()
      ).map(track => new Track(track, requester, node));
      if (tracks.length) return { loadType: 'search', tracks };
    } catch (error) {
      console.warn('[music search]', service, error.message);
      failed.push(providers[service]);
    }
  }
  const searchError = failed.length
    ? failed.join(' and ') + ' search failed on the music server. Try a direct track link.'
    : null;
  return { loadType: 'empty', tracks: [], searchError };
}

module.exports = { resolveMusic, sourceOption };
