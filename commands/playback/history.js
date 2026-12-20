const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { line } = require('../../util/sessionCommand');
const { recentHistory } = require('../../util/recentHistory');

module.exports = {
  name: 'history',
  description: 'See up to ten recent tracks from this voice session.',
  options: [],
  permissions: PermissionFlagsBits.SendMessages,
  async run(client, interaction) {
    const player = client.riffy.players.get(interaction.guildId);
    const snapshot = player ? undefined : recentHistory(client, interaction.guildId);
    const voice = player?.voiceChannel || snapshot?.voiceChannel;
    const fail = (text) => interaction.reply({ content: '❌ ' + text, flags: MessageFlags.Ephemeral });
    if (!player && !snapshot) return fail('No recent playback. Start a track with /play.');
    if (!voice || interaction.member?.voice?.channelId !== voice)
      return fail('Join the same voice channel as this playback session.');
    const tracks = (player?.history || snapshot?.tracks || []).slice(-10).reverse();
    return interaction.reply({
      embeds: [new EmbedBuilder().setDescription(tracks.length
        ? tracks.map((track, i) => line(track, i + 1)).join('\n')
        : '> No tracks have ended in this session yet.')],
    });
  },
};
