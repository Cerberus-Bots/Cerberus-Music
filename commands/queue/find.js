const { ApplicationCommandOptionType } = require('discord.js');
const { session, line } = require('../../util/sessionCommand');
module.exports = session(
  'find',
  'Find upcoming tracks by song or artist.',
  [
    {
      name: 'query',
      description: 'Title or artist',
      type: ApplicationCommandOptionType.String,
      required: true,
      max_length: 100,
    },
  ],
  (player, opts) => {
    const query = opts.getString('query').trim().toLowerCase();
    if (!query) return 'Enter a title or artist.';
    const matches = [];
    player.queue.forEach((t, i) => {
      if (
        [t.info.title, t.info.author].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(query),
        )
      )
        matches.push(i);
    });
    if (!matches.length)
      return { body: '> No matches in the upcoming queue. Try another artist or title.' };
    const rows = matches.slice(0, 10).map((i) => line(player.queue[i], i + 1));
    if (matches.length > 10) rows.push('> + ' + (matches.length - 10) + ' more matches');
    return { body: rows.join('\n') };
  },
);
