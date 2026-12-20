// Made by LowTideCoder
const { PermissionFlagsBits, MessageFlags, EmbedBuilder, escapeMarkdown } = require('discord.js');
const { clock } = require('./musicCard');
function line(track, number) {
  const info = track.info || {};
  const title = escapeMarkdown(
    String(info.title || 'Untitled')
      .replace(/\s+/g, ' ')
      .slice(0, 75),
  );
  const artist = escapeMarkdown(
    String(info.author || 'Unknown artist')
      .replace(/\s+/g, ' ')
      .slice(0, 50),
  );
  return (
    '> `' +
    String(number).padStart(2, '0') +
    '` **' +
    title +
    '** — ' +
    artist +
    (info.isStream ? ' · LIVE' : info.length ? ' · ' + clock(info.length) : '')
  );
}
function session(name, description, options, action) {
  return {
    name,
    description,
    options,
    permissions: PermissionFlagsBits.SendMessages,
    async run(client, i) {
      const player = client.riffy.players.get(i.guildId);
      const fail = (text) => i.reply({ content: '❌ ' + text, flags: MessageFlags.Ephemeral });
      if (!player) return fail('No active player. Start a track with /play.');
      if (!player.voiceChannel || i.member?.voice?.channelId !== player.voiceChannel)
        return fail('Join the same voice channel as Cerberus to use this command.');
      const result = await action(player, i.options);
      if (typeof result === 'string') return fail(result);
      return i.reply({ embeds: [new EmbedBuilder().setDescription(result.body)] });
    },
  };
}
module.exports = { session, line };
