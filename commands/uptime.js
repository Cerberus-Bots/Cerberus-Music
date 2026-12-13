/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "uptime",
    description: "Check how long the bot has been online",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: async (client, interaction) => {
        try {
            const totalSeconds = (client.uptime / 1000);
            const days = Math.floor(totalSeconds / 86400);
            const hours = Math.floor(totalSeconds / 3600) % 24;
            const minutes = Math.floor(totalSeconds / 60) % 60;
            const seconds = Math.floor(totalSeconds) % 60;

            const uptimeString = `${days}d ${hours}h ${minutes}m ${seconds}s`;

            // Calculate the exact timestamp when the bot started
            const startTime = Math.floor((Date.now() - client.uptime) / 1000);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ 
                    name: '⏱️ Bot Uptime', 
                    iconURL: client.user.displayAvatarURL() 
                })
                // Added the dynamic Discord timestamp here
                .setDescription(`I have been online for:\n**${uptimeString}**\n\n**Started:** <t:${startTime}:f>\n(<t:${startTime}:R>)`)
                .setFooter({ 
                    text: `Requested by ${interaction.user.username}`, 
                    iconURL: interaction.user.displayAvatarURL() 
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Uptime Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};