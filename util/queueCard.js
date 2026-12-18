const { EmbedBuilder, escapeMarkdown } = require('discord.js');
const { clock } = require('./musicCard');

function line(track) {
  const info = track.info || {};
  const title = String(info.title || 'Untitled')
    .replace(/\s+/g, ' ')
    .trim();
  const duration = info.isStream ? 'LIVE' : info.length ? clock(info.length) : '—';
  return escapeMarkdown(title.length > 74 ? title.slice(0, 73) + '…' : title) + '  ·  ' + duration;
}

function queueCard(player) {
  const queue = player.queue;
  const rows = queue
    .slice(0, 10)
    .map((track, index) => '**' + String(index + 1).padStart(2, '0') + '**   ' + line(track));
  if (queue.length > 10) rows.push('… and ' + (queue.length - 10) + ' more');
  return new EmbedBuilder()
    .setColor(0x50dcff)
    .setAuthor({ name: 'Listening queue' })
    .setDescription(
      '**NOW PLAYING**\n' +
        line(player.current) +
        '\n\n**UP NEXT**\n' +
        (rows.join('\n') || 'Add another song with `/play`.'),
    )
    .setFooter({ text: queue.length + ' waiting  •  /shuffle  ·  /skip  ·  /move' });
}

module.exports = { queueCard };
