/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /removedupes — keeps the first occurrence of each unique URI in the queue
// and drops the rest. Order of first appearances is preserved.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "removedupes",
    description: "Remove all duplicate tracks from the queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

        const seen = new Set();
        const uniqueQueue = [];
        let removedCount = 0;

        for (const track of player.queue) {
            if (seen.has(track.info.uri)) {
                removedCount++;
            } else {
                seen.add(track.info.uri);
                uniqueQueue.push(track);
            }
        }

        // Rebuild queue in place
        player.queue.clear();
        player.queue.push(...uniqueQueue);

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor(config.embedColor)
                .setDescription(`🧹 Removed **${removedCount}** duplicate tracks from the queue.`)]
        });
    },
};