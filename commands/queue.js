/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /queue — shows the current track + up to 10 upcoming tracks.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "queue",
    description: "View the current music queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);

            if (!player || !player.current) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ There is no song currently playing.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            const queue = player.queue;
            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '📜 Current Queue', iconURL: client.user.displayAvatarURL() });

            if (queue.length === 0) {
                embed.setDescription(`**Now Playing:**\n[${player.current.info.title}](${player.current.info.uri})\n\n*The queue is empty. Add more songs with \`/play\`!*`);
            } else {
                // Only show the first 10 to keep the embed under Discord's limits
                const tracks = queue.slice(0, 10)
                    .map((t, i) => `**${i + 1}.** [${t.info.title}](${t.info.uri}) - \`${t.info.author}\``)
                    .join('\n');
                const remaining = queue.length > 10
                    ? `\n\n*...and **${queue.length - 10}** more tracks.*`
                    : '';

                embed.setDescription(`**Now Playing:**\n[${player.current.info.title}](${player.current.info.uri})\n\n**Up Next:**\n${tracks}${remaining}`);
            }

            embed.setFooter({ text: `Total Tracks: ${queue.length + 1}`, iconURL: interaction.user.displayAvatarURL() })
                 .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Queue Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};