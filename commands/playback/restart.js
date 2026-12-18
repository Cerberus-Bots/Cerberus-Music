const { session, line } = require('../../util/sessionCommand');
module.exports = session(
  'restart',
  'Return the current song to the beginning without changing the queue.',
  [],
  async (player) => {
    const info = player.current?.info;
    if (!info) return 'Nothing is playing.';
    if (info.isStream || info.seekable === false || info.isSeekable === false || !(info.length > 0))
      return 'This stream or track cannot be rewound.';
    await player.seek(0);
    return {
      body:
        '> Position set to **0:00**' +
        (player.paused ? ' · Still paused' : '') +
        '\n' +
        line(player.current, 1),
    };
  },
);
