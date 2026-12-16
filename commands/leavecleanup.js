/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /leavecleanup — removes every queued track whose requester has left the VC.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "leavecleanup",
    description: "Remove songs queued by users who left the voice channel",
    permissions: PermissionFlagsBits.ManageChannels,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

        const voiceChannel = interaction.guild.channels.cache.get(player.voiceChannel);
        if (!voiceChannel) return await interaction.reply({ content: '❌ I am not in a voice channel.', flags: MessageFlags.Ephemeral });

        let removedCount = 0;

        // Keep only tracks whose requester is still a member of the bot's VC
        const newQueue = player.queue.filter(track => {
            const requesterId = track.info.requester;
            if (requesterId && !voiceChannel.members.has(requesterId)) {
                removedCount++;
                return false; // drop from queue
            }
            return true;      // keep
        });

        // Rebuild the queue in place
        player.queue.clear();
        player.queue.push(...newQueue);

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor(config.embedColor)
                .setDescription(`🧹 Removed **${removedCount}** tracks from users who left the channel.`)]
        });
    },
};