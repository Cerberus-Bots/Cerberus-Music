/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /backward <seconds> — rewinds the current track by N seconds (clamped at 0).

const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "backward",
    description: "Rewind the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'seconds',
        description: 'Number of seconds to rewind',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const seconds = interaction.options.getInteger('seconds');

            if (!player || !player.current) {
                return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });
            }

            // Seek position is in milliseconds; don't go below 0
            const newPosition = Math.max(player.position - (seconds * 1000), 0);
            player.seek(newPosition);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '⏪ Rewound', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Rewound **${seconds}** seconds.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('[Backward Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};