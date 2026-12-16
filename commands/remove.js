/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /remove <position> — removes a single track from the queue.
// Position is 1-based.

const { ApplicationCommandOptionType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "remove",
    description: "Remove a specific song from the queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'position',
        description: 'The queue position of the song to remove (e.g., 1)',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const position = interaction.options.getInteger('position');

            if (!player) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            if (position < 1 || position > player.queue.length) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription(`❌ Invalid position. Please choose a number between 1 and ${player.queue.length}.`)],
                    flags: MessageFlags.Ephemeral
                });
            }

            // NOTE: Riffy's Queue.remove() returns the removed track.
            // If your Riffy version uses splice instead, swap this line for:
            //   const removedTrack = player.queue.splice(position - 1, 1)[0];
            const removedTrack = player.queue.remove(position - 1);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '🗑️ Track Removed', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Removed [${removedTrack.info.title}](${removedTrack.info.uri}) from position **#${position}**.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Remove Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};