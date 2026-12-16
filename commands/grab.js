/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /grab — DMs the user an embed with the currently playing track's title,
// artist, thumbnail, and a clickable link.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "grab",
    description: "DM yourself the currently playing song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player || !player.current) return await interaction.reply({ content: '❌ Nothing is playing.', flags: MessageFlags.Ephemeral });

        const track = player.current;

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '🎵 Grabbed Song', iconURL: client.user.displayAvatarURL() })
            .setDescription(`**${track.info.title}** by **${track.info.author}**`)
            .addFields({ name: 'Link', value: `[Click Here](${track.info.uri})` })
            .setThumbnail(track.info.thumbnail);

        try {
            // Try to DM first — if the user has DMs closed, send() throws
            await interaction.user.send({ embeds: [embed] });
            await interaction.reply({ content: '✅ I have sent the song details to your DMs!', flags: MessageFlags.Ephemeral });
        } catch (e) {
            await interaction.reply({
                content: '❌ I couldn\'t DM you. Please check your privacy settings.',
                flags: MessageFlags.Ephemeral
            });
        }
    },
};