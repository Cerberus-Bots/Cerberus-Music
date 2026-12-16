/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /leave — destroys the guild's player and disconnects from voice.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "leave",
    description: "Make the bot leave the voice channel",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            if (player) {
                player.destroy(); // stops audio + disconnects
            }
            await interaction.reply({
                embeds: [new EmbedBuilder().setColor(config.embedColor).setDescription('✅ Left the voice channel.')]
            });
        } catch (error) {
            console.error('[Leave Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred while leaving.', flags: MessageFlags.Ephemeral });
        }
    }
};