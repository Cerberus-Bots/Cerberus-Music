/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /seek <time> — jumps the current track to a specific timestamp.
// Accepts MM:SS ("1:30") or plain seconds ("90").

const { ApplicationCommandOptionType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "seek",
    description: "Seek to a specific time in the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'time',
        description: 'Time to seek to (e.g., 1:30 or 90 for 90 seconds)',
        type: ApplicationCommandOptionType.String,
        required: true
    }],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const timeInput = interaction.options.getString('time');

            if (!player || !player.current) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            // ---------- Parse input into milliseconds ----------
            let seekTime = 0;
            if (timeInput.includes(':')) {
                const [minutes, seconds] = timeInput.split(':').map(Number);
                seekTime = (minutes * 60 + seconds) * 1000;
            } else {
                seekTime = Number(timeInput) * 1000;
            }

            // Reject NaN, negative, or beyond the track's length
            if (isNaN(seekTime) || seekTime < 0 || seekTime > player.current.info.length) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ Invalid time provided.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            player.seek(seekTime);

            // Display as MM:SS regardless of what the user typed
            const formattedTime = timeInput.includes(':')
                ? timeInput
                : new Date(seekTime).toISOString().substr(14, 5);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '⏩ Seeked', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Seeked **${player.current.info.title}** to \`${formattedTime}\`.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Seek Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};