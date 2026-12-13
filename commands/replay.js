/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "replay",
    description: "Replay the song that played before the current one",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);

            if (!player) {
                return await interaction.reply({ 
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')], 
                    flags: MessageFlags.Ephemeral 
                });
            }

            if (!player.history || player.history.length === 0) {
                return await interaction.reply({ 
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ There is no previous song in the history.')], 
                    flags: MessageFlags.Ephemeral 
                });
            }

            // Get the last played song from history
            const previousTrack = player.history.pop();
            
            // Put it at the front of the queue and skip the current song
            player.queue.unshift(previousTrack);
            player.stop(); 

            // Build the beautiful embed
            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: 'Replaying Previous Song', iconURL: client.user.displayAvatarURL() })
                .setTitle(previousTrack.info.title)
                .setURL(previousTrack.info.uri)
                .setDescription(`By **${previousTrack.info.author}**`)
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            if (previousTrack.info.thumbnail) {
                embed.setThumbnail(previousTrack.info.thumbnail);
            }

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Replay Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};