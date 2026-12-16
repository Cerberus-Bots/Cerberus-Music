/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /stop — stops playback, destroys the player, and disconnects.
// This wipes the queue entirely (unlike /skip which just advances).

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function stop(client, interaction) {
    try {
        const player = client.riffy.players.get(interaction.guildId);

        if (!player) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                flags: MessageFlags.Ephemeral
            });
        }

        // stop() halts the current track; destroy() tears down the whole
        // connection and clears the queue.
        player.stop();
        player.destroy();

        const embed = new EmbedBuilder()
            .setColor('#ED4245') // red — signals a "stop"
            .setAuthor({ name: '⏹️ Playback Stopped', iconURL: client.user.displayAvatarURL() })
            .setDescription('The music player has been destroyed and the queue has been cleared.')
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });

    } catch (error) {
        console.error('[Stop Command Error]:', error);
        await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
}

module.exports = {
    name: "stop",
    description: "Stop the current song and destroy the player",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: stop
};