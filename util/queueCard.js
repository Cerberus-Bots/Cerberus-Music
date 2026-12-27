const website = require('./website');
const { EmbedBuilder, escapeMarkdown } = require('discord.js');
const { clock } = require('./musicCard');
const { palette } = require('./brand');
const { footer } = require('./presentation');

function trackLine(track) {
  const info = track.info || {};
  const title = String(info.title || 'Untitled')
    .replace(/\s+/g, ' ')
    .trim();
  const duration = info.isStream ? 'LIVE' : info.length ? clock(info.length) : '—';
  const label = escapeMarkdown(title.length > 55 ? title.slice(0, 54) + '…' : title);
  return '**' + label + '**  ·  `' + duration + '`';
}

function queueCard(player) {
  const q = player.queue;
  const rows = q.slice(0, 10).map((t, i) => '`' + String(i + 1).padStart(2, '0') + '`  ' + trackLine(t));
  if (q.length > 10) rows.push('*+ ' + (q.length - 10) + ' more*');
  const info = player.current.info || {};
  const embed = new EmbedBuilder()
    .setColor(palette.queue)
    .setAuthor({ url: website, name: 'Cerberus Music   /   Listening queue' })
    .setDescription(
      '▶  **NOW PLAYING**\n' +
        trackLine(player.current) +
        '\n' +
        escapeMarkdown(String(info.author || 'Unknown artist').slice(0, 70)) +
        '\n\n**UP NEXT   ·   ' +
        q.length +
        '**\n' +
        (rows.join('\n') || 'The queue is open. Add a song with `/play`.'),
    )
    .setFooter({ text: footer() });
  if (typeof info.thumbnail === 'string' && /^https?:\/\//.test(info.thumbnail))
    embed.setThumbnail(info.thumbnail);
  if (q.length) embed.addFields({ name: 'Manage the queue', value: '`/shuffle`   `/skip`   `/move`' });
  return embed;
}
module.exports = { queueCard };
