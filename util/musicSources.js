// Public platform URLs are deliberately scoped to known media hosts. A node's
// /v4/info may advertise other managers, but that does not authorize arbitrary
// fetches, local files, adult-content sites or TTS protocols.
const searchProviders = {
  scsearch: { title: 'SoundCloud', manager: 'soundcloud' },
  dzsearch: { title: 'Deezer', manager: 'deezer' },
  spsearch: { title: 'Spotify', manager: 'spotify' },
  ytsearch: { title: 'YouTube', manager: 'youtube' },
  ytmsearch: { title: 'YouTube Music', manager: 'youtube' },
  amsearch: { title: 'Apple Music', manager: 'applemusic' },
  jssearch: { title: 'JioSaavn', manager: 'jiosaavn' },
  gaanasearch: { title: 'Gaana', manager: 'gaana' },
  bcsearch: { title: 'Bandcamp', manager: 'bandcamp' },
  tdsearch: { title: 'Tidal', manager: 'tidal' },
  qbsearch: { title: 'Qobuz', manager: 'qobuz' },
};

const linkProviders = [
  { title: 'YouTube', manager: 'youtube',
    match: (url) =>
      (['youtube.com', 'www.youtube.com', 'music.youtube.com', 'm.youtube.com'].includes(url.hostname) &&
        /^\/(?:watch|playlist|shorts\/[^/]+|live\/[^/]+|embed\/[^/]+)\/?$/.test(url.pathname)) ||
      (url.hostname === 'youtu.be' && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) },
  { title: 'Spotify', manager: 'spotify', hosts: ['open.spotify.com'],
    path: /^\/(?:intl-[a-z-]+\/)?(?:track|album|playlist|artist|episode|show)\/[^/]+\/?$/i },
  { title: 'SoundCloud', manager: 'soundcloud',
    hosts: ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com', 'on.soundcloud.com'],
    path: /^\/[^/]+(?:\/[^/]+)*\/?$/ },
  { title: 'Deezer', manager: 'deezer', hosts: ['deezer.com', 'www.deezer.com'],
    path: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:track|album|playlist|artist)\/[^/]+\/?$/i },
  { title: 'Apple Music', manager: 'applemusic', hosts: ['music.apple.com'],
    path: /^\/[a-z]{2}\/(?:album|playlist|artist|song|music-video)\//i },
  { title: 'Bandcamp', manager: 'bandcamp',
    match: (url) => (url.hostname === 'bandcamp.com' || url.hostname.endsWith('.bandcamp.com')) &&
      /^\/(?:track|album)\/[^/]+\/?$/.test(url.pathname) },
  { title: 'JioSaavn', manager: 'jiosaavn', hosts: ['jiosaavn.com', 'www.jiosaavn.com'],
    path: /^\/(?:song|album|artist|featured|playlist)\// },
  { title: 'Gaana', manager: 'gaana', hosts: ['gaana.com', 'www.gaana.com'],
    path: /^\/(?:song|album|playlist|artist)\// },
  { title: 'Tidal', manager: 'tidal', hosts: ['tidal.com', 'www.tidal.com', 'listen.tidal.com'],
    path: /^\/(?:browse\/)?(?:track|album|playlist|artist)\// },
  { title: 'Qobuz', manager: 'qobuz', hosts: ['open.qobuz.com', 'play.qobuz.com', 'www.qobuz.com'],
    path: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:track|album|playlist|artist)\//i },
  { title: 'Amazon Music', manager: 'amazonmusic',
    hosts: ['music.amazon.com', 'music.amazon.co.uk', 'music.amazon.de', 'music.amazon.fr',
      'music.amazon.it', 'music.amazon.es', 'music.amazon.in', 'music.amazon.co.jp',
      'music.amazon.ca', 'music.amazon.com.au', 'music.amazon.com.br', 'music.amazon.com.mx'],
    path: /^\/(?:tracks|albums|playlists|artists|user-playlists|podcasts)\// },
  { title: 'Pandora', manager: 'pandora', hosts: ['pandora.com', 'www.pandora.com'],
    path: /^\/(?:artist|playlist|station|podcast)\// },
  { title: 'Twitch', manager: 'twitch', hosts: ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv', 'clips.twitch.tv'],
    path: /^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/ },
  { title: 'Vimeo', manager: 'vimeo', hosts: ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'],
    path: /^\/(?:video\/)?\d+(?:\/[a-zA-Z0-9]+)?\/?$/ },
  { title: 'Audiomack', manager: 'audiomack', hosts: ['audiomack.com', 'www.audiomack.com'],
    path: /^\/[^/]+\/(?:song|album|playlist)\/[^/]+\/?$/ },
  { title: 'Shazam', manager: 'shazam', hosts: ['shazam.com', 'www.shazam.com'],
    path: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:song|track)\/\d+(?:\/[^/]+)?\/?$/i },
  { title: 'Clyp', manager: 'clypit', hosts: ['clyp.it', 'www.clyp.it'],
    path: /^\/[a-zA-Z0-9]+\/?$/ },
  { title: 'OC ReMix', manager: 'ocremix', hosts: ['ocremix.org', 'www.ocremix.org'],
    path: /^\/remix\/OCR\d+\/?$/i },
  { title: 'TikTok', manager: 'tiktok', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
    path: /^\/(?:@[^/]+\/video\/\d+|t\/[a-zA-Z0-9]+|[a-zA-Z0-9]+)\/?$/ },
  { title: 'Mixcloud', manager: 'mixcloud', hosts: ['mixcloud.com', 'www.mixcloud.com'],
    path: /^\/[^/]+\/[^/]+\/?$/ },
  // v.redd.it is the dedicated media hostname. Do not forward arbitrary
  // Reddit post URLs, which may link out to other, unapproved destinations.
  { title: 'Reddit media', manager: 'reddit', hosts: ['v.redd.it'],
    path: /^\/[a-zA-Z0-9]+(?:\/[a-zA-Z0-9_.-]+)?\/?$/ },
  { title: 'GetYarn', manager: 'getyarn.io', hosts: ['getyarn.io', 'www.getyarn.io'],
    path: /^\/yarn-clip\/[a-f0-9-]{36}\/?$/i },
];

function classifyLink(input) {
  // Disallow URL credentials, nonstandard ports, whitespace/controls,
  // backslash normalization, and known private/share-token query parameters.
  if (typeof input !== 'string' || input.length > 2048 ||
      !/^https?:\/\//i.test(input) || /[\s\\<>\x00-\x1f\x7f]/.test(input)) return null;
  let url;
  try { url = new URL(input); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) ||
      url.username || url.password || url.port ||
      [...url.searchParams.keys()].some(k => /^(?:access_token|token|secret_token|auth|signature|key)$/i.test(k))) return null;
  return linkProviders.find(provider => provider.match ? provider.match(url) :
    provider.hosts.includes(url.hostname) && provider.path.test(url.pathname)) || null;
}

// Unknown metadata is permitted for compatibility while Riffy is obtaining
// /v4/info; known capability absence is not retried on that node.
function supportsManager(node, manager) {
  const sources = node.info?.sourceManagers;
  return !Array.isArray(sources) || sources.some(source => typeof source === 'string' &&
    source.toLowerCase() === manager);
}

function looksLikeNonSearch(query) {
  return /^[a-z][a-z\d+.-]*:(?:\/|\S)/i.test(query) ||
    /^[/\\~]/.test(query);
}

module.exports = { searchProviders, classifyLink, supportsManager, looksLikeNonSearch };
