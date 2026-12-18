/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /move <from> <to> — reorders a track within the queue.
// Positions are 1-based (what users see in /queue).

const {
  EmbedBuilder,
  ApplicationCommandOptionType,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../../config.js');

module.exports = {
  name: 'move',
  description: 'Move a track to a different position in the queue',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'from',
      description: 'Current position',
      type: ApplicationCommandOptionType.Integer,
      required: true,
    },
    {
      name: 'to',
      description: 'New position',
      type: ApplicationCommandOptionType.Integer,
      required: true,
    },
  ],

  run: async (client, interaction) => {
    const player = client.riffy.players.get(interaction.guildId);
    const from = interaction.options.getInteger('from');
    const to = interaction.options.getInteger('to');

    if (!player)
      return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

    // Bounds check against current queue length
    if (from < 1 || to < 1 || from > player.queue.length || to > player.queue.length) {
      return await interaction.reply({
        content: '❌ Invalid positions.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // splice out, then splice in at the new 0-based index
    const track = player.queue.splice(from - 1, 1)[0];
    player.queue.splice(to - 1, 0, track);

    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(config.embedColor)
          .setDescription(`✅ Moved **${track.info.title}** from #${from} to #${to}.`),
      ],
    });
  },
};
