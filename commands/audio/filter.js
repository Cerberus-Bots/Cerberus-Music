/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /filter <type> — applies (or clears) a Lavalink audio filter preset.
// Filters are applied per-player; each invocation clears previous ones first.

const {
  EmbedBuilder,
  ApplicationCommandOptionType,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const { applyPreset } = require('../../util/presets');
const config = require('../../config.js');

module.exports = {
  name: 'filter',
  description: 'Apply an audio filter to the music',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'type',
      description: 'The filter to apply',
      type: ApplicationCommandOptionType.String,
      required: true,
      choices: [
        { name: 'Clear Filters', value: 'clear' },
        { name: 'Nightcore', value: 'nightcore' },
        { name: 'Bassboost', value: 'bassboost' },
        { name: '8D Audio', value: '8d' },
        { name: 'Vaporwave / Slowmo', value: 'slowmo' },
        { name: 'Chipmunk / Speed', value: 'chipmunk' },
        { name: 'Karaoke', value: 'karaoke' },
        { name: 'Soft', value: 'soft' },
        { name: 'Earrape', value: 'earrape' },
      ],
    },
  ],

  run: async (client, interaction) => {
    try {
      const player = client.riffy.players.get(interaction.guildId);
      const filterType = interaction.options.getString('type');

      if (!player)
        return await interaction.reply({
          content: '❌ No active player.',
          flags: MessageFlags.Ephemeral,
        });

      await applyPreset(player, filterType);

      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setAuthor({ name: '🎛️ Filter Updated', iconURL: client.user.displayAvatarURL() })
        .setDescription(`Successfully applied the **${filterType}** filter.`)
        .setFooter({
          text: `Action by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });

      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error(error);
      await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
  },
};
