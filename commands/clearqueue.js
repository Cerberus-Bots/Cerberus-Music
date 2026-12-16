/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /clearqueue — removes every upcoming track from the queue
// (does NOT stop or skip the currently playing track).

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "clearqueue",
    description: "Clear all upcoming songs from the queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

        player.queue.clear();

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '🗑️ Queue Cleared', iconURL: client.user.displayAvatarURL() })
            .setDescription('All upcoming songs have been removed from the queue.')
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

        await interaction.reply({ embeds: [embed] });
    },
};