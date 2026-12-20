const { session, line } = require('../../util/sessionCommand');
module.exports = session(
  'history',
  'See up to ten recent tracks from this voice session.',
  [],
  (player) => {
    const tracks = (player.history || []).slice(-10).reverse();
    return {
      body: tracks.length
        ? tracks.map((t, i) => line(t, i + 1)).join('\n')
        : '> No tracks have ended in this session yet.',
    };
  },
);
