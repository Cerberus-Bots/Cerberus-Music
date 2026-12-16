/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /skip — advances to the next track in the queue.
// Unlike /stop, this keeps the player alive.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function skip(client, interaction) {
    try {
        const player = client.riffy.players.get(interaction.guildId);

        if (!player) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                flags: MessageFlags.Ephemeral
            });
        }

        // Safety: player can exist with nothing loaded (e.g. after a queueEnd
        // in 24/7 mode). Calling player.current.info would throw.
        if (!player.current) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ Nothing is currently playing.')],
                flags: MessageFlags.Ephemeral
            });
        }

        const skippedTitle = player.current.info.title;
        player.stop(); // triggers trackEnd → Riffy auto-plays queue[0]

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '⏭️ Track Skipped', iconURL: client.user.displayAvatarURL() })
            .setDescription(`Skipped **${skippedTitle}**.`)
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });

    } catch (error) {
        console.error('[Skip Command Error]:', error);
        await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
}

module.exports = {
    name: "skip",
    description: "Skip the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: skip
};