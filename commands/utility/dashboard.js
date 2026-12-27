const { MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'dashboard',
  description: 'Web dashboard (coming soon)',
  permissions: PermissionFlagsBits.SendMessages,
  async run(client, interaction) {
    return interaction.reply({
      content: 'Cerberus Music’s web dashboard is coming soon. Keep listening in Discord with `/play`, `/queue`, and `/np`.',
      flags: MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  },
};
