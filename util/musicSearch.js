const { ApplicationCommandOptionType } = require('discord.js');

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
  for (const service of sources) {
    if (!query || !Object.hasOwn(providers, service)) break;
    try {
      const result = await riffy.resolve({ query, requester, source: service });
      // Riffy can retry a miss as a Spotify or YouTube ID.
      const tracks = result.tracks.filter(track =>
        track.info?.sourceName?.toLowerCase() === providers[service].toLowerCase());
      if (tracks.length) return { ...result, tracks };
    } catch (error) {
      console.warn('[music search]', service, error.message);
    }
  }
  return { loadType: 'empty', tracks: [] };
}

module.exports = { resolveMusic, sourceOption };
