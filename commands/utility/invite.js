const website = require('../../util/website');
const { inviteURL } = require('../../util/commands.js');
/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /invite — sends a button with the bot's OAuth2 invite link.
// Uses the live client.user.id so it always matches the running instance.

const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../../config.js');

module.exports = {
  name: 'invite',
  description: 'Get the invite link for the bot',
  permissions: PermissionFlagsBits.SendMessages,
  options: [],

  run: async (client, interaction) => {
    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setAuthor({ url: website, name: 'Invite Cerberus Music', iconURL: client.user.displayAvatarURL() })
      .setDescription('Click the button below to add me to your server!');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Invite Me')
        .setURL(inviteURL(client.user.id))
        .setStyle(ButtonStyle.Link),
      new ButtonBuilder().setLabel('Website').setURL(website).setStyle(ButtonStyle.Link),
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  },
};
