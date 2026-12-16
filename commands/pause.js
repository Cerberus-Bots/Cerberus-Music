/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /pause — pauses the current track.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function pause(client, interaction) {
    try {
        const player = client.riffy.players.get(interaction.guildId);

        if (!player) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                flags: MessageFlags.Ephemeral
            });
        }

        player.pause(true);

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '⏸️ Playback Paused', iconURL: client.user.displayAvatarURL() })
            .setDescription(`Paused **${player.current.info.title}** by **${player.current.info.author}**.`)
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        if (player.current.info.thumbnail) embed.setThumbnail(player.current.info.thumbnail);

        await interaction.reply({ embeds: [embed] });

    } catch (error) {
        console.error('[Pause Command Error]:', error);
        await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
}

module.exports = {
    name: "pause",
    description: "Pause the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: pause
};