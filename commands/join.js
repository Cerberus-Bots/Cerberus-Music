/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /join — connects the bot to the caller's voice channel without playing.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "join",
    description: "Make the bot join your voice channel",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            if (!interaction.member.voice.channelId) {
                return await interaction.reply({ content: '❌ You must be in a voice channel.', flags: MessageFlags.Ephemeral });
            }

            // createConnection also queues up a Lavalink player for this guild
            client.riffy.createConnection({
                guildId: interaction.guildId,
                voiceChannel: interaction.member.voice.channelId,
                textChannel: interaction.channelId,
                deaf: true
            });

            await interaction.reply({
                embeds: [new EmbedBuilder().setColor(config.embedColor).setDescription(`✅ Joined <#${interaction.member.voice.channelId}>.`)]
            });
        } catch (error) {
            console.error('[Join Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred while joining.', flags: MessageFlags.Ephemeral });
        }
    }
};