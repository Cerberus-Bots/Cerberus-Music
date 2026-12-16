/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /movebot — moves the bot into the caller's voice channel without
// restarting playback.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "movebot",
    description: "Move the bot to your current voice channel",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        const vc = interaction.member.voice.channelId;

        if (!vc) return await interaction.reply({ content: '❌ You need to be in a voice channel.', flags: MessageFlags.Ephemeral });
        if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

        player.setVoiceChannel(vc);

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor(config.embedColor)
                .setDescription(`✅ Moved to <#${vc}>.`)]
        });
    },
};