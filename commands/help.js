/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /help — shows every command grouped by category plus live bot stats.

const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
  name: "help",
  description: "Get information about the bot and its commands",
  permissions: PermissionFlagsBits.SendMessages,
  options: [], // no slash-command options

  run: async (client, interaction) => {
    try {
      // Defer immediately — Discord gives us 3s to ack, then 15 min to edit
      await interaction.deferReply();

      const botName = client.user.username;
      const avatar = client.user.displayAvatarURL();

      // Live stats pulled from the client cache
      const totalServers = client.guilds.cache.size;
      const totalMembers = client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0);

      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setAuthor({ name: `${botName} Help Menu`, iconURL: avatar })
        .setThumbnail(avatar)
        .setDescription(`Welcome to **${botName}**!\nYour ultimate music companion on Discord. Here are all the available commands:`)
        .addFields(
            {
                name: "🎵 **Playback**",
                value: "> `/play` • `/search` • `/pause` • `/resume` • `/skip` • `/stop`\n> `/seek` • `/replay` • `/forward` • `/backward`",
                inline: false
            },
            {
                name: "📜 **Queue Management**",
                value: "> `/queue` • `/shuffle` • `/remove` • `/clearqueue` • `/skipto`\n> `/bump` • `/move` • `/removedupes` • `/leavecleanup`\n> `/playlist save` • `/playlist load` • `/playlist list` • `/playlist delete`",
                inline: false
            },
            {
                name: "🎛️ **Controls & Filters**",
                value: "> `/volume` • `/np` • `/grab` • `/lyrics` • `/autoplay` • `/loop`\n> `/filter` - Nightcore, Bassboost, 8D, Karaoke, etc.\n> `/247` • `/movebot` • `/forcefix`",
                inline: false
            },
            {
                name: "⚙️ **Utility & Info**",
                value: "> `/ping` • `/help` • `/uptime` • `/invite`\n> `/join` • `/leave` - Manually control the bot's voice connection",
                inline: false
            },
            {
                name: "📊 **Bot Stats**",
                value: `> 🌐 **Servers:** ${totalServers.toLocaleString()}\n> 👥 **Members:** ${totalMembers.toLocaleString()}`,
                inline: false
            },
            {
                name: "🔗 **Links**",
                // Use the bot's own ID so forked/copied instances get the right invite,
                // and config.SupportServer so the link can't drift from config.js.
                value: `> [Invite Me](https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot) | [Support Server](${config.SupportServer})`,
                inline: false
            }
        )
        .setFooter({ text: `Cerberus Music v3.1`, iconURL: avatar })
        .setTimestamp();

      return await interaction.editReply({ embeds: [embed] });

    } catch (e) {
      console.error("[Help Command Error]:", e);
      // Only edit if we actually deferred, otherwise fall back to reply
      if (interaction.deferred) {
          interaction.editReply({ content: "❌ There was an error loading the help menu." });
      }
    }
  },
};