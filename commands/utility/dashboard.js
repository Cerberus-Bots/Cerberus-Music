const website = require('../../util/website');
const { MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'dashboard',
  description: 'Open the web player for a server you manage',
  permissions: PermissionFlagsBits.SendMessages,
  async run(client, interaction) {
    const url = process.env.DASHBOARD_URL?.trim();
    const origin = URL.canParse(url) && new URL(url);
    const content =
      origin && origin.protocol === 'https:'
        ? 'Manage playback in the [Cerberus dashboard](' +
          origin.origin +
          (process.env.DASHBOARD_TRANSPORT === 'fps' ? '/?page=dashboard&guild=' : '/dashboard?guild=') +
          interaction.guildId +
          ').'
        : 'The web player is not configured yet. Use /play or /queue in Discord.';
    return interaction.reply({ content: content + '\n[Cerberus Music website](' + website + ')', flags: MessageFlags.Ephemeral });
  },
};
