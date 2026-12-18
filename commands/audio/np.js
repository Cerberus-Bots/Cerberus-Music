/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { musicCard } = require('../../util/musicCard');

async function nowPlaying(client, interaction) {
  try {
    await interaction.deferReply();

    const player = client.riffy.players.get(interaction.guildId);

    if (!player || !player.current) {
      return await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor('#ff0000')
            .setDescription('❌ There is no song currently playing.'),
        ],
      });
    }

    await interaction.editReply(await musicCard(player, player.current));
  } catch (error) {
    console.error('[NP Command Error]:', error);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content: '❌ An error occurred.' });
    } else {
      await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
  }
}

module.exports = {
  name: 'np',
  description: 'Displays the currently playing song',
  permissions: PermissionFlagsBits.SendMessages,
  options: [],
  run: nowPlaying,
};
