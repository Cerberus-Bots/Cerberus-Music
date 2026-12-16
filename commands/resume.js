/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /resume — unpauses the current track.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function resume(client, interaction) {
    try {
        const player = client.riffy.players.get(interaction.guildId);

        if (!player) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                flags: MessageFlags.Ephemeral
            });
        }

        player.pause(false);

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '▶️ Playback Resumed', iconURL: client.user.displayAvatarURL() })
            .setDescription(`Resumed **${player.current.info.title}** by **${player.current.info.author}**.`)
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        if (player.current.info.thumbnail) embed.setThumbnail(player.current.info.thumbnail);

        await interaction.reply({ embeds: [embed] });

    } catch (error) {
        console.error('[Resume Command Error]:', error);
        await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
}

module.exports = {
    name: "resume",
    description: "Resume the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: resume
};