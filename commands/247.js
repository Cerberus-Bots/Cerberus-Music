/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /247 — toggles 24/7 mode for the current guild.
// When on, the bot ignores queueEnd and stays in the voice channel.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "247",
    description: "Toggle 24/7 mode (bot never leaves the voice channel)",
    permissions: PermissionFlagsBits.ManageChannels, // needs VC permissions
    options: [],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);

            // 24/7 only makes sense if a player already exists
            if (!player) {
                return await interaction.reply({
                    content: '❌ I need to be playing music first to enable 24/7 mode.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // Flip the flag — player.js checks this on queueEnd
            player.is247 = !player.is247;

            const embed = new EmbedBuilder()
                .setColor(player.is247 ? '#57F287' : '#ED4245') // green / red
                .setAuthor({ name: '24/7 Mode', iconURL: client.user.displayAvatarURL() })
                .setDescription(`24/7 mode is now **${player.is247 ? 'Enabled' : 'Disabled'}**.\n\n${player.is247 ? 'The bot will stay in the voice channel forever.' : 'The bot will leave when the queue ends.'}`);

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[247 Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};