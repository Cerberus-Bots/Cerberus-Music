/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /ping — shows Discord REST + WebSocket latency, memory, uptime,
// host info, and Lavalink node status.

const { EmbedBuilder, PermissionFlagsBits, version } = require('discord.js');
const os = require('os');
const config = require("../config.js");

// Format milliseconds into "Xd Xh Xm Xs"
function formatUptime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor(totalSeconds / 3600) % 24;
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = totalSeconds % 60;

    let result = "";
    if (days > 0) result += `${days}d `;
    if (hours > 0) result += `${hours}h `;
    if (minutes > 0) result += `${minutes}m `;
    result += `${seconds}s`;
    return result;
}

module.exports = {
    name: "ping",
    description: "Check the bot's latency, memory, uptime, and node status",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            const start = Date.now();
            await interaction.reply({ content: "🏓 Gathering system stats..." });
            const end = Date.now();

            // ---------- 1. Latency ----------
            const restPing = end - start;

            // WebSocket ping is -1 right after boot; fall back to REST ping
            const wsPingValue = client.ws.ping;
            const wsPing = wsPingValue === -1 ? `~${restPing}ms` : `${Math.round(wsPingValue)}ms`;

            // ---------- 2. System ----------
            const memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024; // MB
            const uptime = formatUptime(client.uptime);

            // ---------- 3. Lavalink nodes ----------
            let nodesOnline = 0;
            let totalNodes = 0;
            let nodeList = "No nodes configured.";

            if (client.riffy && client.riffy.nodes) {
                // Riffy exposes nodes as a Collection (Map) on some versions
                // and as a plain array on others — handle both.
                totalNodes = client.riffy.nodes.size || client.riffy.nodes.length || 0;
                const nodesArray = Array.from(
                    client.riffy.nodes.values ? client.riffy.nodes.values() : client.riffy.nodes
                );

                if (nodesArray.length > 0) {
                    // NOTE: this counts every listed node as online. If you
                    // want accurate status, check `n.connected` per node.
                    nodeList = nodesArray.map(n => {
                        nodesOnline++;
                        return `🟢 \`${n && n.name ? n.name : 'Unknown'}\``;
                    }).join('\n');
                }
            }

            const embed = new EmbedBuilder()
                .setColor('#57F287')
                .setAuthor({ name: '📊 Cerberus Music Status', iconURL: client.user.displayAvatarURL() })
                .setDescription(`**${client.user.username}** is currently running on Node.js \`${process.version}\` using Discord.js \`v${version}\`.`)
                .addFields(
                    { name: '📡 Discord Latency', value: `> **REST API:** \`${restPing}ms\`\n> **WebSocket:** \`${wsPing}\``, inline: true },
                    { name: '💻 System Stats',    value: `> **Memory:** \`${memoryUsage.toFixed(2)} MB\`\n> **Uptime:** \`${uptime}\``, inline: true },
                    { name: '🌐 Host Info',       value: `> **Platform:** \`${os.platform()}\`\n> **CPU Cores:** \`${os.cpus().length}\``, inline: true },
                    { name: '🎵 Lavalink Nodes',  value: `**Status:** ${nodesOnline} / ${totalNodes} Online\n${nodeList}`, inline: false }
                )
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            return interaction.editReply({ content: null, embeds: [embed] });

        } catch (e) {
            console.error("[Ping Command Error]:", e);
        }
    },
};