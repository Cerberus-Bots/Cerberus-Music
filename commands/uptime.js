/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /uptime — shows how long the bot process has been running, plus the
// exact startup time rendered with Discord's dynamic <t:...> timestamp.

const { EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "uptime",
    description: "Check how long the bot has been online",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            // client.uptime is ms since login; guard against null pre-ready
            const uptimeMs = client.uptime || 0;

            // ---------- Human-readable duration ----------
            const totalSeconds = uptimeMs / 1000;
            const days    = Math.floor(totalSeconds / 86400);
            const hours   = Math.floor(totalSeconds / 3600) % 24;
            const minutes = Math.floor(totalSeconds / 60) % 60;
            const seconds = Math.floor(totalSeconds) % 60;

            const uptimeString = `${days}d ${hours}h ${minutes}m ${seconds}s`;

            // Unix timestamp (seconds) of when the bot started —
            // Discord renders <t:...:f> as a localized full date/time.
            const startTime = Math.floor((Date.now() - uptimeMs) / 1000);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({
                    name: '⏱️ Bot Uptime',
                    iconURL: client.user.displayAvatarURL()
                })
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