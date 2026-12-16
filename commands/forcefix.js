/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /forcefix — destroys the current player and recreates it in the same
// voice/text channels, re-adding the currently playing track.
// Useful when the player gets stuck (Lavalink desync, silent playback, etc.).

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "forcefix",
    description: "Forcefully fix a stuck or broken music player",
    permissions: PermissionFlagsBits.ManageChannels,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player) return await interaction.reply({ content: '❌ No active player to fix.', flags: MessageFlags.Ephemeral });

        // Remember where we were so we can re-create in the same channels
        const vc = player.voiceChannel;
        const tc = player.textChannel;
        const currentTrack = player.current;

        player.destroy(); // tear down the broken connection

        // Re-create a fresh player in the same voice/text channels
        const newPlayer = client.riffy.createConnection({
            guildId: interaction.guildId,
            voiceChannel: vc,
            textChannel: tc,
            deaf: true
        });

        // Re-queue the track that was playing
        if (currentTrack) newPlayer.queue.add(currentTrack);
        if (newPlayer.queue.length > 0) newPlayer.play();

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor('#57F287')
                .setDescription('✅ Forcefully restarted the music player.')]
        });
    },
};