const { ApplicationCommandOptionType } = require('discord.js');
const { session, line } = require('../../util/sessionCommand');
module.exports = session(
  'swap',
  'Exchange two upcoming songs without interrupting playback.',
  ['first', 'second'].map((name) => ({
    name,
    description: 'Queue position from /queue',
    type: ApplicationCommandOptionType.Integer,
    min_value: 1,
    required: true,
  })),
  (player, opts) => {
    const q = player.queue,
      a = opts.getInteger('first') - 1,
      b = opts.getInteger('second') - 1;
    if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n < q.length) || a === b)
      return 'Choose two different positions from /queue.';
    [q[a], q[b]] = [q[b], q[a]];
    return { body: line(q[a], a + 1) + '\n' + line(q[b], b + 1) };
  },
);
