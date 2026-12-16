/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /forward <seconds> — fast-forwards the current track by N seconds
// (clamped at the track's total length).

const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "forward",
    description: "Fast forward the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'seconds',
        description: 'Number of seconds to skip forward',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const seconds = interaction.options.getInteger('seconds');

            if (!player || !player.current) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

            // Seek position is ms; don't go past the end of the track
            const newPosition = Math.min(player.position + (seconds * 1000), player.current.info.length);
            player.seek(newPosition);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '⏩ Fast Forwarded', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Skipped forward **${seconds}** seconds.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};