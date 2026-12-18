/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { themeReplies } = require('../util/commandStyle');
const { MessageFlags } = require('discord.js');

module.exports = {
  name: 'interactionCreate',
  once: false,

  execute: async (client, interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      themeReplies(interaction, client.user.displayAvatarURL());
      await command.run(client, interaction);
    } catch (e) {
      if (e.code === 10062) return;

      console.error(`[Command Error: ${interaction.commandName}]`, e);

      if (!interaction.replied && interaction.deferred) {
        return interaction
          .editReply({ content: '❌ Command failed. Please try again.' })
          .catch(() => {});
      }
      if (!interaction.replied) {
        return interaction
          .reply({
            content: '❌ Command failed. Please try again.',
            flags: MessageFlags.Ephemeral,
          })
          .catch(() => {});
      }
    }
  },
};
