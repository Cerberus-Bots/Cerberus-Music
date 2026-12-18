const { queueCard } = require('../../util/queueCard');
/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /queue — shows the current track + up to 10 upcoming tracks.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'queue',
  description: 'View the current music queue',
  permissions: PermissionFlagsBits.SendMessages,
  options: [],

  run: async (client, interaction) => {
    try {
      const player = client.riffy.players.get(interaction.guildId);

      if (!player || !player.current) {
        return await interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#ff0000')
              .setDescription('❌ There is no song currently playing.'),
          ],
          flags: MessageFlags.Ephemeral,
        });
      }

      const embed = queueCard(player);
      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('[Queue Command Error]:', error);
      await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
  },
};
