/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /shuffle — randomises the order of upcoming tracks in the queue.
// The currently playing track is NOT affected.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "shuffle",
    description: "Shuffle the current queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);

            if (!player) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            // Shuffling 0 or 1 items is a no-op — tell the user why
            if (player.queue.length < 2) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ There must be at least 2 songs in the queue to shuffle.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            // Riffy's Queue class has a built-in Fisher–Yates shuffle
            player.queue.shuffle();

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '🔀 Queue Shuffled', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Successfully shuffled **${player.queue.length}** tracks.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Shuffle Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};