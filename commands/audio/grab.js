/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /grab — DMs the user an embed with the currently playing track's title,
// artist, thumbnail, and a clickable link.

const { MessageFlags, PermissionFlagsBits } = require('discord.js');
const { musicCard } = require('../../util/musicCard');

module.exports = {
  name: 'grab',
  description: 'DM yourself the currently playing song',
  permissions: PermissionFlagsBits.SendMessages,
  options: [],

  run: async (client, interaction) => {
    const player = client.riffy.players.get(interaction.guildId);
    if (!player || !player.current)
      return await interaction.reply({
        content: '❌ Nothing is playing.',
        flags: MessageFlags.Ephemeral,
      });

    const track = player.current;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      await interaction.user.send(await musicCard(player, track, true));
    } catch {
      return interaction.editReply({
        content: '❌ Could not deliver the track. Check your DM settings.',
      });
    }
    return interaction.editReply({ content: '✅ Saved this track to your DMs.' });
  },
};
